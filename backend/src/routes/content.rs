use axum::extract::{Extension, Path, Query, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{FromRow, Postgres, Transaction};
use utoipa::ToSchema;
use uuid::Uuid;

use crate::error::AppError;
use crate::middleware::auth::Claims;
use crate::middleware::tenant::TenantContext;
use crate::plugins;
use crate::routes::delivery;
use crate::services::entry_validation::{
    FieldSchemaDocument, is_valid_slug, parse_fields, validate_entry_data,
    validate_restored_entry_data,
};
use crate::services::{audit, entry_revisions, quota, rbac, rls, security, webhooks, workflow};
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/content-types",
            get(list_content_types).post(create_content_type),
        )
        .route(
            "/api/content-types/{id}",
            get(get_content_type)
                .put(update_content_type)
                .delete(delete_content_type),
        )
        .route(
            "/api/entries/{type_slug}",
            get(list_entries).post(create_entry),
        )
        .route(
            "/api/entries/{type_slug}/{id}",
            get(get_entry).put(update_entry).delete(delete_entry),
        )
        .route(
            "/api/entries/{type_slug}/{id}/revisions",
            get(list_entry_revisions),
        )
        .route(
            "/api/entries/{type_slug}/{id}/revisions/{version}",
            get(get_entry_revision),
        )
        .route(
            "/api/entries/{type_slug}/{id}/revisions/{version}/restore",
            post(restore_entry_revision),
        )
        .route(
            "/api/entries/{type_slug}/{id}/submit-review",
            post(submit_entry_for_review),
        )
        .route("/api/entries/{type_slug}/{id}/publish", post(publish_entry))
        .route("/api/entries/{type_slug}/{id}/reject", post(reject_entry))
        .route("/api/entries/{type_slug}/{id}/archive", post(archive_entry))
        .route("/api/entries/{type_slug}/{id}/restore", post(restore_entry))
        .route(
            "/api/entries/{type_slug}/{id}/unpublish",
            post(unpublish_entry),
        )
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ContentTypeRequest {
    pub name: String,
    pub slug: String,
    pub fields: Value,
}

#[derive(Debug, Serialize, FromRow, ToSchema)]
pub struct ContentTypeResponse {
    pub id: Uuid,
    pub name: String,
    pub slug: String,
    pub fields: Value,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct DeleteConfirm {
    pub confirm: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct EntryListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub sort: Option<String>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct EntryRequest {
    pub data: Value,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct EntryUpdateRequest {
    pub data: Value,
    #[serde(default)]
    pub expected_version: Option<i32>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct EntryRevisionRestoreRequest {
    pub expected_version: i32,
}

#[derive(Debug, Serialize, FromRow, ToSchema)]
pub struct ContentEntryResponse {
    pub id: Uuid,
    pub type_id: Uuid,
    pub data: Value,
    pub status: String,
    pub version: i32,
    pub author_id: Option<Uuid>,
    pub published_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct EntryListResponse {
    pub data: Vec<ContentEntryResponse>,
    pub page: i64,
    pub per_page: i64,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct EntryRevisionListQuery {
    pub before_version: Option<i32>,
    pub limit: Option<i64>,
}

#[derive(Debug, FromRow)]
struct LockedEntryState {
    data: Value,
    status: String,
    version: i32,
}

#[derive(Debug, FromRow)]
struct LockedContentType {
    id: Uuid,
    fields: Value,
}

#[utoipa::path(
    get,
    path = "/api/content-types",
    tag = "content",
    responses((status = 200, description = "Content types", body = [ContentTypeResponse]))
)]
pub async fn list_content_types(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
) -> Result<Json<Vec<ContentTypeResponse>>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    let rows = sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        SELECT id, name, slug, fields, created_by, created_at, updated_at
        FROM content_types
        WHERE organization_id = $1
        ORDER BY created_at DESC
        "#,
    )
    .bind(tenant.organization_id)
    .fetch_all(db.as_mut())
    .await?;

    Ok(Json(rows))
}

#[utoipa::path(
    post,
    path = "/api/content-types",
    tag = "content",
    request_body = ContentTypeRequest,
    responses((status = 200, description = "Created content type", body = ContentTypeResponse))
)]
pub async fn create_content_type(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Extension(tenant): Extension<TenantContext>,
    Json(payload): Json<ContentTypeRequest>,
) -> Result<Json<ContentTypeResponse>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    rbac::require_org_content_type_manager(&tenant.role)?;
    validate_content_type_request(&payload)?;

    let row = sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        INSERT INTO content_types (organization_id, name, slug, fields, created_by)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, name, slug, fields, created_by, created_at, updated_at
        "#,
    )
    .bind(tenant.organization_id)
    .bind(payload.name.trim())
    .bind(payload.slug.trim())
    .bind(payload.fields)
    .bind(claims.sub)
    .fetch_one(db.as_mut())
    .await?;

    Ok(Json(row))
}

#[utoipa::path(
    get,
    path = "/api/content-types/{id}",
    tag = "content",
    params(("id" = Uuid, Path, description = "Content type id")),
    responses((status = 200, description = "Content type", body = ContentTypeResponse))
)]
pub async fn get_content_type(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path(id): Path<Uuid>,
) -> Result<Json<ContentTypeResponse>, AppError> {
    load_content_type_by_id(&state, &tenant, id).await.map(Json)
}

#[utoipa::path(
    put,
    path = "/api/content-types/{id}",
    tag = "content",
    params(("id" = Uuid, Path, description = "Content type id")),
    request_body = ContentTypeRequest,
    responses((status = 200, description = "Updated content type", body = ContentTypeResponse))
)]
pub async fn update_content_type(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path(id): Path<Uuid>,
    Json(payload): Json<ContentTypeRequest>,
) -> Result<Json<ContentTypeResponse>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    rbac::require_org_content_type_manager(&tenant.role)?;
    validate_content_type_request(&payload)?;

    let row = sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        UPDATE content_types
        SET name = $2,
            slug = $3,
            fields = $4,
            updated_at = now()
        WHERE id = $1 AND organization_id = $5
        RETURNING id, name, slug, fields, created_by, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(payload.name.trim())
    .bind(payload.slug.trim())
    .bind(payload.fields)
    .bind(tenant.organization_id)
    .fetch_one(db.as_mut())
    .await?;

    Ok(Json(row))
}

#[utoipa::path(
    delete,
    path = "/api/content-types/{id}",
    tag = "content",
    params(("id" = Uuid, Path, description = "Content type id")),
    responses((status = 200, description = "Deleted content type", body = ContentTypeResponse))
)]
pub async fn delete_content_type(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path(id): Path<Uuid>,
    Query(query): Query<DeleteConfirm>,
) -> Result<Json<ContentTypeResponse>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    rbac::require_org_content_type_manager(&tenant.role)?;
    if query.confirm != Some(true) {
        return Err(AppError::Validation(
            "pass ?confirm=true to delete a content type".to_owned(),
        ));
    }

    let row = sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        DELETE FROM content_types
        WHERE id = $1 AND organization_id = $2
        RETURNING id, name, slug, fields, created_by, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(tenant.organization_id)
    .fetch_one(db.as_mut())
    .await?;

    audit::record(
        &state.db,
        &tenant,
        "content.type.delete",
        "content_type",
        Some(row.id),
        serde_json::json!({ "name": &row.name, "slug": &row.slug }),
    )
    .await?;

    Ok(Json(row))
}

#[utoipa::path(
    get,
    path = "/api/entries/{type_slug}",
    tag = "entries",
    params(("type_slug" = String, Path, description = "Content type slug")),
    responses((status = 200, description = "Entries", body = EntryListResponse))
)]
pub async fn list_entries(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path(type_slug): Path<String>,
    Query(query): Query<EntryListQuery>,
) -> Result<Json<EntryListResponse>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    let page = query.page.unwrap_or(1).max(1);
    let per_page = query.per_page.unwrap_or(20).clamp(1, 100);
    let offset = (page - 1) * per_page;
    let (sort_column, sort_direction) = parse_sort(query.sort.as_deref())?;

    if let Some(status) = query.status.as_deref() {
        validate_status(status)?;
        let sql = format!(
            r#"
            SELECT e.id,
                   e.type_id,
                   e.data,
                   e.status::text as status,
                   e.version,
                   e.author_id,
                   e.published_at,
                   e.created_at,
                   e.updated_at
            FROM content_entries e
            JOIN content_types ct ON ct.id = e.type_id
            WHERE ct.organization_id = $1
              AND e.organization_id = $1
              AND ct.slug = $2
              AND e.status::text = $3
            ORDER BY e.{sort_column} {sort_direction}
            LIMIT $4 OFFSET $5
            "#
        );
        let data = sqlx::query_as::<_, ContentEntryResponse>(&sql)
            .bind(tenant.organization_id)
            .bind(&type_slug)
            .bind(status)
            .bind(per_page)
            .bind(offset)
            .fetch_all(db.as_mut())
            .await?;

        return Ok(Json(EntryListResponse {
            data,
            page,
            per_page,
        }));
    }

    let sql = format!(
        r#"
        SELECT e.id,
               e.type_id,
               e.data,
               e.status::text as status,
               e.version,
               e.author_id,
               e.published_at,
               e.created_at,
               e.updated_at
        FROM content_entries e
        JOIN content_types ct ON ct.id = e.type_id
        WHERE ct.organization_id = $1
          AND e.organization_id = $1
          AND ct.slug = $2
        ORDER BY e.{sort_column} {sort_direction}
        LIMIT $3 OFFSET $4
        "#
    );
    let data = sqlx::query_as::<_, ContentEntryResponse>(&sql)
        .bind(tenant.organization_id)
        .bind(&type_slug)
        .bind(per_page)
        .bind(offset)
        .fetch_all(db.as_mut())
        .await?;

    Ok(Json(EntryListResponse {
        data,
        page,
        per_page,
    }))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}",
    tag = "entries",
    params(("type_slug" = String, Path, description = "Content type slug")),
    request_body = EntryRequest,
    responses((status = 200, description = "Created entry", body = ContentEntryResponse))
)]
pub async fn create_entry(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Extension(tenant): Extension<TenantContext>,
    Path(type_slug): Path<String>,
    Json(payload): Json<EntryRequest>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    quota::ensure_content_capacity(&state.db, &tenant).await?;
    let content_type = load_content_type_by_slug(&state, &tenant, &type_slug).await?;
    let fields = parse_fields(&content_type.fields)?;
    let data = plugins::run_entry_before_save(
        &state,
        tenant.organization_id,
        &type_slug,
        payload.data,
        claims.sub,
    )
    .await?;
    let data = security::sanitize_entry_data(&fields, data);
    validate_entry_data(&fields, &data)?;

    let mut tx = rls::begin_tenant_transaction(&state.db, &tenant).await?;
    let row = sqlx::query_as::<_, ContentEntryResponse>(
        r#"
        INSERT INTO content_entries (organization_id, type_id, data, author_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id,
                  type_id,
                  data,
                  status::text as status,
                  version,
                  author_id,
                  published_at,
                  created_at,
                  updated_at
        "#,
    )
    .bind(tenant.organization_id)
    .bind(content_type.id)
    .bind(data)
    .bind(claims.sub)
    .fetch_one(&mut *tx)
    .await?;
    entry_revisions::capture_content_change(
        &mut tx,
        tenant.organization_id,
        row.id,
        row.version,
        &row.data,
        &content_type.fields,
        row.author_id,
    )
    .await?;
    tx.commit().await?;

    Ok(Json(row))
}

#[utoipa::path(
    get,
    path = "/api/entries/{type_slug}/{id}",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Entry", body = ContentEntryResponse))
)]
pub async fn get_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    load_entry(&state, &tenant, &type_slug, id).await.map(Json)
}

#[utoipa::path(
    put,
    path = "/api/entries/{type_slug}/{id}",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    request_body = EntryUpdateRequest,
    responses(
        (status = 200, description = "Updated entry", body = ContentEntryResponse),
        (status = 409, description = "The entry version is stale")
    )
)]
pub async fn update_entry(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
    Json(payload): Json<EntryUpdateRequest>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    if payload.expected_version.is_some_and(|version| version < 1) {
        return Err(AppError::Validation(
            "expected_version must be positive".to_owned(),
        ));
    }
    let content_type = load_content_type_by_slug(&state, &tenant, &type_slug).await?;
    let fields = parse_fields(&content_type.fields)?;
    let data = plugins::run_entry_before_save(
        &state,
        tenant.organization_id,
        &type_slug,
        payload.data,
        claims.sub,
    )
    .await?;
    let data = security::sanitize_entry_data(&fields, data);
    validate_entry_data(&fields, &data)?;

    let mut tx = rls::begin_tenant_transaction(&state.db, &tenant).await?;
    let current = sqlx::query_as::<_, LockedEntryState>(
        r#"
        SELECT data, status::text as status, version
        FROM content_entries
        WHERE id = $1 AND type_id = $2 AND organization_id = $3
        FOR UPDATE
        "#,
    )
    .bind(id)
    .bind(content_type.id)
    .bind(tenant.organization_id)
    .fetch_one(&mut *tx)
    .await?;
    if payload
        .expected_version
        .is_some_and(|expected| expected != current.version)
    {
        return Err(AppError::Conflict(
            "entry changed since it was loaded; reload before saving".to_owned(),
        ));
    }
    let content_changed = entry_revisions::payload_changed(&current.data, &data);

    let row = sqlx::query_as::<_, ContentEntryResponse>(
        r#"
        UPDATE content_entries
        SET data = $3,
            version = version + 1,
            updated_at = now()
        WHERE id = $1 AND type_id = $2 AND organization_id = $4
        RETURNING id,
                  type_id,
                  data,
                  status::text as status,
                  version,
                  author_id,
                  published_at,
                  created_at,
                  updated_at
        "#,
    )
    .bind(id)
    .bind(content_type.id)
    .bind(data)
    .bind(tenant.organization_id)
    .fetch_one(&mut *tx)
    .await?;

    if content_changed {
        entry_revisions::capture_content_change(
            &mut tx,
            tenant.organization_id,
            row.id,
            row.version,
            &row.data,
            &content_type.fields,
            Some(claims.sub),
        )
        .await?;
    }
    tx.commit().await?;

    if row.status == "published" {
        delivery::invalidate_content_cache(&state, tenant.organization_id, &type_slug).await;
    }

    Ok(Json(row))
}

#[utoipa::path(
    get,
    path = "/api/entries/{type_slug}/{id}/revisions",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id"),
        ("before_version" = Option<i32>, Query, description = "Return revisions with a lower version"),
        ("limit" = Option<i64>, Query, description = "Maximum revisions to return, from 1 to 50")
    ),
    responses((status = 200, description = "Entry revision metadata", body = entry_revisions::EntryRevisionListResponse))
)]
pub async fn list_entry_revisions(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
    Query(query): Query<EntryRevisionListQuery>,
) -> Result<Json<entry_revisions::EntryRevisionListResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    if query.before_version.is_some_and(|version| version < 1) {
        return Err(AppError::Validation(
            "before_version must be positive".to_owned(),
        ));
    }
    let limit = query.limit.unwrap_or(20).clamp(1, 50);
    load_entry(&state, &tenant, &type_slug, id).await?;

    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    let mut rows = sqlx::query_as::<_, entry_revisions::EntryRevisionSummary>(
        r#"
        SELECT revision.version, revision.source, revision.captured_at, revision.created_by
        FROM content_entry_revisions revision
        JOIN content_entries entry
          ON entry.id = revision.entry_id
         AND entry.organization_id = revision.organization_id
        JOIN content_types content_type
          ON content_type.id = entry.type_id
         AND content_type.organization_id = entry.organization_id
        WHERE revision.organization_id = $1
          AND revision.entry_id = $2
          AND content_type.slug = $3
          AND revision.captured_at >= now() - interval '90 days'
          AND ($4::integer IS NULL OR revision.version < $4)
        ORDER BY revision.version DESC
        LIMIT $5
        "#,
    )
    .bind(tenant.organization_id)
    .bind(id)
    .bind(&type_slug)
    .bind(query.before_version)
    .bind(limit + 1)
    .fetch_all(db.as_mut())
    .await?;

    let next_cursor = if rows.len() as i64 > limit {
        rows.truncate(limit as usize);
        rows.last().map(|row| row.version)
    } else {
        None
    };

    Ok(Json(entry_revisions::EntryRevisionListResponse {
        data: rows,
        next_cursor,
    }))
}

#[utoipa::path(
    get,
    path = "/api/entries/{type_slug}/{id}/revisions/{version}",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id"),
        ("version" = i32, Path, description = "Entry version")
    ),
    responses((status = 200, description = "Entry revision payload", body = entry_revisions::EntryRevisionResponse))
)]
pub async fn get_entry_revision(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id, version)): Path<(String, Uuid, i32)>,
) -> Result<Json<entry_revisions::EntryRevisionResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    if version < 1 {
        return Err(AppError::Validation("version must be positive".to_owned()));
    }
    load_entry(&state, &tenant, &type_slug, id).await?;

    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    let revision = sqlx::query_as::<_, entry_revisions::EntryRevisionResponse>(
        r#"
        SELECT revision.version, revision.data, revision.field_schema, revision.source,
               revision.captured_at, revision.created_by
        FROM content_entry_revisions revision
        JOIN content_entries entry
          ON entry.id = revision.entry_id
         AND entry.organization_id = revision.organization_id
        JOIN content_types content_type
          ON content_type.id = entry.type_id
         AND content_type.organization_id = entry.organization_id
        WHERE revision.organization_id = $1
          AND revision.entry_id = $2
          AND revision.version = $3
          AND content_type.slug = $4
          AND revision.captured_at >= now() - interval '90 days'
        "#,
    )
    .bind(tenant.organization_id)
    .bind(id)
    .bind(version)
    .bind(&type_slug)
    .fetch_one(db.as_mut())
    .await?;

    Ok(Json(revision))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/revisions/{version}/restore",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id"),
        ("version" = i32, Path, description = "Revision version to restore")
    ),
    request_body = EntryRevisionRestoreRequest,
    responses(
        (status = 200, description = "Restored entry as a new draft revision", body = ContentEntryResponse),
        (status = 404, description = "Entry or revision not found"),
        (status = 409, description = "Current version is stale or entry is not a draft"),
        (status = 422, description = "Revision is incompatible with the current content type")
    )
)]
pub async fn restore_entry_revision(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id, version)): Path<(String, Uuid, i32)>,
    Json(payload): Json<EntryRevisionRestoreRequest>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    if version < 1 || payload.expected_version < 1 {
        return Err(AppError::Validation(
            "revision and expected versions must be positive".to_owned(),
        ));
    }

    let mut tx = rls::begin_tenant_transaction(&state.db, &tenant).await?;
    let content_type = sqlx::query_as::<_, LockedContentType>(
        r#"
        SELECT id, fields
        FROM content_types
        WHERE slug = $1 AND organization_id = $2
        FOR SHARE
        "#,
    )
    .bind(&type_slug)
    .bind(tenant.organization_id)
    .fetch_one(&mut *tx)
    .await?;

    let current = sqlx::query_as::<_, LockedEntryState>(
        r#"
        SELECT data, status::text as status, version
        FROM content_entries
        WHERE id = $1 AND type_id = $2 AND organization_id = $3
        FOR UPDATE
        "#,
    )
    .bind(id)
    .bind(content_type.id)
    .bind(tenant.organization_id)
    .fetch_one(&mut *tx)
    .await?;

    if current.status != "draft" {
        return Err(AppError::Conflict(
            "revision restore is only available while the entry is a draft".to_owned(),
        ));
    }
    if current.version != payload.expected_version {
        return Err(AppError::Conflict(
            "entry changed since its revisions were loaded; reload before restoring".to_owned(),
        ));
    }

    let revision_data = sqlx::query_scalar::<_, Value>(
        r#"
        SELECT data
        FROM content_entry_revisions
        WHERE organization_id = $1
          AND entry_id = $2
          AND version = $3
          AND captured_at >= now() - interval '90 days'
        FOR SHARE
        "#,
    )
    .bind(tenant.organization_id)
    .bind(id)
    .bind(version)
    .fetch_one(&mut *tx)
    .await?;

    let fields = parse_fields(&content_type.fields)?;
    let restored_data = plugins::run_entry_before_save(
        &state,
        tenant.organization_id,
        &type_slug,
        revision_data,
        claims.sub,
    )
    .await?;
    let restored_data = security::sanitize_entry_data(&fields, restored_data);
    validate_restored_entry_data(&fields, &restored_data)?;
    validate_entry_reference_ownership(&mut tx, tenant.organization_id, &fields, &restored_data)
        .await?;

    let row = sqlx::query_as::<_, ContentEntryResponse>(
        r#"
        UPDATE content_entries
        SET data = $4,
            version = version + 1,
            updated_at = now()
        WHERE id = $1
          AND type_id = $2
          AND organization_id = $3
          AND version = $5
          AND status = 'draft'
        RETURNING id,
                  type_id,
                  data,
                  status::text as status,
                  version,
                  author_id,
                  published_at,
                  created_at,
                  updated_at
        "#,
    )
    .bind(id)
    .bind(content_type.id)
    .bind(tenant.organization_id)
    .bind(restored_data)
    .bind(payload.expected_version)
    .fetch_one(&mut *tx)
    .await?;

    entry_revisions::capture_restore(
        &mut tx,
        tenant.organization_id,
        row.id,
        row.version,
        &row.data,
        &content_type.fields,
        Some(claims.sub),
    )
    .await?;
    audit::record_in_transaction(
        &mut tx,
        tenant.organization_id,
        Some(claims.sub),
        "content.entry.revision.restore",
        "content_entry",
        Some(row.id),
        serde_json::json!({
            "type_slug": type_slug,
            "source_version": version,
            "restored_version": row.version,
        }),
    )
    .await?;
    tx.commit().await?;

    Ok(Json(row))
}

#[utoipa::path(
    delete,
    path = "/api/entries/{type_slug}/{id}",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Deleted entry", body = ContentEntryResponse))
)]
pub async fn delete_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    let mut db = rls::tenant_connection(&state.db, &tenant).await?;
    rbac::require_org_any(&tenant.role, &[rbac::ORG_ADMIN, rbac::ORG_EDITOR])?;
    let content_type = load_content_type_by_slug(&state, &tenant, &type_slug).await?;

    let row = sqlx::query_as::<_, ContentEntryResponse>(
        r#"
        DELETE FROM content_entries
        WHERE id = $1 AND type_id = $2 AND organization_id = $3
        RETURNING id,
                  type_id,
                  data,
                  status::text as status,
                  version,
                  author_id,
                  published_at,
                  created_at,
                  updated_at
        "#,
    )
    .bind(id)
    .bind(content_type.id)
    .bind(tenant.organization_id)
    .fetch_one(db.as_mut())
    .await?;

    if row.status == "published" {
        delivery::invalidate_content_cache(&state, tenant.organization_id, &type_slug).await;
    }

    audit::record(
        &state.db,
        &tenant,
        "content.entry.delete",
        "content_entry",
        Some(row.id),
        serde_json::json!({ "type_slug": &type_slug, "status": &row.status, "version": row.version }),
    )
    .await?;

    Ok(Json(row))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/submit-review",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Submitted entry for review", body = ContentEntryResponse))
)]
pub async fn submit_entry_for_review(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_writer(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::PendingReview,
        false,
    )
    .await?;
    Ok(Json(entry))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/publish",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Published entry", body = ContentEntryResponse))
)]
pub async fn publish_entry(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_publisher(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::Published,
        true,
    )
    .await?;
    delivery::invalidate_content_cache(&state, tenant.organization_id, &type_slug).await;
    plugins::run_entry_after_publish(
        &state,
        tenant.organization_id,
        &type_slug,
        entry.data.clone(),
        claims.sub,
    )
    .await?;
    webhooks::trigger_event(
        &state,
        tenant.organization_id,
        webhooks::ENTRY_PUBLISH,
        entry_webhook_payload(webhooks::ENTRY_PUBLISH, &tenant, &type_slug, &entry),
    )
    .await;
    Ok(Json(entry))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/unpublish",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Unpublished entry", body = ContentEntryResponse))
)]
pub async fn unpublish_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_entry_publisher(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::Draft,
        true,
    )
    .await?;
    delivery::invalidate_content_cache(&state, tenant.organization_id, &type_slug).await;
    webhooks::trigger_event(
        &state,
        tenant.organization_id,
        webhooks::ENTRY_UNPUBLISH,
        entry_webhook_payload(webhooks::ENTRY_UNPUBLISH, &tenant, &type_slug, &entry),
    )
    .await;
    Ok(Json(entry))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/reject",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Rejected entry", body = ContentEntryResponse))
)]
pub async fn reject_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_workflow_reviewer(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::Draft,
        true,
    )
    .await?;
    Ok(Json(entry))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/archive",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Archived entry", body = ContentEntryResponse))
)]
pub async fn archive_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_workflow_reviewer(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::Archived,
        true,
    )
    .await?;
    delivery::invalidate_content_cache(&state, tenant.organization_id, &type_slug).await;
    Ok(Json(entry))
}

#[utoipa::path(
    post,
    path = "/api/entries/{type_slug}/{id}/restore",
    tag = "entries",
    params(
        ("type_slug" = String, Path, description = "Content type slug"),
        ("id" = Uuid, Path, description = "Entry id")
    ),
    responses((status = 200, description = "Restored entry", body = ContentEntryResponse))
)]
pub async fn restore_entry(
    State(state): State<AppState>,
    Extension(tenant): Extension<TenantContext>,
    Path((type_slug, id)): Path<(String, Uuid)>,
) -> Result<Json<ContentEntryResponse>, AppError> {
    rbac::require_org_workflow_reviewer(&tenant.role)?;
    let entry = transition_entry(
        &state,
        &tenant,
        &type_slug,
        id,
        workflow::WorkflowStatus::Draft,
        true,
    )
    .await?;
    Ok(Json(entry))
}

fn entry_webhook_payload(
    event: &str,
    tenant: &TenantContext,
    type_slug: &str,
    entry: &ContentEntryResponse,
) -> Value {
    serde_json::json!({
        "event": event,
        "entity": "entry",
        "organization_id": tenant.organization_id,
        "organization_slug": tenant.organization_slug,
        "type_slug": type_slug,
        "entry": entry,
    })
}

async fn transition_entry(
    state: &AppState,
    tenant: &TenantContext,
    type_slug: &str,
    id: Uuid,
    status: workflow::WorkflowStatus,
    can_bypass_review: bool,
) -> Result<ContentEntryResponse, AppError> {
    let mut db = rls::tenant_connection(&state.db, tenant).await?;
    let content_type = load_content_type_by_slug(state, tenant, type_slug).await?;
    let current = load_entry(state, tenant, type_slug, id).await?;
    workflow::require_transition(&current.status, status, can_bypass_review)?;
    let next_status = status.as_str();
    let published_at_sql = if status == workflow::WorkflowStatus::Published {
        "now()"
    } else {
        "NULL"
    };
    let sql = format!(
        r#"
        UPDATE content_entries
        SET status = $3::content_status,
            published_at = {published_at_sql},
            version = version + 1,
            updated_at = now()
        WHERE id = $1 AND type_id = $2 AND organization_id = $4
        RETURNING id,
                  type_id,
                  data,
                  status::text as status,
                  version,
                  author_id,
                  published_at,
                  created_at,
                  updated_at
        "#
    );

    sqlx::query_as::<_, ContentEntryResponse>(&sql)
        .bind(id)
        .bind(content_type.id)
        .bind(next_status)
        .bind(tenant.organization_id)
        .fetch_one(db.as_mut())
        .await
        .map_err(AppError::from)
}

async fn load_content_type_by_id(
    state: &AppState,
    tenant: &TenantContext,
    id: Uuid,
) -> Result<ContentTypeResponse, AppError> {
    let mut db = rls::tenant_connection(&state.db, tenant).await?;
    sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        SELECT id, name, slug, fields, created_by, created_at, updated_at
        FROM content_types
        WHERE id = $1 AND organization_id = $2
        "#,
    )
    .bind(id)
    .bind(tenant.organization_id)
    .fetch_one(db.as_mut())
    .await
    .map_err(AppError::from)
}

async fn load_content_type_by_slug(
    state: &AppState,
    tenant: &TenantContext,
    slug: &str,
) -> Result<ContentTypeResponse, AppError> {
    let mut db = rls::tenant_connection(&state.db, tenant).await?;
    sqlx::query_as::<_, ContentTypeResponse>(
        r#"
        SELECT id, name, slug, fields, created_by, created_at, updated_at
        FROM content_types
        WHERE slug = $1 AND organization_id = $2
        "#,
    )
    .bind(slug)
    .bind(tenant.organization_id)
    .fetch_one(db.as_mut())
    .await
    .map_err(AppError::from)
}

async fn load_entry(
    state: &AppState,
    tenant: &TenantContext,
    type_slug: &str,
    id: Uuid,
) -> Result<ContentEntryResponse, AppError> {
    let mut db = rls::tenant_connection(&state.db, tenant).await?;
    sqlx::query_as::<_, ContentEntryResponse>(
        r#"
        SELECT e.id,
               e.type_id,
               e.data,
               e.status::text as status,
               e.version,
               e.author_id,
               e.published_at,
               e.created_at,
               e.updated_at
        FROM content_entries e
        JOIN content_types ct ON ct.id = e.type_id
        WHERE ct.organization_id = $1
          AND e.organization_id = $1
          AND ct.slug = $2
          AND e.id = $3
        "#,
    )
    .bind(tenant.organization_id)
    .bind(type_slug)
    .bind(id)
    .fetch_one(db.as_mut())
    .await
    .map_err(AppError::from)
}

async fn validate_entry_reference_ownership(
    tx: &mut Transaction<'_, Postgres>,
    organization_id: Uuid,
    fields: &FieldSchemaDocument,
    data: &Value,
) -> Result<(), AppError> {
    let object = data
        .as_object()
        .ok_or_else(|| AppError::Validation("entry data must be a JSON object".to_owned()))?;

    for field in fields
        .fields
        .iter()
        .filter(|field| matches!(field.field_type.as_str(), "media" | "relation"))
    {
        let Some(value) = object.get(&field.name) else {
            continue;
        };
        let references: Vec<&str> = if field.multiple.unwrap_or(false) {
            value
                .as_array()
                .ok_or_else(|| {
                    AppError::Validation(format!(
                        "field '{}' must contain a list of references",
                        field.name
                    ))
                })?
                .iter()
                .map(|item| {
                    item.as_str().ok_or_else(|| {
                        AppError::Validation(format!(
                            "field '{}' must contain string references",
                            field.name
                        ))
                    })
                })
                .collect::<Result<_, _>>()?
        } else {
            vec![value.as_str().ok_or_else(|| {
                AppError::Validation(format!(
                    "field '{}' must contain a string reference",
                    field.name
                ))
            })?]
        };

        for reference in references
            .into_iter()
            .filter(|reference| !reference.is_empty())
        {
            if field.field_type == "media" {
                let media_type = if let Ok(media_id) = Uuid::parse_str(reference) {
                    sqlx::query_scalar::<_, String>(
                        r#"
                        SELECT mime_type
                        FROM media
                        WHERE id = $1 AND organization_id = $2
                        FOR KEY SHARE
                        "#,
                    )
                    .bind(media_id)
                    .bind(organization_id)
                    .fetch_optional(&mut **tx)
                    .await?
                } else {
                    let media_url_type = sqlx::query_scalar::<_, String>(
                        r#"
                        SELECT media.mime_type
                        FROM media
                        WHERE media.organization_id = $1
                          AND media.url = $2
                        FOR KEY SHARE OF media
                        "#,
                    )
                    .bind(organization_id)
                    .bind(reference)
                    .fetch_optional(&mut **tx)
                    .await?;
                    if media_url_type.is_some() {
                        media_url_type
                    } else {
                        sqlx::query_scalar::<_, String>(
                            r#"
                            SELECT media.mime_type
                            FROM media
                            JOIN media_variants variant
                              ON variant.media_id = media.id
                             AND variant.organization_id = media.organization_id
                            WHERE media.organization_id = $1
                              AND variant.url = $2
                            FOR KEY SHARE OF media, variant
                            "#,
                        )
                        .bind(organization_id)
                        .bind(reference)
                        .fetch_optional(&mut **tx)
                        .await?
                    }
                }
                .ok_or_else(|| {
                    AppError::Validation(format!(
                        "field '{}' references media that is no longer available in this organization",
                        field.name
                    ))
                })?;
                if field.allowed_types.as_ref().is_some_and(|allowed| {
                    !allowed.is_empty() && !media_type_matches(&media_type, allowed)
                }) {
                    return Err(AppError::Validation(format!(
                        "field '{}' references media that does not match the current allowed types",
                        field.name
                    )));
                }
            } else {
                let reference_id = Uuid::parse_str(reference).map_err(|_| {
                    AppError::Validation(format!(
                        "field '{}' contains a reference that is no longer available",
                        field.name
                    ))
                })?;
                let target_type = field.target_type.as_deref().filter(|slug| !slug.is_empty());
                sqlx::query_scalar::<_, Uuid>(
                    r#"
                    SELECT entry.id
                    FROM content_entries entry
                    JOIN content_types target_type
                      ON target_type.id = entry.type_id
                     AND target_type.organization_id = entry.organization_id
                    WHERE entry.id = $1
                      AND entry.organization_id = $2
                      AND ($3::text IS NULL OR target_type.slug = $3)
                    FOR KEY SHARE OF entry, target_type
                    "#,
                )
                .bind(reference_id)
                .bind(organization_id)
                .bind(target_type)
                .fetch_optional(&mut **tx)
                .await?
                .ok_or_else(|| {
                    AppError::Validation(format!(
                        "field '{}' references an entry that is no longer available in this organization",
                        field.name
                    ))
                })?;
            }
        }
    }

    Ok(())
}

fn media_type_matches(media_type: &str, allowed_types: &[String]) -> bool {
    let media_type = media_type.to_ascii_lowercase();
    allowed_types.iter().any(|allowed| {
        let allowed = allowed.trim().to_ascii_lowercase();
        if allowed == "*" || allowed == "*/*" {
            true
        } else if let Some(prefix) = allowed.strip_suffix("/*") {
            media_type.starts_with(&format!("{prefix}/"))
        } else {
            media_type == allowed
        }
    })
}

fn validate_content_type_request(payload: &ContentTypeRequest) -> Result<(), AppError> {
    if payload.name.trim().is_empty() {
        return Err(AppError::Validation("name is required".to_owned()));
    }
    if !is_valid_slug(payload.slug.trim()) {
        return Err(AppError::Validation("slug is invalid".to_owned()));
    }
    parse_fields(&payload.fields)?;
    Ok(())
}

fn parse_sort(sort: Option<&str>) -> Result<(&'static str, &'static str), AppError> {
    let Some(sort) = sort else {
        return Ok(("created_at", "DESC"));
    };

    let (field, direction) = sort.split_once(':').unwrap_or((sort, "desc"));
    let field = match field {
        "created_at" => "created_at",
        "updated_at" => "updated_at",
        "published_at" => "published_at",
        other => {
            return Err(AppError::Validation(format!(
                "sort field '{other}' is not supported"
            )));
        }
    };
    let direction = match direction.to_ascii_lowercase().as_str() {
        "asc" => "ASC",
        "desc" => "DESC",
        other => {
            return Err(AppError::Validation(format!(
                "sort direction '{other}' is not supported"
            )));
        }
    };

    Ok((field, direction))
}

fn validate_status(status: &str) -> Result<(), AppError> {
    workflow::WorkflowStatus::parse(status)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::media_type_matches;

    #[test]
    fn restore_checks_current_media_allowlist() {
        assert!(media_type_matches(
            "image/png",
            &["image/*".to_owned(), "video/mp4".to_owned()]
        ));
        assert!(media_type_matches("video/mp4", &["video/mp4".to_owned()]));
        assert!(!media_type_matches(
            "application/pdf",
            &["image/*".to_owned()]
        ));
    }
}
