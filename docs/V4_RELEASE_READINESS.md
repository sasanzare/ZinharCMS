# ZinharCMS v4 release-readiness review

**Reviewed:** 2026-12-14 UTC

**Candidate:** `codex/v4-authoring-workflows` at `22e630d47a9dc4083326f7bbc8fe09ad5cf79330`

**Disposition:** The planned v4 candidate has passing CI, clean frontend build, dependency-audit, and synthetic feature/operations evidence. This review is not release or deployment approval. The exact release scope and owner go/no-go remain open; the application version stays `3.0.0`.

## Evidence on the candidate

| Gate | Result and scope |
| --- | --- |
| GitHub CI | Backend CI and Frontend CI passed on the candidate SHA. Backend steps include Rust 1.96 format, Clippy with denied warnings, and all-feature tests. Frontend steps include version consistency, clean install, high-severity audit, lint, typecheck, tests, and production build. |
| Clean frontend build in this review | On Node 24.22.3/npm 11.19.1, a fresh archive of the candidate passed `npm ci`, 7 test files / 47 tests, lint, typecheck, and Vite production build. Full and production-only `npm audit` both reported zero vulnerabilities for lockfile SHA-256 `0828a4945e832c598bd7f180276f231454fb6ab14dffd3d8ba30dd7f8769be86`. |
| Backend revision features | Prior independent validation reports Rust format, Clippy `-D warnings`, and 124 tests passing. Authenticated synthetic PostgreSQL 16.15 / Redis 7.4.8 tests passed with a non-superuser, `NOBYPASSRLS` application role. Coverage included tenant and role boundaries, pagination, concurrent edits, rollback on failed capture, draft restore, stale-write conflicts, public-delivery privacy, and deletion cascades. These service tests were not rerun in this review. |
| Upgrade and rollback | Prior independent synthetic rehearsal reports fresh and populated upgrades through migration 0028, backup/restore, publication/history behavior, and rollback/reactivation passing. It also reports the V3.1 first-publish smoke passing twice in disposable Compose projects. No live or customer data was used. |
| Authoring entry points | Prior independent browser and API checks report page comparison, entry compare/draft restore, and model export/preview/cancel/create passing with synthetic data. English/Persian, keyboard, and mobile checks passed; public delivery remained unchanged. UI and API evidence were separate. |
| Performance rehearsal | One synthetic fixture with 50 revisions and 10 KiB payloads reported p95s of about 412/502 ms and a 912 KiB response, within the plan's 750 ms / 1.5 MiB budgets. This is a bounded fixture result, not a production capacity claim. |

The frontend build still emits a 658.05 kB minified JavaScript chunk warning. `npm ci` also warns that the `esbuild@0.28.1` install script is outside the configured `allowScripts` list; install, tests, typecheck, and build nevertheless passed. Track both when reviewing future frontend changes.

## Operator upgrade and rollback checklist

Before an environment upgrade:

1. Pin the candidate and previous application builds. Inventory the current migration state, entry counts/version distribution, database space, and upload directory. The backend applies SQLx migrations on startup.
2. Take a PostgreSQL backup and verify restoration into a disposable PostgreSQL 16 instance. Back up the local upload directory separately; database backup alone does not include media files.
3. Schedule a write pause for the initial revision baseline unless a separately reviewed, race-safe online procedure is used. Migration `0027` records each existing entry's actual current payload/version as a baseline and takes a table lock; it does not recreate pre-upgrade history. Migration `0028` permits the `restore` revision source.
4. After startup, verify readiness, applied migrations, forced tenant RLS, scoped history reads, retention (maximum 50 revisions and 90 days), editor save/restore behavior, stale-version rejection, and that public delivery exposes no revision data. Confirm publication state and public URLs are unchanged by draft restore.

If rollback is needed, stop revision writes and restores, return to a compatible prior application build, and retain the additive revision tables. Do not use a destructive down migration as routine rollback. Older writers do not capture v4 revisions; reconcile current payloads at their actual versions and label any history gaps before re-enabling revision features. Restore a database backup only through a separately reviewed recovery procedure.

## Open gates and known limits

- The exact source-release scope and owner release go/no-go are not part of this review. Keep the version at `3.0.0`; do not infer publication or production approval from these checks.
- No production or staging target was accessed. Target-specific backup, upload-volume, monitoring, support, and recovery ownership must be confirmed for any deployment. Automated backups and external monitoring are not provided by this repository.
- A production container image was not rebuilt at this exact candidate in this review. If containers are the intended release artifact, build and inspect the candidate images and validate Compose configuration before deployment.
- Revision history begins at upgrade baseline; older payload history cannot be recovered. History is bounded to 50 revisions and 90 days and is excluded from content quotas. Permanent entity deletion cascades to revisions.
- Model portability intentionally covers only its documented scalar subset; relationships, files, entries, tenant identifiers, and secrets are not transferred.

**Go/no-go:** Automated and synthetic gates reviewed here support continued source-branch review. Source publication, version changes, and deployment remain pending their separate owner decision and any target-specific operational checks.

**References:** [v4 master plan](V4_MASTER_PLAN.md), [content-model portability contract](CONTENT_MODEL_PORTABILITY.md), migrations `0027_v4_entry_revisions.sql` and `0028_v4_entry_revision_restore_source.sql`.
