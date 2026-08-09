---
type: Historical Record
title: Phase 1 Preservation Map
description: Historical record of the verified legacy knowledge inventory and preservation decisions.
status: stable
sources:
  - id: phase-one-report
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/PHASE_01_KNOWLEDGE_PRESERVATION.md
    title: Phase 1 knowledge preservation report
  - id: phase-one-manifest
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/PHASE_01_EVIDENCE_MANIFEST.json
    title: Phase 1 evidence manifest
  - id: disposition-matrix
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/LEGACY_DOCUMENT_DISPOSITION_MATRIX.md
    title: Legacy document disposition matrix
  - id: claim-ledger
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/CLAIM_VERIFICATION_LEDGER.md
    title: Claim verification ledger
  - id: owner-register
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/OWNER_DECISION_REGISTER.md
    title: Owner decision register
---

# Historical scope

This Concept records the completed Phase 1 preservation boundary. It is a
stable historical account of how legacy knowledge was classified before target
construction; it is not a replacement for the detailed migration reports and
does not promote legacy claims to current truth.

## Durable preservation result

Phase 1 reconciled 353 Markdown document rows: 168 `MIGRATE`, 117 `MERGE`, 35
`REGENERATE`, 19 `PRESERVE_HISTORICAL`, and 14 `DELETE_LEGACY_ONLY`. The
`DELETE_LEGACY_ONLY` label was only a future candidate for navigation-only
material and never authorized deletion. Thirteen semantic merge groups,
50 Mermaid paths, 60 material claims, and 18 owner-decision records were
accounted for.

The claim ledger separated 20 verified-current claims, 6 verified-historical
claims, 12 partially verified claims, 7 stale claims, 2 contradicted claims,
8 unverified claims, and 5 non-factual claims. The diagram map classified the
50 diagrams as 19 preserve, 19 merge, 11 regenerate, and 1 drop candidates.
These counts describe the preservation map, not the number of final Concepts.

## Owner and evidence boundary

Phase 1 preserved 17 open NOCs and the 15 UNKNOWN labels carried from the
bootstrap audit. NOC-16 was separately resolved by the GPL-3.0-only license
decision, while its original question remained historical evidence. The
source-of-truth hierarchy placed current implementation and migration evidence
above legacy documents; repeated legacy prose was not treated as independent
confirmation.

## Supersession and current authority

Phase 2 converted this preservation map into a 54-target capability catalog.
The current bundle construction is represented by the 42 current-state
Concepts and the five historical Concepts in `/history/`. Current behavior is
owned by the implementation Concepts, including `/project/source-lineage.md`
and `/development/documentation-maintenance.md`; this Concept remains the
historical explanation of why legacy rows were merged, regenerated, preserved,
or deferred.

Routine migration chronology, repeated old wording, and legacy metadata were
not copied into the staging bundle. The detailed ledgers remain outside the
bundle as migration evidence.
