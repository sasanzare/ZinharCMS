# ZinharCMS v3.1 Master Plan

Status: working roadmap. v3.0.0 remains the version in the manifests; this plan is not a release or a production readiness claim.

## Baseline and outcome

ZinharCMS is a GPL-3.0-only headless CMS and multi-tenant SaaS admin. Rust/Axum and PostgreSQL own persistence and tenant scoping; React provides the authoring workspace. The v3 source baseline includes schema-driven entries, workflow, pages and revisions, public delivery, media, and a Marketplace with host-owned adapters. The v3 source release is distinct from a hosted service or production GA.

For v3.1, the priority is an evaluator's first useful outcome: start a clean local instance, create a content model, publish one entry with the supported workflow, and read it through the documented Delivery API. Prefer improving that loop to expanding payments, Marketplace execution, or infrastructure.

## Phases and acceptance gates

| Phase | Deliverable | Acceptance evidence |
| --- | --- | --- |
| P00 | Reconcile local source, public baseline, license, documented prerequisites, and concurrent README work. | Record the actual base commit and prerequisite versions. Keep README ownership with the separate documentation task. |
| P01 | Editable built-in content model starters: article, documentation, and FAQ. | Existing create endpoint only; choosing a starter never writes remotely; edits are protected and saved models cannot be replaced by a starter. Verify English/Persian UI and the create payload with automated tests. |
| P02 | Reproducible, disposable first-run walkthrough and smoke check. | Start clean Postgres and Redis; create an organization/model/draft using the documented flow; publish; verify the exact entry via Delivery API; rerun against a separate fresh project. No real data, shared volume resets, credential publication, or production endpoints. |
| P03 | Review model portability as a follow-on. | Prototype schema-only export/import with preview, explicit save, collision handling, and portable identifiers. No entries, media, organization IDs, credentials, or unsanitized remote manifests. Ship only after reviewing P01/P02 feedback. |
| P04 | Release readiness, if authorized. | Matching manifests/lockfiles, clean frontend and backend CI, reproducible smoke, contribution instructions, migration notes if applicable, and a truthful changelog. Production deployment is a separate decision. |

## Guardrails

- Preserve backend role and tenant checks. Do not execute uploaded package code.
- Keep starter schemas dependency-free, with existing field types and normal validation.
- Preserve in-progress user edits. No commit, push, tag, publication, or resubmission without owner approval.
- Keep evidence separated: mocked browser-component tests are not proof of clean-container or target deployment success.
