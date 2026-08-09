# ZinharCMS Google OKF Migration - Phase 8 Historical Preservation and Owner Boundary

**Phase:** 8 - Historical Preservation & Owner-Decision Resolution Boundary
**Status:** COMPLETE for the Phase 8 mission boundary
**Date:** 2026-08-08 (Europe/London)
**Branch:** `security/security-audit-fixes`
**Starting and ending HEAD:** `b5329f3559822102168980a689203df71e1e0f01`
**Staging root:** `docs/okf-migration/staging/google-okf-v0.2/`

## Objective

Phase 8 preserves the five remaining historical target Concepts in Google
OKF-native Markdown and establishes a rigorous resolution boundary for the
seven owner-blocked targets. It does not turn unresolved owner, business,
legal, provider, operations, or deployed-environment questions into project
truth.

## Scope and prohibited changes

Changes are limited to the isolated staging bundle, the seven Phase 8
migration artifacts, and the root `HANDOFF.md` checkpoint. No canonical
cutover was performed. The legacy `/okf/` tree, `/okf-bootstrap/`, and
`okf/index.yaml` remain intact. Application code, database migrations,
dependencies, CI, Docker/runtime behavior, branch state, and Git history were
not changed.

## Git baseline

The Phase 8 baseline was established before any Phase 8 file was modified:

| Item | Starting value |
| --- | --- |
| Branch | `security/security-audit-fixes` |
| HEAD | `b5329f3559822102168980a689203df71e1e0f01` (`docs(okf): complete Google OKF v0.2 Phase 7 regeneration`) |
| Worktree | Clean |
| Staged paths | None |
| Modified tracked paths | None |
| Untracked paths | None |
| Commit/push | None performed |

The final worktree is intentionally dirty because Phase 8 documentation is
uncommitted. No staged path, commit, push, reset, clean, stash, branch change,
or history rewrite was performed.

## Google OKF v0.2 baseline

The current official Google specification was read directly on 2026-08-08 and
still identifies **Open Knowledge Format Version 0.2**. It requires a UTF-8
Markdown Concept with parseable YAML frontmatter and a non-empty `type`; it
defines optional `sources`, `generated`, `verified`, and lifecycle fields; it
reserves `index.md` and `log.md`; and it makes `status: deprecated` mean
material kept for links/history that is no longer current. Google does not
define a fixed type taxonomy, require all optional fields, or reject unknown
keys and broken links. ZinharCMS applies its stricter local policy of approved
types, required title/description/status/sources, pinned repository sources,
and zero custom extensions. The normative source is the official
[Google OKF v0.2 specification](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md).

## Phase 7 baseline verification

The Phase 7 manifest was recomputed before construction:

| Measure | Expected | Actual | Result |
| --- | ---: | ---: | --- |
| Staging files | 56 | 56 | PASS |
| Concepts | 42 | 42 | PASS |
| Indexes | 13 | 13 | PASS |
| Log files | 1 | 1 | PASS |
| Embedded Mermaid blocks | 24 | 24 | PASS |
| Standalone `.mmd` files | 0 | 0 | PASS |
| Phase 7 manifest hashes | 56 | 56 matches, 0 mismatches | PASS |
| `DEFERRED_MERGE` | 0 | 0 | PASS |
| `DEFERRED_REGENERATE` | 0 | 0 | PASS |
| `BLOCKED_OWNER_DECISION` | 7 | 7 | PASS |
| `HISTORICAL_DEFERRED` | 5 | 5 | PASS |

The Phase 7 manifest source snapshot was `b68a4b8326b45fd4094e1f5c763af7de16933d63`;
the current Phase 8 source HEAD is the later documentation-only Phase 7 commit
recorded above. No legitimate pre-existing difference was found.

## Historical target inventory and eligibility

| Target | Path | Type | Historical responsibility | Eligibility | Result |
| --- | --- | --- | --- | --- | --- |
| TARGET-050 | `history/phase-0-baseline.md` | Historical Record | Phase 0 baseline, legacy gap, reference, and risk audit history. | PHASE8_HISTORICAL_ELIGIBLE | HISTORICAL_BUILT |
| TARGET-051 | `history/phase-1-preservation.md` | Historical Record | Phase 1 corpus, claim, disposition, diagram, and owner preservation history. | PHASE8_HISTORICAL_ELIGIBLE | HISTORICAL_BUILT |
| TARGET-052 | `history/bootstrap-audit-record.md` | Historical Record | Consolidated record of the 14 bootstrap audits and their evidence limits. | PHASE8_HISTORICAL_ELIGIBLE | HISTORICAL_BUILT |
| TARGET-053 | `history/legacy-conflict-and-completion-record.md` | Historical Record | Legacy conflicts, completion claims, and superseded navigation. | PHASE8_HISTORICAL_ELIGIBLE | HISTORICAL_BUILT |
| TARGET-054 | `history/legacy-structure-and-sequencing.md` | Historical Record | Prior custom structure and migration sequencing as historical design context. | PHASE8_HISTORICAL_ELIGIBLE | HISTORICAL_BUILT |

Each target had an approved catalog responsibility, a dated or immutable source,
and durable knowledge distinct from current implementation. No target was
classified as `INSUFFICIENT_HISTORICAL_EVIDENCE`, `TARGET_REDUNDANT`, or
`TARGET_SCOPE_CONFLICT`.

## Historical evidence methodology

Historical claims were checked against the retained Phase 0/1 reports,
bootstrap snapshots, legacy maintenance records, Phase 1 claim and disposition
ledgers, Git commit history, and the Phase 2 target design. Repeated legacy
prose was not treated as independent evidence. Current source, migrations,
tests, configuration, CI, and current Concepts were used to define what a
historical record no longer means.

The resulting Concepts preserve architectural evolution, audit decisions,
knowledge boundaries, conflict handling, and the reason for the current
capability-based target. Routine chronology, duplicated phase narration,
obsolete instructions, copied legacy frontmatter, and the full bootstrap
corpus were intentionally omitted. The detailed reports remain outside the
staging bundle.

## Historical construction and lifecycle decisions

All five historical targets were constructed under `history/` with the approved
`Historical Record` type, ordinary `sources`, immutable repository URLs, and
no `generated` or `verified` fields because no qualifying actor event was
recorded. All five use `status: stable`: each file is a valid, intended record
of history. Their bodies label the snapshot, identify supersession, and link
current replacement Concepts. `deprecated` was not used because these files
are not obsolete current-state entries; they are stable historical records.

No historical Mermaid block was added. The diagram map assigns useful visuals
to current architecture/data/domain/API/security/delivery Concepts, and a
historical diagram would duplicate chronology without independent evidence.

The complete per-target outcomes are in
[PHASE_08_HISTORICAL_PRESERVATION_LEDGER.md](PHASE_08_HISTORICAL_PRESERVATION_LEDGER.md).

## Historical/current consistency audit

- Historical records explicitly state their snapshot and cannot be read as
  current implementation evidence.
- Current replacement links point to the staged current Concepts and do not
  imply that legacy mechanics remain active.
- No current Concept was amended with a large historical narrative.
- No current implementation claim was changed to a historical status.
- The legacy completion record is described as a historical conflict snapshot;
  its old verification marker is not reused as Google `verified` metadata.
- No material historical duplication was introduced; the five Concepts
  summarize durable knowledge rather than copying the 19 historical rows or
  14 bootstrap reports.

## Owner-blocked target inventory

| Target | Responsibility | Related NOCs / UNKNOWNs | Repository result | Cutover classification |
| --- | --- | --- | --- | --- |
| TARGET-002 | Terminology and glossary | NOC-18 | OPEN | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-004 | Documentation governance and ownership | NOC-13, NOC-15; U-12, U-15 | OPEN | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-026 | Data lifecycle and retention | NOC-05; U-07 | OPEN | CUTOVER_BLOCKING |
| TARGET-043 | Deployment and recovery | NOC-03, NOC-06; U-01, U-02, U-04, U-06 | OPEN | CUTOVER_BLOCKING |
| TARGET-044 | Observability and support | NOC-04, NOC-15; U-03, U-13, U-14, U-15 | OPEN | CUTOVER_BLOCKING |
| TARGET-046 | Contribution and change validation | NOC-14, NOC-15; U-09, U-12 | OPEN | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-048 | Owner decision debt boundary | NOC-01 through NOC-15, NOC-17, NOC-18; U-01 through U-15, with U-10 resolved | OPEN | CUTOVER_BLOCKING |

The final repository evidence pass found no unequivocal new resolution for
these seven targets. Technical behavior remains useful as bounded current
fact, but it does not establish production provider choice, ingress/TLS,
promotion, backup/restore, RPO/RTO, observability, retention, ownership,
Marketplace settlement policy, or terminology intent.

## Owner decision package

The decision packet contains 24 NOC-derived atomic decision records plus the
separate migration-governance decision `GOV-08-CUTOVER`. All 25 are `OPEN`.
The package records known facts, unknowns, authority, accepted evidence,
allowed answer shape, target impact, and a deterministic post-decision build
recipe. It accounts for all 17 open NOCs and all 15 carried UNKNOWN labels;
14 UNKNOWNs remain open because U-10 was resolved by NOC-16.

The packet distinguishes 18 owner/legal/business/ownership decisions from
seven production, provider, or operations-evidence decisions. It does not
build TARGET-048 or any other blocked target. The machine-readable record is
[PHASE_08_OWNER_DECISION_MANIFEST.json](PHASE_08_OWNER_DECISION_MANIFEST.json).

## Navigation and log changes

The history index now lists the five new records. The root index and Project
Overview now state that staging contains 47 constructed Concepts (42 current
and five historical) with seven blocked targets intentionally omitted. The
root log contains one concise Phase 8 semantic entry. No blocked target was
added to navigation as if it existed.

## Staging before and after

| Measure | Before Phase 8 | After Phase 8 |
| --- | ---: | ---: |
| Concepts | 42 | 47 |
| Historical Concepts | 0 | 5 |
| Existing Concepts modified | 0 | 1 (`project/project-overview.md`) |
| Indexes | 13 | 13 |
| Indexes modified | 0 | 2 (root and history) |
| Root logs | 1 | 1 |
| Embedded Mermaid blocks | 24 | 24 |
| Historical Mermaid blocks added | 0 | 0 |
| Standalone `.mmd` files | 0 | 0 |
| Staging files | 56 | 61 |
| Approved types used | 18 | 19 |
| Custom extension keys | 0 | 0 |

## Target construction status

The complete 54-row matrix is in
[PHASE_08_CONSTRUCTION_STATUS.md](PHASE_08_CONSTRUCTION_STATUS.md). Final
counts are: `BUILT_PHASE_3=19`, `BUILT_PHASE_4=3`, `BUILT_PHASE_5=8`,
`BUILT_PHASE_6=1`, `BUILT_PHASE_7=11`, `BUILT_HISTORICAL_PHASE_8=5`,
`UPDATED_PHASE_8=0`, `BLOCKED_OWNER_DECISION=7`, and zero insufficient,
redundant, or scope-conflict targets. Total: **54**; constructed: **47**;
blocked: **7**.

## Cutover readiness

The readiness matrix is in
[PHASE_08_CUTOVER_READINESS.md](PHASE_08_CUTOVER_READINESS.md). Google OKF
structural readiness, current-state concept readiness, historical preservation,
navigation, provenance, legacy reconciliation, and pre-cutover rollback
readiness are `READY`. Owner-decision readiness, canonical reference
readiness, legacy deletion readiness, and canonical cutover readiness are
`BLOCKED`.

The owner-governance choice between requiring all 54 targets and permitting an
explicitly incomplete canonical bundle remains open as `GOV-08-CUTOVER`.
Canonical cutover readiness: **BLOCKED**. Legacy deletion readiness:
**BLOCKED**.

## Validation and final safety results

The completed validation sequence is recorded in the final section of this
report and in `PHASE_08_BUILD_MANIFEST.json`. It covers Phase 7 hashes,
frontmatter, required metadata, approved types, sources, links, indexes,
reachability, Mermaid counts, target reconciliation, owner-boundary leakage,
source provenance, legacy safety, and Git state.

The executed results were:

- Phase 8 JSON manifests parsed successfully; the staging Build Manifest has
  61 file hashes with 61 matches and 0 mismatches.
- The staging bundle has 61 files, 47 Concepts, 13 indexes, one root log, 24
  embedded Mermaid blocks, and zero standalone `.mmd` files.
- All 47 Concepts passed UTF-8, frontmatter, 19-type vocabulary, required
  `title`/`description`/`status`/`sources`, and zero-extension checks. All 228
  source entries are pinned to immutable GitHub commits; all 23 historical
  source paths resolved at their recorded commits.
- Internal-link validation found 0 broken intended links and 0 orphan
  Concepts. The 54 target IDs occur exactly once in the construction matrix;
  all seven blocked target paths have 0 staging navigation links.
- The owner manifest has 25 unique `OPEN` decision records, covering 17 open
  NOCs and 15 carried UNKNOWN labels; 14 UNKNOWN labels remain open after the
  repository-resolved NOC-16/U-10 record.
- `git diff --check` passed. The final status scope is limited to
  `HANDOFF.md` and `docs/okf-migration/**`; `okf/index.yaml` has the same Git
  blob hash as `HEAD`, and no legacy/application/runtime path changed.

No application, database, dependency, CI, or runtime tests were run because
Phase 8 makes no changes in those areas; the validation above is the relevant
documentation/staging check set.

Phase 8 changed no file under `okf/` or `okf-bootstrap/`, did not change
`okf/index.yaml`, did not redirect repository references, and did not modify
application, database migration, dependency, CI, or runtime files. The staging
bundle remains non-canonical.

## Recommended next action

Do not start Phase 9 work inside this phase and do not perform cutover. The
next phase is exactly **Phase 9 - Owner Decision Application & Cutover
Readiness**. It must consume explicit owner/environment/legal/business
decisions, construct only genuinely resolved blocked targets, revalidate all
54 targets, and determine whether canonical cutover is finally authorized.
