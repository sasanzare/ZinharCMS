---
type: Operational Guide
title: CI and Release Gates
description: Current GitHub Actions checks, local release scripts, source-publication gates, and deployment limits.
status: draft
sources:
  - id: source-backend-ci
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/.github/workflows/backend-ci.yml
    title: Backend CI workflow
  - id: source-frontend-ci
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/.github/workflows/frontend-ci.yml
    title: Frontend CI workflow
  - id: source-package
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/package.json
    title: Root development and release scripts
  - id: source-version-check
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/scripts/check-version-consistency.mjs
    title: Release-version consistency check
  - id: source-release
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/V3_MARKETPLACE_RELEASE_NOTES.md
    title: Source-release gate and production boundary
  - id: source-phase15
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/V3_PHASE_FIFTEEN.md
    title: Marketplace launch-readiness gates
---

# Configured CI

The backend workflow runs on backend/package/configuration path changes,
provisions PostgreSQL 16 and Redis 7, checks version consistency, installs Rust
1.96 with `rustfmt` and `clippy`, and runs format, Clippy with warnings denied,
and all-feature tests. The frontend workflow runs on frontend and selected
contract/configuration changes, installs Node 24 dependencies, checks the
version, runs a high-severity npm audit, lint, typecheck, Vitest, and a Vite
production build.

```mermaid
flowchart LR
  change[Source change] --> backend_job[Backend CI]
  change --> frontend_job[Frontend CI]
  backend_job --> backend_checks[Version, fmt, clippy, tests]
  frontend_job --> frontend_checks[Version, audit, lint, typecheck, test, build]
  backend_checks --> source_gate[Source-publication gate]
  frontend_checks --> source_gate
  source_gate --> archive[GitHub source archive]
  source_gate -. does not deploy .-> production[Future target environment]
```

## Local and release checks

The root scripts expose backend tests, frontend tests/build, version
consistency, frontend audit, Marketplace tooling, and local infrastructure.
The release notes define a source publication gate that includes consistent
`3.0.0` version metadata, applicable CI checks, GPLv3 metadata, reviewed
release-facing documentation, a clean pushed release state, tag availability,
and explicit owner approval. These are documented release conditions; they are
not evidence that this branch or a target environment has passed them.

The Phase 15 documentation adds Marketplace readiness checks for approved
catalog/install/update/rollback/review/report/analytics paths and a local
report-only script. A live staging/production candidate requires environment
credentials and organization context; that conditional procedure is not a
production fact.

## Artifact and deployment boundary

The repository contains production-like backend and frontend Dockerfiles and a
reference Compose definition. It does not contain a production provider,
automatic promotion/deployment workflow, environment approval system, backup or
restore automation, or an application metrics/alerting integration. Release
publication and production General Availability remain separate decisions.

The [backend validation](/backend/backend-validation.md) and [frontend quality
and testing](/frontend/frontend-quality-and-testing.md) Concepts own detailed
checks. [Local/reference topology](/operations/local-and-reference-topology.md)
owns the container and service definitions.

## Reconstructed release flow

### release-flow

```mermaid
flowchart LR
  source[Source change] --> checks[Configured CI and version checks]
  checks --> review[Release documentation and approval conditions]
  review --> archive[Source publication or tagged archive]
  review -. separate decision .-> ga[Future production General Availability]
  archive -. no automatic deployment .-> ga
```
