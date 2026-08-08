# Phase 7 Regeneration Ledger

**Date:** 2026-08-08
**Source snapshot:** `b68a4b8326b45fd4094e1f5c763af7de16933d63`
**Scope:** the eleven targets classified `DEFERRED_REGENERATE` by Phase 6
**Construction rule:** current repository evidence is authoritative; legacy
material is used only to preserve topic coverage and migration traceability.

All eleven targets were reassessed as `PHASE7_REGENERATE`. Each core
responsibility had sufficient current source, schema, test, configuration, CI,
or maintained-document evidence. Owner and production questions were retained
as exclusions or secondary dependencies and were not promoted to current facts.

## Target reconciliation

| Target ID | Domain | Legacy coverage inputs | Current evidence | Regeneration result | Excluded knowledge | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| TARGET-003 | Project | `okf/project/repository-map.md`; MERGE-GROUP-001 navigation/repository themes; Phase 1 evidence hierarchy | `README.md`; `AGENTS.md`; source tree; migrations; tests; CI; Compose; staging policies | REGENERATED | Canonical owner map, retirement authority, and production repository topology | Built `project/repository-and-evidence-map.md`; current source precedence is explicit. |
| TARGET-005 | Project / provenance | `okf/references/source-register.md` (MIGRATE); MERGE-GROUP-013; Phase 1 manifest and claim ledger | `LEGACY_METADATA_TRANSLATION.md`; Phase 1 ledgers; `AGENTS.md`; Phase 7 source URLs | REGENERATED | Named maintainer/owner roster, trust signals, and deployed-environment verification | Built `project/source-lineage.md`; no legacy `index.yaml` registry was copied. |
| TARGET-009 | Architecture | MERGE-GROUP-002 architecture/boundary/component/decision themes; preserved architecture diagrams; NOC-13/NOC-06 topics | `backend/src/main.rs`; `backend/src/routes/mod.rs`; RLS service/migrations; Marketplace runtime; release notes | REGENERATED | Formal owner approvals, production ingress, promotion, backup, and support decisions | Built six current source-derived records plus explicit non-decisions. |
| TARGET-013 | Backend / development | `okf/development/build-and-quality.md`; `database-development.md`; `testing-workflow.md`; backend MERGE-GROUP-003 themes | `backend/Cargo.toml`; backend CI; `backend/src/db/mod.rs`; migrations; five backend integration/security test files; README scripts | REGENERATED | Support matrix, contribution ownership, live CI result, applied production schema, browser E2E | Built `backend/backend-validation.md`; configured checks are labeled as configured. |
| TARGET-017 | Frontend / development | `okf/frontend/configuration-and-build.md`; MERGE-GROUP-008 frontend quality/testing themes; frontend test/build inputs | `frontend/package.json`; lockfile; frontend CI; Vitest config; 13 tracked test files; source tree | REGENERATED | Supported browser matrix, accessibility policy, visual regression, support owner, live CI result | Built `frontend/frontend-quality-and-testing.md`; JSDOM and no browser E2E are explicit. |
| TARGET-019 | API | `okf/api/api-testing.md`; `endpoint-catalog.md`; `openapi-consistency.md`; DG-REGEN-01 API request lifecycle | `backend/src/routes/mod.rs`; all route modules; `utoipa` handler list; `/openapi.json`; frontend API client | REGENERATED | Versioning, compatibility windows, deprecation, external support contract | Built the grouped route inventory and one request-lifecycle Mermaid block. |
| TARGET-023 | Database | `okf/database/database-testing.md`; `schema-catalog.md`; database-development themes; preserved migration-lifecycle diagram | 30 SQLx migrations; `backend/src/db/mod.rs`; startup; migration tests; migration `0009`; migration `0030` | REGENERATED | Unknown deployed migration version, drift, privileges, backup, restore, RPO/RTO | Built migration-defined schema summary and one migration-lifecycle block. |
| TARGET-024 | Database | `okf/database/entity-catalog.md`; database-testing/entity themes; entity-relationship diagram; DG-MERGE-04 ownership/domain diagrams | migrations and foreign keys; route/service queries; RLS service/tests; file migration | REGENERATED | Legal retention, residency, deletion authority, production ownership, complete live role map | Built conceptual graph plus ownership/domain graph; SQL remains the constraint authority. |
| TARGET-035 | Domain / media | `okf/domain/workflows/media-upload-and-processing.md` (MIGRATE); `okf/api/uploads-downloads-and-streaming.md` (MIGRATE); media/entity merge themes; existing storage security Concept | `backend/src/routes/media.rs`; file security/processing/cleanup services; migration `0030`; file and migration tests | REGENERATED | Production object storage/CDN, durable scanner operations, retention/legal hold/residency | Built upload classes, security, delivery, lifecycle, and cleanup boundary; linked existing security Concept. |
| TARGET-041 | Operations | `okf/operations/runtime-topology.md`; local/environment/configuration/external-dependency themes; `docker-compose`/runtime diagram; DG-MERGE-08 | local and production-like Compose; Dockerfiles; backend config; health/readiness; README | REGENERATED | Provider, ingress/TLS, promotion, shared storage/CDN, backup, monitoring, on-call, domain routing | Built local/reference topology and one bounded Mermaid graph. |
| TARGET-042 | Operations / delivery | `okf/delivery/ci-architecture.md`; `artifact-production.md`; `container-builds.md`; `release-process.md`; deployment/promotion/rollback themes; CI pipeline and DG-REGEN-03 diagrams | backend/frontend workflows; root/frontend manifests; version script; release notes; Phase 15 documentation | REGENERATED | Automatic deployment, environment approval, backup/restore automation, metrics/alert integration, release owner | Built CI/source-release gates and two Mermaid blocks; source publication remains separate from deployment. |

## Legacy outcome vocabulary applied

The primary legacy rows and mapped topics were classified with the following
outcomes in the evidence and coverage artifacts: current topics were
`RECONSTRUCTED_FROM_CURRENT_EVIDENCE`; repeated navigation or already-owned
security/domain material was `DUPLICATE_OF_EXISTING_CONCEPT`; stale phase,
count, or negative claims were `STALE_NOT_REGENERATED`; unsupported production
claims were `UNVERIFIED_NOT_REGENERATED` or `NO_CURRENT_IMPLEMENTATION`; and
owner-dependent policy was `OWNER_DECISION_BLOCKED`. No material input was
silently dropped. Historical target concepts remain outside this phase.

## Phase 7 boundary

This ledger does not authorize changes to `/okf/`, `/okf-bootstrap/`,
`okf/index.yaml`, application code, migrations, CI/runtime behavior, or
dependencies. The staging bundle remains non-canonical until a later explicit
cutover phase.
