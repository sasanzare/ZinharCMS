---
type: Reference
title: Source Lineage
description: Current provenance practice for relating staging knowledge to immutable repository evidence.
status: draft
sources:
  - id: source-translation-policy
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/okf-migration/LEGACY_METADATA_TRANSLATION.md
    title: Legacy metadata translation policy
  - id: source-claims
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/okf-migration/CLAIM_VERIFICATION_LEDGER.md
    title: Phase 1 claim verification ledger
  - id: source-manifest
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/docs/okf-migration/PHASE_01_EVIDENCE_MANIFEST.json
    title: Phase 1 evidence manifest
  - id: source-maintenance
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/AGENTS.md
    title: Evidence-first maintenance protocol
---

# Current lineage model

Each staging Concept records the materials that support its current body in
the standard `sources` frontmatter family. Phase 7-created source URLs are
pinned to the current source snapshot `b68a4b8326b45fd4094e1f5c763af7de16933d63`
so that a later reader can distinguish this snapshot from a mutable branch.
Concept-to-Concept relationships are ordinary bundle links; a source list is
not a replacement for the bundle graph.

## Evidence classes

| Class | Examples | Current use |
| --- | --- | --- |
| Implementation | `backend/src/`, `frontend/src/` | Establishes behavior, route registration, module boundaries, and client behavior. |
| Machine contract | `backend/src/routes/mod.rs`, `utoipa` annotations, package manifests | Establishes declared interfaces and version/configuration contracts. |
| Schema and migration | `backend/migrations/`, `backend/src/db/mod.rs` | Establishes migration-defined schema, constraints, ordering, and startup mechanics. |
| Tests | `backend/tests/`, inline Rust tests, `frontend/src/**/*.test.*` | Confirms the behavior that the repository actually tests; environment-dependent tests are labeled as such. |
| Executable configuration | Compose files, Dockerfiles, `backend/src/config.rs`, scripts | Establishes configured local/reference behavior and validation entry points. |
| CI | `.github/workflows/` | Establishes configured automated gates, not the result of a run that was not observed. |
| Current documentation | README, release docs, runbooks | Establishes documented procedure or explicit limitation when source does not contradict it. |
| Migration evidence | Phase reports, ledgers, and manifests | Preserves claim lineage and coverage decisions; it cannot override current implementation evidence. |

## Source recording rules

- Use a stable lower-kebab-case `sources[].id` when body attribution is useful.
- Give every source entry a concrete immutable URL or a valid bundle-relative
  resource.
- Use body links such as [repository and evidence map](/project/repository-and-evidence-map.md)
  for relationships between current Concepts.
- Do not copy `okf_document_id`, legacy `primary_sources`, legacy confidence
  labels, or a central `index.yaml` registry into target frontmatter.
- Do not use a Git commit date as a `verified` event. A verification event is
  recorded only when an identified process or owner actually performs it.

## Current source routing

The [route surface](/api/route-surface.md) derives reachability from
`backend/src/routes/` and keeps the generated OpenAPI view bounded by its
annotations. The [schema and migrations](/database/schema-and-migrations.md)
Concept derives its schema summary from the ordered SQLx migrations. The
[backend validation](/backend/backend-validation.md) and [frontend quality](/frontend/frontend-quality-and-testing.md)
Concepts derive configured checks and test inventories from manifests, source,
and CI. The [CI and release gates](/operations/ci-and-release-gates.md)
Concept distinguishes repository gates from future deployment evidence.

## Lineage limits

Git history can identify when a source snapshot changed, but it does not by
itself prove that a source claim remains true in a deployed environment. The
repository also has no authoritative owner roster for canonical documentation,
production operations, retention, or support. Those facts remain open and are
not encoded as provenance or trust signals here.
