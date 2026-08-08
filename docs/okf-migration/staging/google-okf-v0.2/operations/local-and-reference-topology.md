---
type: Operational Guide
title: Local and Reference Topology
description: Repository-defined local Compose and production-like container topology with explicit non-production limits.
status: draft
sources:
  - id: source-local-compose
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docker-compose.yml
    title: Local infrastructure Compose
  - id: source-reference-compose
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docker-compose.prod.yml
    title: Production-like Compose definition
  - id: source-backend-image
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/Dockerfile.prod
    title: Backend production-like image
  - id: source-frontend-image
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/frontend/Dockerfile.prod
    title: Frontend production-like image
  - id: source-config
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/config.rs
    title: Backend environment configuration
  - id: source-health
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes/mod.rs
    title: Health and readiness endpoints
  - id: source-readme
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/README.md
    title: Local environment and deployment boundary
---

# Local topology

The repository-provided `docker-compose.yml` is local infrastructure for
PostgreSQL 16, Redis 7, and pgAdmin. PostgreSQL and Redis bind to loopback
ports, use named data volumes, and have health checks. The README starts the
infrastructure separately from the Rust backend and React frontend development
processes; the local file is not a production service graph.

## Production-like reference topology

`docker-compose.prod.yml` defines a reference composition containing
PostgreSQL, Redis, a Rust backend image, and an Nginx-served frontend image. The
backend reads database, Redis, key-ring, CORS, preview, upload, and cleanup
settings from environment variables. Its definition uses a read-only root
filesystem, dropped capabilities, `no-new-privileges`, a restricted `/tmp`,
and a dedicated upload volume. The frontend build receives an API origin and
the Nginx entrypoint receives CSP origins.

```mermaid
flowchart LR
  developer[Developer process] --> local_compose[Local Compose]
  local_compose --> local_postgres[PostgreSQL 16]
  local_compose --> local_redis[Redis 7]
  browser[Browser] --> frontend[Frontend image or dev server]
  frontend --> backend[Backend image or dev server]
  backend --> postgres[PostgreSQL]
  backend --> redis[Redis]
  backend --> files[UPLOAD_DIR filesystem or volume]
  reference[Production-like definitions] -. reference only .-> target[Target environment not established]
```

## Health and configuration

The backend exposes `GET /health` for liveness and `GET /ready` for dependency
readiness. Readiness checks PostgreSQL and Redis and returns `ready` only when
both checks pass; otherwise the handler reports a degraded/service-unavailable
condition. The configuration parser validates required and bounded environment
values but does not identify an external secrets manager or platform.

## What this does not prove

The Compose files, Dockerfiles, local volumes, and runbooks do not establish a
production provider, ingress or TLS termination, promotion workflow, shared
filesystem/CDN, backup schedule, restore test, RPO/RTO, monitoring collector,
SLO, on-call owner, or domain-routing policy. Those facts remain outside the
repository evidence and are not represented as topology nodes here.

The [CI and release gates](/operations/ci-and-release-gates.md) Concept owns
delivery checks. [Media and file storage](/domain/media-and-file-storage.md)
owns the application storage lifecycle, and [system architecture](/architecture/system-architecture.md)
owns the broader runtime boundary.
