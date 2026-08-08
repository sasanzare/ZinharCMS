---
type: Data Model
title: Entities and Relationships
description: Current conceptual relationships among identity, tenant, CMS, billing, Marketplace, security, and storage entities.
status: draft
sources:
  - id: source-migrations
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/migrations
    title: Migration-defined entities and foreign keys
  - id: source-routes
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes
    title: Current entity queries and service boundaries
  - id: source-rls
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/rls.rs
    title: Tenant connection context
  - id: source-rls-tests
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/tests/security_phase2_rls.rs
    title: Tenant isolation test evidence
  - id: source-file-migration
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/migrations/0030_security_phase_seven_file_storage.sql
    title: Media and cleanup relationships
---

# Conceptual ownership graph

The migrations define the entity relationships; route queries and services
show how those entities are used. `organization_id` is the repeated tenant
boundary for CMS, SaaS, Marketplace, audit, and cleanup records. RLS and
explicit organization predicates are enforcement mechanisms, not a claim that
all deployed database roles or policies have been independently inspected.

```mermaid
flowchart LR
  users[Users] --> roles[Roles]
  users --> memberships[Organization memberships]
  organizations[Organizations] --> memberships
  organizations --> invitations[Invitations]
  organizations --> content_types[Content types]
  content_types --> entries[Content entries]
  organizations --> pages[Pages]
  pages --> versions[Page versions]
  organizations --> media[Media]
  media --> variants[Media variants]
  organizations --> billing[Subscriptions and usage]
  organizations --> audit[Audit and operations records]
  creators[Marketplace creators] --> listings[Marketplace listings]
  listings --> marketplace_versions[Marketplace versions]
  marketplace_versions --> installations[Installations]
  organizations --> installations
  organizations --> purchases[Purchases and entitlements]
  purchases --> ledger[Revenue ledger]
  marketplace_versions --> reviews[Reviews and abuse reports]
  users --> auth[Sessions, MFA, and security events]
  organizations --> cleanup[File cleanup jobs]
  media --> cleanup
```

## Relationship families

- Identity joins `users` to global `roles` through `user_roles`; session
  families and security tokens are user-owned. MFA and recovery records are
  also keyed to users.
- Tenant membership joins users to organizations. Content types and entries,
  pages and versions, custom component records, media and variants, webhooks,
  comments, billing, SaaS operations, and cleanup jobs carry organization
  ownership in the migration-defined model.
- Marketplace creators own listings and versions. Versions connect to
  submissions, installations, reviews/reports, artifact state, and runtime
  permission decisions. Purchases connect organizations to listings/versions,
  entitlements, ledger entries, and payout records.
- Foreign-key actions such as cascade, set-null, restrict, and uniqueness are
  implementation constraints. They are not a complete retention or legal
  deletion policy.

## Data-policy boundary

The [schema and migrations](/database/schema-and-migrations.md) Concept owns
ordering and constraint detail. [Tenant isolation](/security/tenant-isolation.md)
and [tenant data policy](/database/tenant-data-policy.md) own access
enforcement. The [media and file storage](/domain/media-and-file-storage.md)
Concept owns storage-specific lifecycle relationships. Production retention,
residency, legal hold, backup, and restore policy is not derived from this
entity graph.

## Ownership and domain relationships

### database-ownership-and-domain

```mermaid
flowchart TB
  tenant[Organization boundary] --> cms[CMS content, pages, media, webhooks]
  tenant --> saas[Billing, usage, domains, audit]
  tenant --> market[Installations, purchases, entitlements]
  global[Global identity and Marketplace catalog] --> users[Users, roles, creators, listings]
  cms --> delivery[Public delivery and preview]
  market --> runtime[Runtime permissions and kill switches]
  cms --> cleanup[File cleanup jobs]
```
