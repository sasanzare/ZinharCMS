# ZinharCMS v4 Test Candidate Release Notes

**Candidate label:** `ZinharCMS v4 test candidate — fa8398135ee7`

**Tested source:** `fa8398135ee7f8a9a424808f2daafcf6925015fa` on
`codex/v4-authoring-workflows`.

This candidate has no v4 semantic version; the application manifests still
report `3.0.0`. The branch/SHA label does not create or move a Git tag, GitHub
Release, registry image tag, or production deployment.

## What is included

- Compare saved page layouts before choosing the existing restore action.
- Inspect and compare saved entry payload revisions; restore only to an
  authorized draft, with stale-version and current-schema checks.
- Export and locally preview a versioned JSON content-model envelope before
  explicitly creating a new model. Version 1 supports only `text`, `number`,
  `boolean`, and `datetime` scalar fields.
- A production-image rehearsal for fresh installation and V3-to-V4 migration,
  including preservation of synthetic published content, a verified pre-upgrade
  backup, and restoration of that backup for V3 rollback.

## Upgrade and recovery

The additive entry-revision migrations are `0027` and `0028`. Existing entries
gain a baseline snapshot during upgrade; payload history from before that
baseline cannot be reconstructed. History is retained for at most 50 revisions
per entry and 90 days. A restore makes a new draft revision and does not publish
content. Follow the test-only, disposable procedure in
[`V4_TEST_RELEASE_PACKET.md`](V4_TEST_RELEASE_PACKET.md). The operator and
target-environment checklist remains in
[`V4_RELEASE_READINESS.md`](V4_RELEASE_READINESS.md).

## Known limitations

- The product version sources still say `3.0.0`. A formal `4.0.0` prerelease
  name is not supported by the current version checker or release policy.
- Model portability is schema-only. Entries, media, relations, tenant IDs, and
  secrets are excluded; unsupported schema options and types are rejected.
- No real target host, DNS, production certificate chain, TLS terminator,
  target CORS/cookie configuration, upload-volume recovery, or monitoring
  system was tested. The owner deferred the target-host check for this test
  candidate; that deferral is not a pass.
- This candidate publishes no binary or container image. The application uses
  local media storage; automated backup and external monitoring services are
  not provisioned by the repository.
- The frontend build retains a large-chunk warning and npm reports that the
  `esbuild` install script is outside its configured allowlist; the tested
  build completed successfully with these notices.

ZinharCMS is licensed under `GPL-3.0-only`; see [`../LICENSE`](../LICENSE).
