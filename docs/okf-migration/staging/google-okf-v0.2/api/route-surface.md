---
type: API Endpoint
title: Route Surface
description: Current Axum route registrations and generated OpenAPI surface grouped by middleware boundary and route family.
status: draft
sources:
  - id: source-route-composition
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes/mod.rs
    title: Root router and OpenAPI composition
  - id: source-route-modules
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes
    title: Current route modules
  - id: source-client-api
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/frontend/src/services/api.ts
    title: Frontend API client boundary
  - id: source-api-docs
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/API.md
    title: Current API guide
---

# Authority and middleware boundary

`backend/src/routes/mod.rs` is the authority for current reachability. It
composes system endpoints, public routers, an authenticated router protected by
auth middleware, and a tenant-protected router protected by tenant middleware.
The root router also applies the configured upload body limit. The separate
preview router is public at the HTTP path but performs ticket, Origin, and
current authorization checks in its handler.

The same module derives an OpenAPI document from an explicit `utoipa::OpenApi`
handler list and exposes it at `GET /openapi.json`. The generated document is a
machine-readable view of the annotated/listed operations; it is not a static
checked-in contract and does not replace inspection of route registration or
handler middleware.

## System and public routes

| Method | Path | Boundary |
| --- | --- | --- |
| GET | `/`, `/health`, `/ready`, `/openapi.json` | System endpoints |
| GET | `/api/auth` | Public authentication module status |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/mfa/verify`, `/api/auth/refresh`, `/api/auth/logout` | Public authentication |
| POST | `/api/billing/stripe/webhook` | Public provider webhook handler |
| GET | `/api/v1/content/{type_slug}`, `/api/v1/content/{type_slug}/{id_or_slug}`, `/api/v1/pages`, `/api/v1/pages/{slug}`, `/api/v1/settings/public`, `/api/v1/navigation`, `/api/v1/sitemap.xml`, `/api/v1/robots.txt` | Public delivery |
| GET | `/api/preview/{page_id}` | Preview handler with ticket/origin checks |
| GET | `/uploads/public/{*path}` | Public verified-media delivery |

## Authentication and account routes

The auth-protected routes are mounted behind `auth_middleware`:

| Method | Path |
| --- | --- |
| GET | `/api/auth/me`, `/api/auth/sessions`, `/api/auth/mfa` |
| DELETE | `/api/auth/sessions/{session_id}`, `/api/auth/mfa` |
| POST | `/api/auth/logout-all`, `/api/auth/mfa/enrollment`, `/api/auth/mfa/enrollment/confirm`, `/api/auth/mfa/recovery-codes`, `/api/auth/step-up/challenge`, `/api/auth/step-up/verify`, `/api/auth/admin/users/{user_id}/revoke-sessions` |

## Organization, content, and collaboration routes

| Family | Current paths and methods |
| --- | --- |
| Organizations | `GET, POST /api/organizations`; `POST /api/organization-invitations/accept`; `GET, PUT /api/organizations/current`; `GET /api/organizations/current/members`; `PATCH, DELETE /api/organizations/current/members/{user_id}`; `GET, POST /api/organizations/current/invitations`; `DELETE /api/organizations/current/invitations/{invitation_id}`; `GET /api/organizations/current/workspace`; `GET, POST /api/organizations/current/domains`; `DELETE /api/organizations/current/domains/{domain_id}`; `GET, PUT /api/organizations/current/rate-limit`; `GET /api/organizations/current/audit-logs`; `GET /api/organizations/current/email-deliveries`; `GET /api/organizations/current/alerts`; `POST /api/organizations/current/leave`; `POST /api/organizations/current/transfer-ownership` |
| Content types and entries | `GET, POST /api/content-types`; `GET, PUT, DELETE /api/content-types/{id}`; `GET, POST /api/entries/{type_slug}`; `GET, PUT, DELETE /api/entries/{type_slug}/{id}`; `POST /api/entries/{type_slug}/{id}/submit-review`, `/publish`, `/unpublish`, `/reject`, `/archive`, `/restore` |
| Pages and components | `GET, POST /api/pages`; `GET /api/pages/slug/{slug}`; `GET, PUT, DELETE /api/pages/{id}`; `POST /api/pages/{id}/submit-review`, `/publish`, `/unpublish`, `/reject`, `/archive`, `/restore`; `GET /api/pages/{id}/versions`; `POST /api/pages/{id}/versions/{version}/restore`; `GET, POST /api/component-registry`; `GET, PUT, DELETE /api/component-registry/{component_key}`; `POST /api/pages/{id}/preview-ticket` |
| Comments | `GET, POST /api/comments`; `GET, DELETE /api/comments/{id}`; `POST, DELETE /api/comments/{id}/resolve` |
| Webhooks | `GET, POST /api/webhooks`; `GET, PUT, DELETE /api/webhooks/{id}`; `GET /api/webhooks/{id}/deliveries`; `POST /api/webhooks/{id}/test` |

## Billing, beta, media, and plugins

| Family | Current paths and methods |
| --- | --- |
| Billing | `GET /api/billing/plans`, `/api/billing/subscription`, `/api/billing/usage`; `PUT /api/billing/subscription`; `POST /api/billing/checkout`, `/api/billing/portal`, `/api/billing/usage/rebuild` |
| Beta | `GET /api/beta/dashboard`, `/api/beta/feedback`, `/api/beta/ga-blockers`; `POST /api/beta/feedback`, `/api/beta/ga-blockers`; `PATCH /api/beta/feedback/{feedback_id}`, `/api/beta/ga-blockers/{blocker_id}`; `GET /api/beta/product-dashboard`; `PUT /api/beta/participants/{organization_id}` |
| Media | `GET /api/media`; `POST /api/media/upload`; `GET /api/media/{id}`, `/api/media/{id}/download`; `PUT, DELETE /api/media/{id}` |
| Built-in plugins | `GET /api/plugins`; `GET, PUT /api/plugins/{plugin_key}`; `POST /api/plugins/{plugin_key}/enable`, `/disable` |

## Marketplace routes

| Module | Current paths and methods |
| --- | --- |
| Catalog/review/report | `GET /api/marketplace/catalog`, `/api/marketplace/catalog/{listing_slug}`, `/api/marketplace/reviews`; `GET, POST /api/marketplace/listings/{listing_id}/reviews`; `PATCH /api/marketplace/reviews/{review_id}/moderation`; `POST /api/marketplace/listings/{listing_id}/reports`; `GET /api/marketplace/reports`; `PATCH /api/marketplace/reports/{report_id}` |
| Installation/creator | `GET, POST /api/marketplace/installations`; `GET /api/marketplace/installations/{installation_id}/updates`; `POST /api/marketplace/installations/{installation_id}/enable`, `/disable`, `/uninstall`, `/update`, `/rollback`; `GET, POST /api/marketplace/creator`; `PATCH /api/marketplace/creators/{creator_id}/verification`; `GET, POST /api/marketplace/listings`; `PUT /api/marketplace/listings/{listing_id}`; `POST /api/marketplace/listings/{listing_id}/submit`, `/versions/upload`; `GET /api/marketplace/listings/{listing_id}/submissions` |
| Moderation | `GET /api/marketplace/review/queue`, `/api/marketplace/review/events`, `/api/marketplace/review/reports`; `PATCH /api/marketplace/review/submissions/{submission_id}`; `POST /api/marketplace/review/listings/{listing_id}/moderation` |
| Runtime and adapters | `GET /api/marketplace/permissions`, `/api/marketplace/runtime/status`, `/api/marketplace/runtime/components`, `/api/marketplace/hooks`; `POST /api/marketplace/installations/{installation_id}/runtime/authorize`, `/api/marketplace/kill-switches/organization`, `/api/marketplace/kill-switches/global`, `/api/marketplace/kill-switches/{kill_switch_id}/lift`, `/api/marketplace/templates/{installation_id}/preview`, `/api/marketplace/templates/{installation_id}/import`, `/api/marketplace/hooks/{hook_type}/authorize` |
| Finance and analytics | `GET /api/marketplace/purchases`, `/api/marketplace/revenue-ledger`, `/api/marketplace/creators/{creator_id}/payout`, `/api/marketplace/creators/{creator_id}/balance`, `/api/marketplace/creators/{creator_id}/analytics`, `/api/marketplace/analytics/admin`; `POST /api/marketplace/purchases/checkout`, `/api/marketplace/creators/{creator_id}/payout`, `/api/marketplace/creators/{creator_id}/payout/verify`, `/api/marketplace/creators/{creator_id}/payout/request` |

## Contract limits

The route tree proves repository registration and the handler source proves
authorization/data behavior. It does not establish API versioning,
compatibility windows, deprecation policy, or an external support window. Those
remain separate policy questions. The family-level boundary is summarized by
[API contract overview](/api/api-contract-overview.md), while authentication,
tenant isolation, and Marketplace safety have their own Concepts.

## Reconstructed request lifecycle

### api-request-lifecycle

```mermaid
flowchart LR
  request[Incoming request] --> root[Axum root router]
  root --> system[System endpoints]
  root --> public[Public routers]
  root --> auth[Auth-protected router]
  root --> tenant[Tenant-protected router]
  auth --> auth_middleware[Authentication middleware]
  tenant --> tenant_middleware[Tenant middleware and upload limit]
  auth_middleware --> services[Handlers and services]
  tenant_middleware --> services
  public --> services
  services --> database[PostgreSQL and Redis state]
```
