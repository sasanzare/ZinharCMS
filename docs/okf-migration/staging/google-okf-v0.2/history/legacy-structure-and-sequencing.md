---
type: Historical Record
title: Legacy Structure and Sequencing
description: Historical record of the original custom OKF structure and proposed implementation sequence.
status: stable
sources:
  - id: proposed-structure
    resource: https://github.com/sasanzare/ZinharCMS/blob/49b2c1886168497e99f7086e4941b21616985656/okf-bootstrap/10-proposed-okf-structure.md
    title: Original proposed OKF structure
  - id: proposed-phases
    resource: https://github.com/sasanzare/ZinharCMS/blob/49b2c1886168497e99f7086e4941b21616985656/okf-bootstrap/11-implementation-phases.md
    title: Original implementation phase sequence
  - id: legacy-registry
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/okf/index.yaml
    title: Legacy OKF registry snapshot
  - id: google-baseline
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/GOOGLE_OKF_V02_BASELINE.md
    title: Google OKF v0.2 migration baseline
  - id: target-architecture
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/PHASE_02_TARGET_ARCHITECTURE.md
    title: Phase 2 target architecture
---

# Historical scope

This Concept records the original custom OKF layout and implementation plan
that preceded the Google-native target. The proposal organized knowledge into
legacy project, architecture, modules, frontend, database, API, security,
business, extension, development, operations, diagrams, and references areas,
with a custom frontmatter model and central `index.yaml` registry.

The companion phase plan proposed 12 implementation phases beginning with a
project overview and repository map and ending with validation and
synchronization. It was a planning artifact, not a normative Google OKF
architecture and not an owner-approved delivery promise.

## What the history explains

The old sequencing explains why the repository accumulated broad overlapping
documents and why later work needed a preservation map before any replacement.
It also preserves the useful design intent to keep source evidence, unknowns,
and validation visible while avoiding application changes during documentation
work.

## Supersession

Google OKF v0.2 superseded the custom registry/frontmatter mechanics. Phase 2
replaced the one-to-one legacy plan with 54 capability Concepts, 13 reserved
indexes, one root log, 19 approved descriptive types, zero local frontmatter
extensions, and embedded Mermaid blocks. The isolated staging root remains
non-canonical until an explicitly authorized cutover.

The current migration decisions are recorded in
`/decisions/migration-and-architecture-decisions.md`; the current bundle
boundary is visible from the root index. This record must not be used to infer
current paths, lifecycle state, deployment topology, or owner policy.
