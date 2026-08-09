# Phase 9 Legacy Removal Manifest

This is a design-only manifest. It does not delete, move, rename, rewrite,
replace, or redirect any legacy material.

## Inventory and future action

| Surface | Current role | Future action after explicit cutover authorization | Required verification |
| --- | --- | --- | --- |
| okf/ | Legacy custom OKF tree and current repository reference surface | VERIFY_BEFORE_DELETE, then DELETE or REPLACE_WITH_CANONICAL_OKF according to GOV-08 | Complete target equivalence, link scan, source/hash inventory, and rollback baseline |
| okf-bootstrap/ | Historical audit and planning material | PRESERVE_OUTSIDE_OKF unless an owner-approved archival action says otherwise | Confirm all historical concepts and provenance are retained |
| okf/index.yaml | Legacy custom registry | VERIFY_BEFORE_DELETE, then REPLACE_WITH_CANONICAL_OKF root index only after reference cutover | Confirm no active consumer, preserve hash, validate canonical root index |
| README.md | Active repository documentation with legacy inventory/reference language | UPDATE_REFERENCE after canonical path and scope are approved | Search for every legacy path and verify links |
| AGENTS.md | Repository instructions and safety boundary | UPDATE_REFERENCE only if the canonical documentation policy changes | Preserve safety rules and verify current paths |
| HANDOFF.md | Persistent operational continuation record | UPDATE_REFERENCE and retain migration history | Reconcile current state, rollback note, and exact next action |
| docs/okf-migration/ | Phase reports, ledgers, manifests, and staging source | PRESERVE_OUTSIDE_OKF as migration evidence | Keep phase provenance and do not confuse reports with canonical Concepts |
| docs/okf-migration/staging/google-okf-v0.2/ | Non-canonical candidate bundle | REPLACE_WITH_CANONICAL_OKF only through a separately approved cutover procedure | Validate full 54-target bundle, hashes, navigation, and references |
| docs/diagrams/ and legacy diagram references | Existing diagram source and history | VERIFY_BEFORE_DELETE; retain or migrate only with explicit mapping | Confirm embedded canonical diagrams and historical provenance |
| Legacy metadata and identifiers | Custom frontmatter, index references, and legacy IDs | VERIFY_BEFORE_DELETE or preserve as history; never silently convert | Search all active and historical references before removal |

## Execution gate

No row is executable until GOV-08-CUTOVER is resolved, the canonical
reference plan is approved, the 54-target construction contract is satisfied,
the rollback baseline is captured, and the owner explicitly authorizes the
path-specific actions. Phase 9 leaves every legacy surface intact.
