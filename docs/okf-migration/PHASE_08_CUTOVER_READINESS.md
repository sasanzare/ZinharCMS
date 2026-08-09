# Phase 8 Cutover Readiness

**Date:** 2026-08-08
**Source HEAD:** `b5329f3559822102168980a689203df71e1e0f01`
**Decision:** Phase 8 does not authorize canonical cutover or legacy deletion.

Readiness is assessed for the isolated staging candidate, not for a deployed
production environment. `READY` means the Phase 8 boundary has evidence for
that category; it does not override the unresolved owner-governance gate.

## Readiness matrix

| Category | Status | Evidence and boundary |
| --- | --- | --- |
| Google OKF structural readiness | READY | All 47 staged Concepts are UTF-8 Markdown with parseable top frontmatter and non-empty `type`; root/index/log reserved-file rules pass and root `okf_version` is `0.2`. |
| Current-state concept readiness | READY | All 42 current-state targets from Phases 3-7 are present; `DEFERRED_MERGE` and `DEFERRED_REGENERATE` are both zero. |
| Historical preservation readiness | READY | TARGET-050 through TARGET-054 were individually evidenced and built; historical/current boundaries and lifecycle choices are recorded in the historical ledger. |
| Owner-decision readiness | BLOCKED | Seven target Concepts remain blocked; 17 NOCs, 14 open UNKNOWN labels, 24 NOC-derived atomic decisions, and one governance decision remain open. |
| Navigation readiness | READY | 13 indexes, one root log, 47 reachable Concepts, zero broken intended links, and zero orphan Concepts pass the staging audit. |
| Provenance readiness | READY | Every Concept has a non-empty source list; repository sources are pinned to immutable commits and historical sources use dated snapshots where available. No fabricated `verified` or `generated` event is present. |
| Legacy knowledge reconciliation | READY | Phase 1's 353 document rows, 50 diagram rows, 60 claims, 18 NOCs, and five historical target outcomes remain accounted for; full migration ledgers remain outside the bundle. |
| Canonical reference readiness | BLOCKED | Staging is intentionally non-canonical, `/okf/` remains the legacy tree, and no repository navigation was redirected. |
| Legacy deletion readiness | BLOCKED | Seven target responsibilities are unresolved, including retention, recovery, observability, and the owner-decision boundary; no deletion or conversion is authorized. |
| Rollback readiness | READY | The candidate is isolated under `docs/okf-migration/`, the legacy trees remain intact, and the Phase 2 rollback model is a reviewed Git revert before any future cutover. This is not a production recovery test. |

## Blocked target cutover classification

| Target | Classification | Reason |
| --- | --- | --- |
| TARGET-002 | CUTOVER_NONBLOCKING_BUT_INCOMPLETE | Terminology is a product/documentation policy gap; it does not invalidate Google structure but prevents the declared 54-target completeness claim. |
| TARGET-004 | CUTOVER_NONBLOCKING_BUT_INCOMPLETE | Documentation governance and durable ownership are not needed to parse the candidate but are required for a complete governed knowledge bundle. |
| TARGET-026 | CUTOVER_BLOCKING | Retention, deletion, legal hold, privacy, and residency claims affect safe lifecycle and compliance interpretation. |
| TARGET-043 | CUTOVER_BLOCKING | Production deployment, backup, restore, rollback, RPO, and RTO remain unverified. |
| TARGET-044 | CUTOVER_BLOCKING | Production observability, SLOs, alerting, support, and escalation remain unverified. |
| TARGET-046 | CUTOVER_NONBLOCKING_BUT_INCOMPLETE | Contribution/change-validation policy is a governance gap, not a Google structural failure, but remains part of the declared target catalog. |
| TARGET-048 | CUTOVER_BLOCKING | The unresolved-decision Concept is the explicit trust boundary for all open policy and environment questions; omitting it would hide the reason the bundle is incomplete. |

The target-level result is four cutover-blocking areas and three
nonblocking-but-incomplete areas. This is separate from Google OKF conformance:
the candidate can be structurally conformant while migration completeness and
canonical cutover remain blocked.

## Incomplete-bundle governance choice

Phase 2 did not select between these two owner-governance options:

### Option A - Require all 54 targets before cutover

Benefits: preserves the declared target contract, keeps safety/legal and
governance gaps visible in the canonical bundle, and makes legacy removal
reviewable as an equivalence decision. Risks: cutover waits for owner and
environment evidence, and the two-tree maintenance period lasts longer. Trust
and maintenance are strongest because a canonical consumer does not silently
lose target responsibilities. Legacy deletion remains gated by the seven
target resolutions and the final zero-residue review.

### Option B - Permit cutover with explicitly blocked knowledge omitted

Benefits: permits an earlier structural cutover if an owner accepts an
intentionally incomplete knowledge bundle. Risks: retention/recovery/
observability and governance context may be absent from canonical navigation,
and a later reader may overestimate completeness. Trust is lower unless the
omission is conspicuous in canonical navigation; maintenance requires a
prominent blocked-target register and a later merge. Legacy deletion would
need an explicit preservation/recovery decision for every omitted target.

No option is selected in Phase 8. The governance decision is recorded as
`GOV-08-CUTOVER` in the owner package and machine-readable manifest.

## Result

`Google OKF structural readiness = READY` does not imply
`migration completeness = READY`. `Canonical cutover readiness = BLOCKED` and
`legacy deletion readiness = BLOCKED` until the owner-governance choice and the
applicable target decisions are resolved with accepted evidence.
