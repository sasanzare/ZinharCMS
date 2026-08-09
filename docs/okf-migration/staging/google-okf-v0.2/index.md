---
okf_version: "0.2"
---

# ZinharCMS Google OKF v0.2 staging bundle

This isolated, non-canonical bundle contains the regenerated Concepts that can
be constructed directly from current repository evidence through Phase 7. It
is not the active `/okf/` bundle and does not authorize cutover or legacy
changes.

## Domains

* [Project](project/index.md) - product scope and repository boundary.
* [Architecture](architecture/index.md) - runtime composition and request boundaries.
* [Backend](backend/index.md) - backend runtime and module boundaries.
* [Frontend](frontend/index.md) - the administrative React application and state flow.
* [API](api/index.md) - observed API and authentication contract boundaries.
* [Database](database/index.md) - deferred schema and database-policy targets.
* [Security](security/index.md) - authentication, authorization, tenancy, and preview controls.
* [Domain](domain/index.md) - editorial, page-builder, Marketplace, and plugin capabilities.
* [Operations](operations/index.md) - deferred operational targets.
* [Development](development/index.md) - development and testing evidence.
* [Decisions](decisions/index.md) - Phase 2 migration and architecture decisions.
* [History](history/index.md) - historical snapshots deferred from the current bundle.

## Staging boundary

The current staging slice contains 47 constructed Concepts: 42 current-state
Concepts and five explicitly historical `Historical Record` Concepts. Seven
catalog targets remain outside construction because they require owner or
environment decisions; they are represented by the Phase 8 decision package,
not by placeholder Concept links. The legacy `okf/` and `okf-bootstrap/` trees
remain untouched.
