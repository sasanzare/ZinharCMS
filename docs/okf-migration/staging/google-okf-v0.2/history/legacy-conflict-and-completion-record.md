---
type: Historical Record
title: Legacy Conflict and Completion Record
description: Historical record of legacy completion claims, cross-phase conflicts, and their supersession rules.
status: stable
sources:
  - id: cross-phase-conflicts
    resource: https://github.com/sasanzare/ZinharCMS/blob/cff48071bb602b07a13d70e5431d718cbc5459f9/okf/maintenance/cross-phase-conflicts.md
    title: Legacy cross-phase conflict register
  - id: legacy-completion
    resource: https://github.com/sasanzare/ZinharCMS/blob/cff48071bb602b07a13d70e5431d718cbc5459f9/okf/maintenance/final-completion-report.md
    title: Legacy final completion report
  - id: verified-claims
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/CLAIM_VERIFICATION_LEDGER.md
    title: Current claim verification ledger
  - id: phase-seven-reconciliation
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/PHASE_07_COVERAGE_RECONCILIATION.md
    title: Phase 7 coverage reconciliation
---

# Historical scope

This Concept preserves the legacy maintenance record at its final-completion
snapshot, whose documents reported 339 Markdown files, 50 Mermaid diagrams,
and completion of legacy phases 1 through 10 as of 2026-07-19. The same record
contained a cross-phase conflict register. It is a history of what the legacy
knowledge system claimed and how it handled disagreement, not a current
completion certificate.

## Durable conflict knowledge

The conflict register established a durable rule: current code, configuration,
migrations, and tests outrank older prose and diagrams. Its 16 rows covered
feature chronology (the page builder, localization, Marketplace finance,
purchases, and lifecycle), API and navigation staleness (OpenAPI/manual route
differences and the billing webhook path), verification limitations (including
RLS coverage), and operational gaps (backup-dependent rollback, migration
orchestration, monitoring, and deployment health gating).

These conflicts explain why later migration work corrects or narrows old
claims instead of copying them. The Phase 1 claim ledger classifies stale,
contradicted, unverified, and non-factual material separately; Phase 7
reconstructed current Concepts from current evidence and excluded unsupported
legacy snapshots.

## Historical/current boundary

The legacy completion record's `last_verified_commit`
`131c4f30583affc7a07dbcabaaa45b42c490dc27` is a historical source marker, not
a current verification event. It must not be read as proof of current
features, production deployment, observability, backup, ownership, or
Marketplace policy.

Current replacements include `/architecture/architecture-decision-records.md`,
`/api/route-surface.md`, `/domain/page-builder-and-preview.md`,
`/domain/marketplace.md`, `/database/schema-and-migrations.md`,
`/operations/ci-and-release-gates.md`, and the explicit owner boundary in the
Phase 8 migration artifacts. The old conflict register remains useful for
lineage and review, but it is not current navigation authority.
