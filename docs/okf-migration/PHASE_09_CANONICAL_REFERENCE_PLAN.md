# Phase 9 Canonical Reference Plan

This is a design-only plan for a future cutover. No repository reference was
redirected in Phase 9.

## Reference inventory

| Reference class | Current reference | Future canonical reference | Action after authorization | Gate |
| --- | --- | --- | --- | --- |
| Repository entry point | README legacy OKF inventory and links | Canonical OKF root index and approved target paths | UPDATE_REFERENCE | GOV-08, link scan, owner path map |
| Repository instructions | AGENTS safety/navigation references | Approved canonical documentation policy | UPDATE_REFERENCE only where active policy requires it | Governance owner/reviewer record |
| Handoff and continuation | HANDOFF historical phase records and staging boundary | Current canonical path plus preserved migration history | UPDATE_REFERENCE while retaining history | Reconcile exact current Git state |
| Legacy root registry | okf/index.yaml | Canonical root index.md | REPLACE_WITH_CANONICAL_OKF after verification | No active legacy consumer and rollback baseline |
| Legacy Concept links | okf/ document paths and custom identifiers | Approved canonical Concept paths | UPDATE_REFERENCE or preserve as historical | Target equivalence and source lineage |
| Bootstrap/history links | okf-bootstrap/ paths and historical records | Preserved history Concepts or migration reports | PRESERVE_OUTSIDE_OKF unless explicitly mapped | Provenance retention |
| Migration staging links | docs/okf-migration/staging/google-okf-v0.2/ | Canonical paths only after activation | UPDATE_REFERENCE after cutover | Complete 54-target build and hash manifest |
| Active docs and validation terminology | docs/ and validation references to legacy format | Approved Google OKF v0.2 vocabulary | UPDATE_REFERENCE | Search result review and no broken links |

## Planned sequence

1. Resolve GOV-08-CUTOVER and publish the canonical path/owner map.
2. Capture the exact pre-cutover Git baseline and complete reference inventory.
3. Validate the full approved 54-target staging bundle, including source
   provenance, navigation, metadata, and rollback inputs.
4. Apply only the path-specific reference actions approved by the owner.
5. Re-run active-reference, legacy-safety, link, and canonical-bundle checks.
6. Retain migration reports and historical material outside the canonical
   Concept tree unless a separate owner decision changes that disposition.

No step above was executed in Phase 9.
