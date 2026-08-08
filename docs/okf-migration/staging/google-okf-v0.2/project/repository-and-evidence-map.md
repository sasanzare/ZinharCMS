---
type: Reference
title: Repository and Evidence Map
description: Current repository navigation and source-of-truth routing for ZinharCMS implementation and maintained knowledge.
status: draft
sources:
  - id: source-readme
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/README.md
    title: Current repository README
  - id: source-agents
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/AGENTS.md
    title: Repository handoff protocol
  - id: source-okf-baseline
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/okf-migration/GOOGLE_OKF_V02_BASELINE.md
    title: Google OKF v0.2 migration baseline
  - id: source-preservation
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/okf-migration/PHASE_01_KNOWLEDGE_PRESERVATION.md
    title: Phase 1 evidence and preservation authority
---

# Repository boundary

ZinharCMS is maintained as one repository containing the Rust/Axum backend,
React/Vite administration frontend, PostgreSQL migrations, CI workflows,
container definitions, scripts, product documentation, and migration records.
The isolated Google OKF staging bundle is a documentation artifact inside
`docs/okf-migration/staging/google-okf-v0.2/`; it is not the canonical `/okf/`
tree.

## Navigation map

| Knowledge question | Primary evidence surface | Boundary |
| --- | --- | --- |
| Runtime composition and request flow | `backend/src/main.rs`, `backend/src/lib.rs`, `backend/src/state.rs`, `backend/src/routes/`, `backend/src/middleware/`, `backend/src/services/` | Source code defines observed runtime boundaries. |
| API reachability and generated view | `backend/src/routes/mod.rs`, route modules, `utoipa` annotations, `/openapi.json` handler | Route registration is authoritative for reachability; the generated OpenAPI view does not replace source review. |
| PostgreSQL schema and migration order | `backend/migrations/`, `backend/src/db/mod.rs`, `backend/src/main.rs`, migration/security tests | Repository migrations describe intended/applied-by-startup mechanics, not the state of an unknown deployed database. |
| Frontend behavior and quality | `frontend/src/`, `frontend/package.json`, `frontend/vitest.config.ts`, frontend CI | Source and configured checks define current client behavior; no browser E2E suite is implied. |
| Local and reference operations | `docker-compose.yml`, `docker-compose.prod.yml`, Dockerfiles, `backend/src/config.rs`, README/runbooks | Compose and images are repository definitions; they do not prove production provider, ingress, storage, or recovery. |
| Release and delivery checks | `.github/workflows/`, `package.json`, `scripts/check-version-consistency.mjs`, release/Phase 15 docs | CI and release documentation define configured gates, not a completed deployment. |
| Maintained knowledge and migration state | `AGENTS.md`, `HANDOFF.md`, `docs/okf-migration/`, staging indexes and log | Migration artifacts explain provenance and scope; they do not outrank current implementation evidence. |

## Evidence precedence

For current project facts, use this order when sources disagree:

1. current source code;
2. current database migrations and schema evidence;
3. current tests;
4. executable configuration and scripts;
5. CI workflows;
6. Docker and deployment definitions;
7. machine-readable contracts;
8. current runbooks and project documentation;
9. README and other orientation documents;
10. verified migration ledgers;
11. legacy OKF and bootstrap material.

The last category remains useful for coverage and historical traceability. A
legacy statement is not current truth unless the higher-ranked evidence still
supports it.

## Staging and legacy boundaries

The current concept relationships are owned by the staging concepts for
[system architecture](/architecture/system-architecture.md), [API route
surface](/api/route-surface.md), [database schema and migrations](/database/schema-and-migrations.md),
and [local/reference topology](/operations/local-and-reference-topology.md).
The [source lineage](/project/source-lineage.md) concept explains how their
external evidence is recorded.

`/okf/`, `/okf-bootstrap/`, and `okf/index.yaml` remain legacy or historical
material and are outside this bundle's authority. No repository reference is
redirected to staging by this Concept.

## Open boundaries

The repository does not establish production topology, backup/recovery,
observability ownership, legal retention, custom-domain routing policy, or a
durable maintainer map. Those gaps remain explicit rather than being inferred
from local configuration or historical documents.
