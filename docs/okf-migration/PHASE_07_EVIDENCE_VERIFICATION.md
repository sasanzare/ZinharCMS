# Phase 7 Evidence Verification Ledger

**Date:** 2026-08-08
**Source snapshot:** `b68a4b8326b45fd4094e1f5c763af7de16933d63`
**Scope:** material claims used by the eleven regenerated Concepts

The ledger records 52 material verification records. A `SUPPORTED` result
means the repository evidence supports the bounded claim. A
`SUPPORTED_WITH_BOUNDARY` result means the mechanism is present but its
production, ownership, or external-policy interpretation is intentionally
limited. `CONFIRMED_GAP` and `OWNER_BLOCKED` are explicit absence/decision
results, not failed implementation claims.

| ID | Target | Claim | Evidence layers | Classification | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| P7-VERIFY-001 | TARGET-003 | The repository contains separate backend, frontend, migrations, CI, container, script, documentation, and migration-artifact surfaces. | source tree; README; package manifests | IMPLEMENTATION_FACT | SUPPORTED | Used for repository navigation. |
| P7-VERIFY-002 | TARGET-003 | Current source outranks migrations, tests, executable configuration, CI, Docker, docs, README, ledgers, and legacy material when current claims conflict. | AGENTS.md; migration policies | DOCUMENTED_POLICY | SUPPORTED | This is the documented evidence precedence used by Phase 7. |
| P7-VERIFY-003 | TARGET-003 | The Google OKF staging tree is separate from canonical `/okf/`, `/okf-bootstrap/`, and `okf/index.yaml`. | staging tree; Git scope comparison; Phase 6 manifest | DOCUMENTED_POLICY | SUPPORTED | No cutover is implied. |
| P7-VERIFY-004 | TARGET-003 | Production topology, backup/recovery, observability ownership, retention, and durable maintainer mapping are not established by repository evidence. | Compose; scripts; docs; owner register | UNKNOWN | CONFIRMED_GAP | These are explicit open boundaries, not inferred negatives outside the repository. |
| P7-VERIFY-005 | TARGET-005 | Current Concepts use standard `sources` entries with concrete resources rather than legacy registry fields. | OKF metadata policy; existing staging Concepts | DOCUMENTED_POLICY | SUPPORTED | No `okf_document_id` or central registry was copied. |
| P7-VERIFY-006 | TARGET-005 | Phase 7-created repository source URLs are pinned to the b68 source snapshot. | 11 new Concept frontmatters; Git HEAD | DOCUMENTED_POLICY | SUPPORTED | The URL pin identifies the source snapshot, not a verification event. |
| P7-VERIFY-007 | TARGET-005 | Git history and source manifests do not establish a named canonical owner or deployed-environment verification event. | Phase 1 manifest/claims; AGENTS.md; HANDOFF.md | OWNER_BLOCKED | CONFIRMED_GAP | No owner or trust signal was invented. |
| P7-VERIFY-008 | TARGET-009 | ZinharCMS is represented by one Rust/Axum/Tokio backend with a separate React/Vite client rather than tracked independently deployed microservices. | backend/main.rs; backend/lib.rs; frontend/main.tsx; package manifests | IMPLEMENTATION_FACT | SUPPORTED | Describes repository composition only. |
| P7-VERIFY-009 | TARGET-009 | The root router separates system, public, authenticated, tenant-protected, and preview request boundaries. | backend/src/routes/mod.rs; middleware modules | SECURITY_BOUNDARY | SUPPORTED | Preview handler checks remain in the handler boundary. |
| P7-VERIFY-010 | TARGET-009 | SQLx migrations, tenant RLS service/context, and organization predicates form the repository persistence boundary. | migrations/0009; db/mod.rs; services/rls.rs; RLS tests | DATABASE_FACT | SUPPORTED_WITH_BOUNDARY | Does not prove every deployed role or applied schema. |
| P7-VERIFY-011 | TARGET-009 | Marketplace package code is host-controlled and the tracked runtime boundary does not execute uploaded package code. | Marketplace runtime services; safety Concept; release docs | SECURITY_BOUNDARY | SUPPORTED_WITH_BOUNDARY | External package policy/owner decisions remain separate. |
| P7-VERIFY-012 | TARGET-009 | File storage is coordinated by application routes/services and database lifecycle state; CI/source publication is separate from production deployment. | media/file services; migration 0030; workflows; release notes | ARCHITECTURE_FACT | SUPPORTED_WITH_BOUNDARY | Shared production durability and deployment are not established. |
| P7-VERIFY-013 | TARGET-013 | The backend package targets Rust 2024 and Rust 1.96. | backend/Cargo.toml; backend CI | IMPLEMENTATION_FACT | SUPPORTED | Toolchain declaration, not a local toolchain run. |
| P7-VERIFY-014 | TARGET-013 | Backend CI configures PostgreSQL 16 and Redis 7 and runs version, format, Clippy, and all-feature test gates. | .github/workflows/backend-ci.yml | CI_ENFORCED | SUPPORTED | Workflow presence is not a recorded successful run. |
| P7-VERIFY-015 | TARGET-013 | Five tracked backend integration/migration/security test files cover RLS, migrations, file security, and file migration behavior. | backend/tests; Phase 6 ledger | IMPLEMENTATION_FACT | SUPPORTED | Environment-dependent database tests may skip when no disposable URL exists. |
| P7-VERIFY-016 | TARGET-013 | SQLx embeds `./migrations` and backend startup runs the embedded set before serving. | backend/src/db/mod.rs; backend/src/main.rs | DATABASE_FACT | SUPPORTED | Applied production state remains unknown. |
| P7-VERIFY-017 | TARGET-013 | No general OKF validator/documentation CI gate or tracked browser E2E suite is present. | scripts inventory; workflows; frontend/backend test trees | UNKNOWN | CONFIRMED_GAP | This is a repository inventory result, not a claim about external tooling. |
| P7-VERIFY-018 | TARGET-017 | The frontend package targets Node 24 and npm 11 and exposes lint, typecheck, Vitest, build, audit, and security-sink scripts. | frontend/package.json; lockfile | MACHINE_CONTRACT | SUPPORTED | The security-sink script is a local package entry point. |
| P7-VERIFY-019 | TARGET-017 | Frontend CI runs npm install/audit, lint, typecheck, test, build, and version consistency. | .github/workflows/frontend-ci.yml; root version script | CI_ENFORCED | SUPPORTED | `security:sinks` is not a separate CI step. |
| P7-VERIFY-020 | TARGET-017 | The tracked frontend suite contains 13 Vitest/JSDOM test files. | frontend/vitest.config.ts; frontend/src test inventory | IMPLEMENTATION_FACT | SUPPORTED | Test inventory does not equal browser compatibility coverage. |
| P7-VERIFY-021 | TARGET-017 | Frontend tests cover authentication/session, pages, Marketplace, media, settings, rich content, Trusted Types, headers, API, and preview socket behavior. | named frontend test files | IMPLEMENTATION_FACT | SUPPORTED | Scope is the tracked test surface. |
| P7-VERIFY-022 | TARGET-017 | No tracked Playwright/Cypress/browser E2E suite, supported browser matrix, accessibility policy, or visual pass is evidenced. | frontend source/test inventory; CI workflow; docs | UNKNOWN | CONFIRMED_GAP | These policies were not invented. |
| P7-VERIFY-023 | TARGET-019 | `backend/src/routes/mod.rs` is the source authority for current route reachability and composes middleware layers. | backend/src/routes/mod.rs; route modules | API_CONTRACT | SUPPORTED | The generated document is not the source registration itself. |
| P7-VERIFY-024 | TARGET-019 | System, auth-public, delivery, preview, public-media, billing-webhook, and account route families are registered. | route modules; root router | API_CONTRACT | SUPPORTED | The Concept groups the observed methods and paths. |
| P7-VERIFY-025 | TARGET-019 | Auth-protected and tenant-protected routes are separated by authentication and tenant middleware. | root router; auth/tenant middleware | SECURITY_BOUNDARY | SUPPORTED | Handler-specific authorization remains a source-level concern. |
| P7-VERIFY-026 | TARGET-019 | Organization, content, pages, comments, webhooks, billing, beta, media, plugin, Marketplace, analytics, finance, and runtime families are represented in route modules. | backend/src/routes/ tree | API_CONTRACT | SUPPORTED | Family inventory is derived from registrations, not legacy counts. |
| P7-VERIFY-027 | TARGET-019 | `/openapi.json` is generated from an explicit `utoipa::OpenApi` handler/schema list and does not by itself establish completeness or compatibility policy. | backend/src/routes/mod.rs; utoipa annotations | API_CONTRACT | SUPPORTED_WITH_BOUNDARY | Versioning/deprecation/support windows remain open. |
| P7-VERIFY-028 | TARGET-023 | The migration directory contains 30 ordered SQLx files from 0001 through 0030. | backend/migrations | DATABASE_FACT | SUPPORTED | Count is from the current repository snapshot. |
| P7-VERIFY-029 | TARGET-023 | The migrations define identity/CMS, delivery/collaboration, organizations/SaaS, Marketplace, and security/lifecycle groups. | migration SQL; schema summary | DATABASE_FACT | SUPPORTED | Representative tables are not a replacement for SQL. |
| P7-VERIFY-030 | TARGET-023 | Migration 0009 introduces forced RLS/helper policy patterns that later migrations extend. | migration 0009; later migration files; RLS tests | SECURITY_BOUNDARY | SUPPORTED_WITH_BOUNDARY | Applied deployed state and all live roles are not known. |
| P7-VERIFY-031 | TARGET-023 | Migration 0030 adds media/file lifecycle, verification, checksum, cleanup, and Marketplace artifact state fields. | migration 0030; phase7 migration tests | DATABASE_FACT | SUPPORTED | Exact constraint text remains in SQL. |
| P7-VERIFY-032 | TARGET-023 | Fresh/upgrade migration tests exercise disposable database scenarios but cannot prove arbitrary deployed schema state. | backend/tests/security_phase7_migration.rs; migration files | DATABASE_FACT | SUPPORTED_WITH_BOUNDARY | Tests may skip without external test database configuration. |
| P7-VERIFY-033 | TARGET-024 | Organization ownership recurs across CMS, SaaS, Marketplace installation/purchase, audit, and cleanup relationships. | migration SQL; route/service queries; RLS service | DATABASE_FACT | SUPPORTED | Conceptual ownership is separated from legal retention. |
| P7-VERIFY-034 | TARGET-024 | Users, roles, memberships, creators, listings, versions, installations, purchases, entitlements, ledger, and security records form distinct relationship families. | migrations; route/service source | DATABASE_FACT | SUPPORTED | Global catalog and tenant-scoped records are not conflated. |
| P7-VERIFY-035 | TARGET-024 | Foreign-key actions, uniqueness, checks, and status vocabularies are implementation constraints, not a complete retention/deletion policy. | migration SQL; data-policy docs | DATABASE_FACT | SUPPORTED_WITH_BOUNDARY | Legal and operational policy remains open. |
| P7-VERIFY-036 | TARGET-024 | RLS and explicit organization predicates are access mechanisms for the repository model, not proof of every deployed role/policy. | services/rls.rs; migration 0009; RLS tests | SECURITY_BOUNDARY | SUPPORTED_WITH_BOUNDARY | No live role inventory was available. |
| P7-VERIFY-037 | TARGET-024 | The relationship and ownership graphs are conceptual summaries linked to the migration-defined schema. | Phase 7 Mermaid blocks; migrations | DATABASE_FACT | SUPPORTED_WITH_BOUNDARY | SQL remains authoritative for exact relationships. |
| P7-VERIFY-038 | TARGET-035 | Upload classes distinguish public raster images, private PDF/text documents, and Marketplace package handling. | routes/media.rs; file security; Marketplace services | SECURITY_BOUNDARY | SUPPORTED | Marketplace packages are not treated as normal public media. |
| P7-VERIFY-039 | TARGET-035 | Uploads are bounded, content-detected, path-hardened, checksum-recorded, and staged through quarantine/lifecycle state. | file_security.rs; media.rs; migration 0030; file tests | SECURITY_BOUNDARY | SUPPORTED | Current default scanner limitations remain explicit. |
| P7-VERIFY-040 | TARGET-035 | Public raster images are decoded/re-encoded and receive bounded WebP variants. | media_processing.rs; media routes; file tests | IMPLEMENTATION_FACT | SUPPORTED | Variant sizes are implementation details in the Concept. |
| P7-VERIFY-041 | TARGET-035 | Restricted downloads require tenant/authenticated state and use private response controls; public delivery requires active, verified, public media. | media.rs; tenant middleware; migration 0030 | SECURITY_BOUNDARY | SUPPORTED | Header behavior is source-backed, not a production CDN claim. |
| P7-VERIFY-042 | TARGET-035 | Publish failure, deletion, stale publishing reconciliation, and bounded cleanup retry are represented by services/jobs. | file_cleanup.rs; migration 0030; file tests | OPERATIONAL_MECHANISM | SUPPORTED_WITH_BOUNDARY | No scheduled worker or production cleanup owner is evidenced. |
| P7-VERIFY-043 | TARGET-035 | The default repository malware scanner is a no-op/unavailable outcome and does not prove external scanning or clean verdicts. | file security service; file tests | UNKNOWN | SUPPORTED_WITH_BOUNDARY | Scanner operations remain an open deployment/policy detail. |
| P7-VERIFY-044 | TARGET-041 | Local Compose provides PostgreSQL 16, Redis 7, and pgAdmin with loopback ports, named volumes, and health checks. | docker-compose.yml; README | OPERATIONAL_MECHANISM | SUPPORTED | This is local infrastructure. |
| P7-VERIFY-045 | TARGET-041 | Production-like Compose defines PostgreSQL, Redis, backend, and frontend services with environment-bound configuration and upload volume. | docker-compose.prod.yml; Dockerfiles | OPERATIONAL_MECHANISM | SUPPORTED_WITH_BOUNDARY | “Production-like” is not a deployed-environment claim. |
| P7-VERIFY-046 | TARGET-041 | `/health` is a liveness endpoint and `/ready` checks PostgreSQL and Redis, returning ready only when both checks pass. | backend/src/routes/mod.rs; README | OPERATIONAL_MECHANISM | SUPPORTED | No live endpoint run was claimed. |
| P7-VERIFY-047 | TARGET-041 | Backend configuration parses bounded environment settings but does not identify a provider or external secrets manager. | backend/src/config.rs; Compose | MACHINE_CONTRACT | SUPPORTED_WITH_BOUNDARY | Provider, ingress, TLS, and secret ownership remain unknown. |
| P7-VERIFY-048 | TARGET-041 | The repository does not establish provider, promotion, backup, restore, monitoring collector, SLO, on-call, CDN, or domain-routing facts. | Compose; Dockerfiles; scripts; runbooks; owner register | UNKNOWN | CONFIRMED_GAP | Local/reference definitions are not promoted to production facts. |
| P7-VERIFY-049 | TARGET-042 | Backend CI configures Rust version, version consistency, format, Clippy, service dependencies, and tests. | backend-ci.yml; version script | CI_ENFORCED | SUPPORTED | Configured gate, not successful-run evidence. |
| P7-VERIFY-050 | TARGET-042 | Frontend CI configures Node/npm install, audit, version consistency, lint, typecheck, test, and build. | frontend-ci.yml; frontend/package.json | CI_ENFORCED | SUPPORTED | The local security-sink script is not a CI gate. |
| P7-VERIFY-051 | TARGET-042 | Version consistency checks eight current version sources and release documentation separates source publication from future GA. | scripts/check-version-consistency.mjs; release notes; Phase 15 docs | DOCUMENTED_POLICY | SUPPORTED_WITH_BOUNDARY | Release conditions are documented, not reported as passed here. |
| P7-VERIFY-052 | TARGET-042 | No automatic deployment/promotion, environment approval, backup/restore automation, or application metrics/alerting integration is tracked. | workflows; scripts; Compose; runbooks | UNKNOWN | CONFIRMED_GAP | These are explicit repository limits and owner/deployment gaps. |

## Record totals

| Classification | Count |
| --- | ---: |
| API_CONTRACT | 4 |
| ARCHITECTURE_FACT | 1 |
| CI_ENFORCED | 4 |
| DATABASE_FACT | 10 |
| DOCUMENTED_POLICY | 5 |
| IMPLEMENTATION_FACT | 7 |
| MACHINE_CONTRACT | 2 |
| OPERATIONAL_MECHANISM | 4 |
| OWNER_BLOCKED | 1 |
| SECURITY_BOUNDARY | 8 |
| UNKNOWN | 6 |
| **Total records** | **52** |

Several records carry a `SUPPORTED_WITH_BOUNDARY` result while remaining in
their primary evidence family. No record asserts a live deployment, production
owner, or successful CI/test run that was not observed in this phase.
