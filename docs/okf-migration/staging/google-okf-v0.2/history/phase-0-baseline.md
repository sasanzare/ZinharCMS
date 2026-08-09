---
type: Historical Record
title: Phase 0 Baseline
description: Historical record of the initial ZinharCMS legacy-OKF audit and its preservation boundary.
status: stable
sources:
  - id: phase-zero-report
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/PHASE_00_BASELINE_AUDIT.md
    title: Phase 0 baseline audit
  - id: phase-zero-snapshot
    resource: https://github.com/sasanzare/ZinharCMS/blob/49b2c1886168497e99f7086e4941b21616985656/okf-bootstrap/00-repository-inventory.md
    title: Original Phase Zero repository snapshot
  - id: legacy-inventory
    resource: https://github.com/sasanzare/ZinharCMS/blob/b5329f3559822102168980a689203df71e1e0f01/docs/okf-migration/LEGACY_OKF_INVENTORY.md
    title: Legacy OKF inventory
---

# Historical scope

This Concept records the Phase 0 baseline audit dated 2026-08-07. It is a
stable record of what the migration found at that boundary; it is not the
current Git baseline and it is not evidence for current implementation
behavior.

## What Phase 0 established

The repository contained a legacy knowledge tree with 339 custom-frontmatter
Markdown files, 50 Mermaid files, and one custom `okf/index.yaml` registry.
The Markdown files did not use the Google-required top-level `type` field.
The companion `okf-bootstrap/` snapshot contained 14 plain historical audit
and planning reports. The format gap did not make the underlying project
knowledge disposable.

The audit found documentation, navigation, and workflow coupling to the
legacy tree, but no executable dependency in Rust, frontend source, scripts,
manifests, Docker, migrations, tests, or CI. This finding bounded future
deletion risk to preservation and navigation rather than application startup.

## Preservation boundary

Phase 0 explicitly excluded deletion, renaming, rewriting, conversion, or
replacement of `okf/`, `okf-bootstrap/`, and `okf/index.yaml`. It also excluded
application, API, database, authentication, authorization, CI, and dependency
changes. Its output was an audit and a preservation warning, not a cutover
authorization.

The audit recorded a dirty starting worktree at
`security/security-audit-fixes` and starting HEAD
`518f74a1b0da5c4ee37c14e2a37a716707468410`. That historical baseline must not be
substituted for the current Phase 8 baseline.

## Supersession and current authority

Phase 1 replaced the initial inventory with a verified preservation map, and
Phase 2 defined the capability-based Google OKF target. The current
implementation authority remains source code, migrations, tests, executable
configuration, CI, and maintained current documentation. The current staging
bundle is described by `/project/repository-and-evidence-map.md` and the
current system boundary by `/architecture/system-architecture.md`.

Readers must use this record to understand the migration boundary and legacy
format history, never as a current count, deployment fact, or canonical
navigation source.
