# Phase 8 Historical Preservation Ledger

**Status:** COMPLETE for the historical-preservation boundary
**Date:** 2026-08-08
**Source HEAD:** `b5329f3559822102168980a689203df71e1e0f01`
**Staging root:** `docs/okf-migration/staging/google-okf-v0.2/`

This ledger records the five exact historical targets from the Phase 2 catalog.
Each target was evaluated against retained migration evidence and historical
repository material. All five were eligible and built. The historical Concepts
are `status: stable` because each is a valid, intentionally consumable record
of a past state; the body text explicitly prevents use as current
implementation authority. No `deprecated` status was applied mechanically.

## Target ledger

| Target ID | Historical Scope | Evidence | Lifecycle Treatment | Current Replacement | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| TARGET-050 | Phase 0 baseline audit and the initial legacy-OKF preservation boundary. | `PHASE_00_BASELINE_AUDIT.md`, legacy inventory, bootstrap repository snapshot, claims `CLAIM-0001` through `CLAIM-0003` and `CLAIM-0023`/`CLAIM-0024`. | `stable` Historical Record; snapshot language and the historical Git baseline are explicit. | `/project/repository-and-evidence-map.md`; `/architecture/system-architecture.md`. | HISTORICAL_BUILT | Historical inventory and safety boundary preserved; routine audit detail omitted. |
| TARGET-051 | Phase 1 corpus, claim, diagram, disposition, and owner-debt preservation map. | Phase 1 report and evidence manifest, disposition matrix, claim ledger, diagram map, owner register. | `stable` Historical Record; records the preservation method, not current implementation. | `/project/source-lineage.md`; `/decisions/migration-and-architecture-decisions.md`. | HISTORICAL_BUILT | Exact counts and evidence classes preserved; full ledgers remain outside staging. |
| TARGET-052 | The 14 original bootstrap inventory, gap, structure, sequencing, and owner-question reports. | Pinned bootstrap report snapshots at the Phase Zero completion commit; Phase 1 matrix and claim ledger. | `stable` Historical Record; the 2026-07-17 snapshot and later supersession are explicit. | `/project/repository-and-evidence-map.md`; `/decisions/migration-and-architecture-decisions.md`. | HISTORICAL_BUILT | Bootstrap recommendations and obsolete counts are not presented as current facts. |
| TARGET-053 | Legacy cross-phase conflicts and the legacy final-completion record. | Pinned legacy conflict/completion documents at the 2026-07-19 snapshot, Phase 1 claims, and Phase 7 coverage reconciliation. | `stable` Historical Record; conflict register and historical verification marker are contextualized. | `/architecture/architecture-decision-records.md`; `/api/route-surface.md`; `/domain/marketplace.md`; `/operations/ci-and-release-gates.md`. | HISTORICAL_BUILT | Conflict themes are summarized; copied legacy completion prose is omitted. |
| TARGET-054 | Original custom OKF structure, central registry, and proposed 12-phase sequence. | Pinned bootstrap structure/phase reports, legacy `okf/index.yaml`, Google baseline, and Phase 2 target architecture. | `stable` Historical Record; the plan is identified as non-normative and superseded. | `/decisions/migration-and-architecture-decisions.md`; root `/index.md`. | HISTORICAL_BUILT | Custom metadata and the proposed tree are described only as historical context. |

## Legacy input outcomes

| Outcome | Count | Treatment |
| --- | ---: | --- |
| HISTORICAL_KNOWLEDGE_PRESERVED | 5 target records | Durable history was condensed into the five approved target responsibilities. |
| DUPLICATE_HISTORY_OMITTED | 19 legacy historical rows | Repeated phase narration and duplicated conflict prose were not copied one-for-one. |
| UNVERIFIED_HISTORY_OMITTED | 0 | No historical claim was retained without a dated or independently corroborated source. |
| NO_LONG_TERM_VALUE | Routine chronology only | Commit-by-commit narration, generic progress updates, and navigation-only text were omitted. |
| OUT_OF_TARGET_SCOPE | 0 | No durable historical responsibility was moved outside the five target scopes. |

## Diagram decision

No historical Mermaid block was added. The Phase 1 diagram map assigns the
useful visuals to current architecture, database, domain, API, security,
delivery, and extensibility boundaries; the five historical targets are audit
and lineage records rather than historical system-state diagrams. Adding a
diagram would duplicate chronology without adding evidence-backed historical
understanding. The complete staging total therefore remains 24 embedded
Mermaid blocks and zero standalone `.mmd` files.

## Integrity rule

The five Concepts use ordinary OKF metadata only. They contain no legacy
frontmatter, no custom history extension, no invented verification actor, and
no link that treats historical content as current implementation evidence.
