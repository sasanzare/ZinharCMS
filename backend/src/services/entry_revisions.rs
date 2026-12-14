use std::time::Duration;

use serde::Serialize;
use sqlx::{PgPool, Postgres, Transaction};
use uuid::Uuid;

use crate::error::AppError;
use crate::services::rls;

const RETENTION_DAYS: i32 = 90;
const MAX_REVISIONS_PER_ENTRY: i64 = 50;
const CLEANUP_BATCH_SIZE: i64 = 1000;
const CLEANUP_INTERVAL: Duration = Duration::from_secs(60 * 60);
const CLEANUP_LOCK_KEY: i64 = 7_304_202_701;

pub fn payload_changed(previous: &serde_json::Value, next: &serde_json::Value) -> bool {
    previous != next
}

#[derive(Debug, Clone, Serialize, sqlx::FromRow, utoipa::ToSchema)]
pub struct EntryRevisionSummary {
    pub version: i32,
    pub source: String,
    pub captured_at: chrono::DateTime<chrono::Utc>,
    pub created_by: Option<Uuid>,
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub struct EntryRevisionListResponse {
    pub data: Vec<EntryRevisionSummary>,
    pub next_cursor: Option<i32>,
}

#[derive(Debug, Serialize, sqlx::FromRow, utoipa::ToSchema)]
pub struct EntryRevisionResponse {
    pub version: i32,
    pub data: serde_json::Value,
    pub field_schema: serde_json::Value,
    pub source: String,
    pub captured_at: chrono::DateTime<chrono::Utc>,
    pub created_by: Option<Uuid>,
}

#[derive(Clone, Copy)]
enum RevisionSource {
    ContentChange,
    Restore,
}

impl RevisionSource {
    fn as_str(self) -> &'static str {
        match self {
            Self::ContentChange => "content_change",
            Self::Restore => "restore",
        }
    }
}

struct RevisionInsert<'a> {
    organization_id: Uuid,
    entry_id: Uuid,
    version: i32,
    data: &'a serde_json::Value,
    field_schema: &'a serde_json::Value,
    created_by: Option<Uuid>,
    source: RevisionSource,
}

pub async fn capture_content_change(
    tx: &mut Transaction<'_, Postgres>,
    organization_id: Uuid,
    entry_id: Uuid,
    version: i32,
    data: &serde_json::Value,
    field_schema: &serde_json::Value,
    created_by: Option<Uuid>,
) -> Result<(), sqlx::Error> {
    insert_revision(
        tx,
        RevisionInsert {
            organization_id,
            entry_id,
            version,
            data,
            field_schema,
            created_by,
            source: RevisionSource::ContentChange,
        },
    )
    .await
}

pub async fn capture_restore(
    tx: &mut Transaction<'_, Postgres>,
    organization_id: Uuid,
    entry_id: Uuid,
    version: i32,
    data: &serde_json::Value,
    field_schema: &serde_json::Value,
    created_by: Option<Uuid>,
) -> Result<(), sqlx::Error> {
    insert_revision(
        tx,
        RevisionInsert {
            organization_id,
            entry_id,
            version,
            data,
            field_schema,
            created_by,
            source: RevisionSource::Restore,
        },
    )
    .await
}

async fn insert_revision(
    tx: &mut Transaction<'_, Postgres>,
    revision: RevisionInsert<'_>,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO content_entry_revisions (
          organization_id, entry_id, version, data, field_schema, source, created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        "#,
    )
    .bind(revision.organization_id)
    .bind(revision.entry_id)
    .bind(revision.version)
    .bind(revision.data)
    .bind(revision.field_schema)
    .bind(revision.source.as_str())
    .bind(revision.created_by)
    .execute(&mut **tx)
    .await?;

    trim_entry(tx, revision.organization_id, revision.entry_id).await
}

async fn trim_entry(
    tx: &mut Transaction<'_, Postgres>,
    organization_id: Uuid,
    entry_id: Uuid,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        WITH ranked AS (
          SELECT id,
                 row_number() OVER (ORDER BY version DESC, captured_at DESC) AS position
          FROM content_entry_revisions
          WHERE organization_id = $1 AND entry_id = $2
            AND captured_at >= now() - make_interval(days => $3)
        )
        DELETE FROM content_entry_revisions revision
        WHERE revision.organization_id = $1
          AND revision.entry_id = $2
          AND (
            revision.captured_at < now() - make_interval(days => $3)
            OR EXISTS (
              SELECT 1 FROM ranked
              WHERE ranked.id = revision.id AND ranked.position > $4
            )
          )
        "#,
    )
    .bind(organization_id)
    .bind(entry_id)
    .bind(RETENTION_DAYS)
    .bind(MAX_REVISIONS_PER_ENTRY)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

pub fn start_retention_worker(pool: PgPool) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(CLEANUP_INTERVAL);
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        loop {
            interval.tick().await;
            if let Err(error) = purge_expired_revisions(&pool).await {
                tracing::error!(%error, "failed to purge expired entry revisions");
            }
        }
    });
}

async fn purge_expired_revisions(pool: &PgPool) -> Result<(), AppError> {
    loop {
        let mut tx = rls::begin_bypass_transaction(pool).await?;
        let acquired = sqlx::query_scalar::<_, bool>("SELECT pg_try_advisory_xact_lock($1)")
            .bind(CLEANUP_LOCK_KEY)
            .fetch_one(&mut *tx)
            .await?;
        if !acquired {
            tx.rollback().await?;
            return Ok(());
        }

        let deleted = sqlx::query(
            r#"
            WITH expired AS (
              SELECT id
              FROM content_entry_revisions
              WHERE captured_at < now() - make_interval(days => $1)
              ORDER BY captured_at
              LIMIT $2
            )
            DELETE FROM content_entry_revisions revision
            USING expired
            WHERE revision.id = expired.id
            "#,
        )
        .bind(RETENTION_DAYS)
        .bind(CLEANUP_BATCH_SIZE)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        tx.commit().await?;

        if deleted < CLEANUP_BATCH_SIZE as u64 {
            return Ok(());
        }
        tokio::task::yield_now().await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_a_payload_change_requires_a_revision() {
        let before = json!({ "title": "Synthetic", "nested": { "enabled": true } });
        let unchanged = json!({ "nested": { "enabled": true }, "title": "Synthetic" });
        let changed = json!({ "title": "Synthetic v2", "nested": { "enabled": true } });

        assert!(!payload_changed(&before, &unchanged));
        assert!(payload_changed(&before, &changed));
    }

    #[test]
    fn revision_retention_bounds_match_the_approved_policy() {
        assert_eq!(MAX_REVISIONS_PER_ENTRY, 50);
        assert_eq!(RETENTION_DAYS, 90);
    }
}
