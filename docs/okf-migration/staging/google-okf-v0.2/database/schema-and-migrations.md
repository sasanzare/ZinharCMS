---
type: Data Model
title: Schema and Migrations
description: Migration-defined PostgreSQL schema, SQLx startup application, ordering, and applied-state limits.
status: draft
sources:
  - id: source-migrations
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/migrations
    title: Ordered SQLx migration directory
  - id: source-db-bootstrap
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/db/mod.rs
    title: SQLx connection and migration runner
  - id: source-main
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/main.rs
    title: Backend startup migration call
  - id: source-migration-tests
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/tests/security_phase7_migration.rs
    title: Fresh and upgrade migration verification
---

# Migration contract

The repository contains 30 ordered SQLx migration files, from
`0001_initial_schema.sql` through
`0030_security_phase_seven_file_storage.sql`. `backend/src/db/mod.rs` uses
`sqlx::migrate!("./migrations")`, and backend startup runs that migration set
before serving the application. The migration directory is the authoritative
machine-readable schema contract for this repository; this Concept summarizes
its stable groupings rather than replacing the SQL.

## Schema groups

| Group | Migration-defined responsibility | Representative objects |
| --- | --- | --- |
| Core identity and CMS | Users, roles, refresh tokens, content types/entries, pages/versions, component registry, media/variants | `users`, `roles`, `content_entries`, `pages`, `media` |
| Delivery and collaboration | Webhooks, delivery settings/navigation, comments, built-in plugins, login attempts | `webhooks`, `public_settings`, `navigation_items`, `comments`, `cms_plugins` |
| Organizations and SaaS | Organizations, memberships/invitations, plans/subscriptions, usage, billing events, domains, rate limits, audit/email/alerts, beta records | `organizations`, `organization_members`, `organization_subscriptions`, `usage_counters`, `audit_logs` |
| Marketplace | Creators, listings, versions, submissions, installations, review/moderation, permissions/kill switches, adapters, purchases/entitlements/ledger, payouts, analytics/support notifications | `marketplace_listings`, `marketplace_versions`, `marketplace_installations`, `marketplace_purchases` |
| Security and lifecycle | Refresh families, security tokens/audit, MFA/recovery, media cleanup, file and artifact state extensions | `refresh_token_families`, `user_mfa`, `mfa_recovery_codes`, `file_cleanup_jobs` |

## Important constraints

- PostgreSQL enum types define content/page status and organization/member,
  invitation, and subscription status values.
- Organization-scoped tables receive `organization_id` relationships and are
  covered by the RLS functions/policies introduced in migration `0009` and
  extended by later migrations.
- Migration `0030` adds storage keys, checksums, visibility, verification,
  malware-scan, lifecycle, retention timestamps, and cleanup-job state for
  media; it also adds Marketplace artifact-state fields.
- Foreign keys and checks in the SQL define deletion cascades, format limits,
  status vocabularies, JSON object requirements, and checksum/lifecycle
  invariants. The exact constraint text remains in the migration files.

## Verification and applied-state boundary

The tracked migration tests exercise fresh application and a pre-0030 upgrade
path when disposable PostgreSQL URLs are supplied. They inspect schema columns,
constraints, RLS flags, and legacy media classification. These tests are
repository evidence; they do not prove which migration version is applied in
an arbitrary deployed environment, whether schema drift exists there, or
whether a production role has the expected privileges.

The [entity and relationship model](/database/entities-and-relationships.md)
owns conceptual joins. [Tenant data policy](/database/tenant-data-policy.md)
owns RLS behavior, and [backend validation](/backend/backend-validation.md)
owns test/migration entry points.

## Reconstructed migration lifecycle

### migration-lifecycle

```mermaid
flowchart LR
  files[Ordered SQLx migration files] --> embedded[sqlx::migrate! embedding]
  embedded --> startup[Backend startup]
  startup --> postgres[(PostgreSQL)]
  postgres --> checks[Migration and security tests]
  checks -. does not prove .-> deployed[Unknown deployed schema state]
```
