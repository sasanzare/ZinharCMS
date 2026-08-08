---
type: Architecture
title: Architecture Decision Records
description: Current source-derived architectural constraints and rationale for the ZinharCMS modular monolith.
status: draft
sources:
  - id: source-runtime
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/main.rs
    title: Backend process composition
  - id: source-routes
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes/mod.rs
    title: Route and middleware composition
  - id: source-rls
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/rls.rs
    title: Tenant database access boundary
  - id: source-marketplace
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/marketplace_runtime.rs
    title: Marketplace runtime boundary
  - id: source-release
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/V3_MARKETPLACE_RELEASE_NOTES.md
    title: Source-release and deployment boundary
---

# Current records

These records describe constraints observable in the current repository. They
are not a copy of the legacy architecture reports and are not a claim that a
formal ADR process or owner approval exists.

| Record | Current constraint | Rationale and evidence |
| --- | --- | --- |
| ADR-CURRENT-001 | The application is a modular monolith. | One Rust/Axum/Tokio backend owns route registration, services, persistence, migrations, and host-controlled adapters; the React/Vite application is a separate client build. No independently deployed service boundary is defined in the repository. |
| ADR-CURRENT-002 | Request processing is layered by reachability and trust boundary. | `backend/src/routes/mod.rs` composes system, public, authenticated, and tenant-protected routers. Authentication middleware protects the authenticated tree; tenant middleware protects tenant routes; the preview WebSocket route is composed separately. |
| ADR-CURRENT-003 | PostgreSQL migrations and application tenant access form one persistence boundary. | SQLx embeds and runs the ordered migrations at backend startup. The RLS service, migration `0009`, explicit tenant predicates, and tenant tests work together; source code does not prove every deployed database role or applied schema. |
| ADR-CURRENT-004 | Marketplace extensions are host-controlled and uploaded package code is not executed. | Built-in plugins run in the trusted backend, while Marketplace validation/runtime services expose adapter operations and policy checks. The Marketplace runtime documentation preserves the non-execution boundary. |
| ADR-CURRENT-005 | File storage is an application-owned local filesystem boundary with database state. | Media routes, path-hardening helpers, image processing, checksums, lifecycle states, and cleanup jobs coordinate storage with PostgreSQL. Shared production storage, CDN behavior, and durability remain unresolved. |
| ADR-CURRENT-006 | CI and source publication are separate from production deployment. | GitHub workflows run configured backend/frontend checks, while the release notes define a source-code release gate and explicitly separate future production General Availability. No promotion or deployment workflow is tracked. |

## Consequences and related Concepts

The [system architecture](/architecture/system-architecture.md) and [runtime
boundaries](/architecture/runtime-and-request-boundaries.md) describe the
resulting composition. The [database tenant policy](/database/tenant-data-policy.md)
and [tenant isolation](/security/tenant-isolation.md) describe enforcement
details. The migration-specific choices remain in [migration and architecture
decisions](/decisions/migration-and-architecture-decisions.md); this Concept
owns current implementation constraints instead of migration history.

## Non-decisions

The repository does not decide production ingress/TLS, environment promotion,
backup and recovery, observability/SLO ownership, legal retention, public
custom-domain routing, or durable code/document ownership. Those questions
must not be inferred from Compose, Dockerfiles, runbooks, or the existence of a
source-level mechanism.
