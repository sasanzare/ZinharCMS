# ZinharCMS v4 release-readiness review

**Initial review:** 2026-12-14 UTC

**Browser/image follow-up:** 2026-12-19 UTC

**Original review baseline:** `codex/v4-authoring-workflows` at `22e630d47a9dc4083326f7bbc8fe09ad5cf79330`

**Earlier application-code baseline:** `fa8398135ee7f8a9a424808f2daafcf6925015fa`

**V4 test-candidate packet:** [test release packet](V4_TEST_RELEASE_PACKET.md) ·
[test release notes](V4_TEST_RELEASE_NOTES.md)

**Production image rehearsal:** 2026-12-16 UTC, branch commit `4bdc02039b9f1cfacd82bf095e2b86c977485b3c` (application source unchanged since the review candidate)

**Disposition:** Candidate code `eb93024625d2dbfd8fb976fd08d45d8ca6903bbd` for `4.0.0-rc.1` passed Backend CI and the production-image/browser rehearsal. Frontend CI passed on its parent versioning commit `cd3e7708ac6aeef13db4ebca32cde06b9cb75d95`; the only later change is a backend test fixture. This supports review of an isolated prerelease, not publication or deployment approval. Target-host checks remain deferred.

## RC candidate verification

| Gate | Exact result |
| --- | --- |
| Backend CI | [Run 50465739289](https://github.com/sasanzare/ZinharCMS/actions/runs/50465739289) passed on `eb93024625d2dbfd8fb976fd08d45d8ca6903bbd`: SemVer/version checks, Rust 1.96 format, Clippy with `-D warnings`, and 124 tests. |
| Frontend CI | [Run 50465470566](https://github.com/sasanzare/ZinharCMS/actions/runs/50465470566) passed on `cd3e7708ac6aeef13db4ebca32cde06b9cb75d95`: version checks, SemVer tests, clean install, high-severity audit, lint, typecheck, 47 tests, and production build. The only subsequent change was a Rust test fixture; no frontend files changed. |
| Production image and browser rehearsal | [Run 50465739272](https://github.com/sasanzare/ZinharCMS/actions/runs/50465739272) passed on `eb93024625d2dbfd8fb976fd08d45d8ca6903bbd` using a hosted `ubuntu-24.04` / `linux/amd64` runner. It built backend image `sha256:2488c934b8752c2352e560ebe837466b66ac7ff4b14df9e26b83ed6ff2bce45c` and frontend image `sha256:a6f9cc6f7f04e5dd21113d02fd50361430c38bfc7cde18924fc3c354cd773dd7`. |
| GitHub source archive behavior | Exact GitHub-generated ZIP and tar.gz for packaging commit `995217d550d23cad54eecfe87ac0977b729beb41` returned HTTP 200 and passed integrity checks. Both contained 799 paths, omitted root `HANDOFF.md`, and retained `LICENSE` and the release packet. The rule affects generated archives only; the handoff remains visible in repository history and ordinary clones. Recheck archives for the exact commit used by any future release tag. |
| Fresh install and V3 upgrade | The run applied fresh migrations through 28, then upgraded a synthetic V3 database from migration 26 to 28, preserving the exact published entry and recording its baseline revision. Public delivery returned the same content without revision metadata. |
| Browser authoring and recovery | Chromium logged in over private HTTPS origins, validated the secure refresh cookie and CORS preflight, created and edited a synthetic draft, reloaded, and verified persistence with no browser console/page errors. The pre-upgrade backup restored at migration 26, and the pinned V3 image served the preserved synthetic entry. |

The image IDs are local to the hosted runner; no registry push or artifact
publication occurred. Frontend CI is attached to the parent versioning commit
because the follow-up change is backend-test-only. The candidate still has no
tag or GitHub Release.

The application tree has no changes after candidate code commit
`eb93024625d2dbfd8fb976fd08d45d8ca6903bbd`; archive hygiene adds only the root
`.gitattributes` rule and release documentation.

## Evidence on the candidate

The following matrix summarizes evidence from the earlier v4 readiness
review. The RC-specific runs and their exact commits are listed above.

| Gate | Result and scope |
| --- | --- |
| Earlier GitHub CI | Prior Backend CI and Frontend CI passed on the earlier v4 candidate. Current RC run details and commit SHAs are in the RC verification table above. |
| Earlier clean frontend build in that review | On Node 24.22.3/npm 11.19.1, a fresh archive of the earlier candidate passed `npm ci`, 7 test files / 47 tests, lint, typecheck, and Vite production build. Full and production-only `npm audit` both reported zero vulnerabilities for lockfile SHA-256 `0828a4945e832c598bd7f180276f231454fb6ab14dffd3d8ba30dd7f8769be86`. |
| Backend revision features | Prior independent validation reports Rust format, Clippy `-D warnings`, and 124 tests passing. Authenticated synthetic PostgreSQL 16.15 / Redis 7.4.8 tests passed with a non-superuser, `NOBYPASSRLS` application role. Coverage included tenant and role boundaries, pagination, concurrent edits, rollback on failed capture, draft restore, stale-write conflicts, public-delivery privacy, and deletion cascades. These service tests were not rerun in this review. |
| Upgrade and rollback | Prior independent synthetic rehearsal reports fresh and populated upgrades through migration 0028, backup/restore, publication/history behavior, and rollback/reactivation passing. It also reports the V3.1 first-publish smoke passing twice in disposable Compose projects. No live or customer data was used. |
| Authoring entry points | Prior independent browser and API checks report page comparison, entry compare/draft restore, and model export/preview/cancel/create passing with synthetic data. English/Persian, keyboard, and mobile checks passed; public delivery remained unchanged. UI and API evidence were separate. |
| Performance rehearsal | One synthetic fixture with 50 revisions and 10 KiB payloads reported p95s of about 412/502 ms and a 912 KiB response, within the plan's 750 ms / 1.5 MiB budgets. This is a bounded fixture result, not a production capacity claim. |

The frontend build still emits a 658.05 kB minified JavaScript chunk warning. `npm ci` also warns that the `esbuild@0.28.1` install script is outside the configured `allowScripts` list; install, tests, typecheck, and build nevertheless passed. Track both when reviewing future frontend changes.

## Production image rehearsal

The staging-only [GitHub Actions run](https://github.com/sasanzare/ZinharCMS/actions/runs/49733596423) passed on `ubuntu-24.04` / `linux/amd64`, using Docker Engine 28.0.4 and Compose v2.38.2. It built the candidate's `Dockerfile.prod` backend and frontend, plus the pinned V3 backend at `01005fcded6e22deb12b3edf5c4ded92c46da3b6`. Build stages use `rust:1.96-bookworm` and `node:24-alpine`; the backend runtime is `debian:bookworm-slim` and frontend runtime is `nginx:1.27-alpine`.

| Local image | Image ID | Platform | Size |
| --- | --- | --- | ---: |
| V4 backend, candidate `4bdc02039b9f1cfacd82bf095e2b86c977485b3c` | `sha256:a9a79b8979c4d4dd19b2ac2def9efedd56096f10adc74fae89cdb3871bc950f6` | `linux/amd64` | 122,648,721 bytes |
| V4 frontend, candidate `4bdc02039b9f1cfacd82bf095e2b86c977485b3c` | `sha256:974f78ad299e8373cbdcac885b7bfd96e2efe7a7344773f1ed05ede5c43cbe2b` | `linux/amd64` | 49,024,783 bytes |
| Pinned V3 backend | `sha256:a3ea24d64747f3235c40e70e843a47a2b1f0baf08ca1fce6439f6546c35aafe1` | `linux/amd64` | 122,276,793 bytes |
| PostgreSQL 16.16 runtime | `sha256:1041b4d17c2e92c48f1a882907c9a8adc558a9662addf35f351b22e4f629d3ab` | `linux/amd64` | 306,872,231 bytes |
| Redis 7.4.12 runtime | `sha256:bb8953020f6597e47d5d699a9910a25d77a69608dbd58e0f722940598ed85fc0` | `linux/amd64` | 39,567,277 bytes |

Checks passed against disposable databases with synthetic content only:

- A fresh V4 database reached migration 28 and passed readiness checks for PostgreSQL and Redis; the default organization and administrator were seeded.
- The pinned V3 image brought a fresh database to migration 26. After inserting one synthetic published entry and taking a custom-format pre-upgrade backup, the V4 image upgraded the populated database to 28. The entry ID, JSON payload, published status, and version 7 were preserved, and migration 0027 recorded a version 7 baseline revision with the exact payload.
- V4 public delivery returned the same synthetic payload and no revision metadata. The V4 frontend image served the built admin page.
- The pre-upgrade backup restored into a separate database at migration 26. The pinned V3 image started against that restored database, passed readiness, and served the preserved entry. This verifies backup-based recovery; it does not test an in-place downgrade of the migrated database.

The run above only checked that Nginx served the frontend index. A later browser rehearsal exercised authoring through the built images, as recorded below.

The [workflow](../.github/workflows/v4-staging-production-image-smoke.yml) validates `docker-compose.prod.yml` using a temporary synthetic environment file, then runs the [smoke script](../scripts/v4-production-image-smoke.sh) with the candidate SHA and pinned V3 checkout. To reproduce it from a checkout with that V3 revision at `.staging-v3`, run:

```sh
GITHUB_SHA=4bdc02039b9f1cfacd82bf095e2b86c977485b3c \
V3_BASE_SHA=01005fcded6e22deb12b3edf5c4ded92c46da3b6 \
V3_SOURCE_DIR=.staging-v3 \
bash scripts/v4-production-image-smoke.sh
```

PostgreSQL, Redis, the HTTP probe, and both applications run on an internal Docker network without published ports. Cleanup removes the containers, network, and backup. The image IDs above are local Docker image IDs; no registry push or artifact publication occurred.

This verifies the candidate's local production image build and synthetic fresh-install, upgrade, and backup-restore flow. It is not a production target test, does not validate upload-volume recovery or target-specific monitoring/operations, and does not authorize source publication, release, or deployment.

### Browser authoring rehearsal

The [follow-up staging run](https://github.com/sasanzare/ZinharCMS/actions/runs/50457423336) passed on `ubuntu-24.04` / `linux/amd64` for code commit `fa8398135ee7f8a9a424808f2daafcf6925015fa`. It built the production backend and frontend images with IDs `sha256:00a4b2a1f6ec309a446e7e43cf000b40621e0b61896edbc72dc3a226ef133fc4` and `sha256:2aa1d4d18ab6d860949427bac106871bc39e0b945ac0ce2d1a88c6f239849595`, respectively.

The test used synthetic seed credentials and PostgreSQL 16 / Redis 7 on an internal-only Docker network. Nginx served the built frontend and API from separate HTTPS origins using a short-lived test certificate; Chromium trusted only its public-key pin. No host ports, public test endpoints, registry, or production services were used.

Chromium completed the secure login flow, verified the Secure, HttpOnly, SameSite=Lax refresh cookie and used it successfully across origins. It created a draft through the frontend, edited it, reloaded the page, and verified the saved values. The API recorded one successful content-type CORS preflight; the smoke also asserted there were no API errors or failed requests, wrong API origins, or browser CORS/cookie/page errors. A database check confirmed the edited draft persisted as version 2. The same run passed fresh installation, the populated V3-to-V4 migration with content and baseline revision preservation, public delivery, and restore of the pre-upgrade backup for V3 rollback.

This validates the built images in the isolated synthetic topology. It does not verify a target server, its DNS, certificate chain, TLS termination, CORS allowlist, cookie domain, or operational monitoring. No image was published; target-specific checks and the separate release decision remain open.

## Operator upgrade and rollback checklist

Before an environment upgrade:

1. Pin the candidate and previous application builds. Inventory the current migration state, entry counts/version distribution, database space, and upload directory. The backend applies SQLx migrations on startup.
2. Take a PostgreSQL backup and verify restoration into a disposable PostgreSQL 16 instance. Back up the local upload directory separately; database backup alone does not include media files.
3. Schedule a write pause for the initial revision baseline unless a separately reviewed, race-safe online procedure is used. Migration `0027` records each existing entry's actual current payload/version as a baseline and takes a table lock; it does not recreate pre-upgrade history. Migration `0028` permits the `restore` revision source.
4. After startup, verify readiness, applied migrations, forced tenant RLS, scoped history reads, retention (maximum 50 revisions and 90 days), editor save/restore behavior, stale-version rejection, and that public delivery exposes no revision data. Confirm publication state and public URLs are unchanged by draft restore.

If rollback is needed, stop revision writes and restores, return to a compatible prior application build, and retain the additive revision tables. Do not use a destructive down migration as routine rollback. Older writers do not capture v4 revisions; reconcile current payloads at their actual versions and label any history gaps before re-enabling revision features. Restore a database backup only through a separately reviewed recovery procedure.

## Open gates and known limits

- Backend CI and the production-image/browser/upgrade/backup-recovery rehearsal
  passed for the exact candidate commit as recorded above. Frontend CI passed
  on its parent versioning commit; the candidate's only later change was a
  backend test fixture and did not change frontend files.
- The candidate is not a stable `4.0.0` release. No tag or GitHub Release is
  created by the preparation work; a separate publication go/no-go remains
  required.
- No production or staging target was accessed. Target-specific backup, upload-volume, monitoring, support, and recovery ownership must be confirmed for any deployment. Automated backups and external monitoring are not provided by this repository.
- The production images were built and exercised in the synthetic rehearsal above. No image was pushed to a registry; any release registry and target-specific validation remain open.
- Revision history begins at upgrade baseline; older payload history cannot be recovered. History is bounded to 50 revisions and 90 days and is excluded from content quotas. Permanent entity deletion cascades to revisions.
- Model portability intentionally covers only its documented scalar subset; relationships, files, entries, tenant identifiers, and secrets are not transferred.

**Go/no-go:** Automated and synthetic candidate gates passed for source-branch
review. A separate owner decision remains before public prerelease publication.
The version is not a stable release, and production deployment remains
unapproved with target-host checks deferred.

**References:** [v4 master plan](V4_MASTER_PLAN.md), [content-model portability contract](CONTENT_MODEL_PORTABILITY.md), migrations `0027_v4_entry_revisions.sql` and `0028_v4_entry_revision_restore_source.sql`.
