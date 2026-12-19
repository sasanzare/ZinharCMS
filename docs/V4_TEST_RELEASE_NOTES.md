# ZinharCMS 4.0.0-rc.1

**Release type:** prerelease candidate for isolated evaluation. This is not a
stable release and is not approved for production deployment.

**Source branch:** `codex/v4-authoring-workflows`. Any later publication must
use the exact source commit that passed the candidate GitHub Actions run.

## Highlights

- Compare saved page layouts before choosing the existing restore action.
- Inspect and compare saved entry payload revisions; restore only to an
  authorized draft, with stale-version and current-schema checks.
- Export and locally preview a versioned JSON content-model envelope before
  explicitly creating a new model. Version 1 supports only `text`, `number`,
  `boolean`, and `datetime` scalar fields.
- Keep entry history bounded to 50 revisions per entry and 90 days. Workflow-
  only transitions do not create payload revisions.
- Rehearse fresh installation and V3-to-V4 migration, preservation of
  synthetic published content, and restoration of a pre-upgrade backup for
  V3 recovery.

## Upgrade and recovery

The additive entry-revision migrations are `0027` and `0028`. Existing entries
gain a baseline snapshot during upgrade; payload history from before that
baseline cannot be reconstructed. A restore makes a new draft revision and
does not publish content. Follow the disposable procedures in
[`V4_TEST_RELEASE_PACKET.md`](V4_TEST_RELEASE_PACKET.md) and the operator
checklist in [`V4_RELEASE_READINESS.md`](V4_RELEASE_READINESS.md). Do not use a
destructive down migration as the routine rollback path.

## Known limitations

- Model portability is schema-only. Entries, media, relations, tenant IDs,
  and secrets are excluded; unsupported schema options and field types are
  rejected.
- No real target host, DNS, production certificate chain, TLS terminator,
  target CORS/cookie configuration, upload-volume recovery, or monitoring
  system has been tested. The owner deferred target-host validation because
  no real target exists; that deferral is not a pass.
- This source-only prerelease includes no binary or container image. The
  repository uses local media storage; automated backups and external
  monitoring services are not provisioned here.
- The frontend production build has a large-chunk warning. The pinned npm
  install also reports that the `esbuild` install script is outside its
  configured allowlist; the RC candidate passed Frontend CI with these notices.

ZinharCMS is licensed under `GPL-3.0-only`; see [`../LICENSE`](../LICENSE).
