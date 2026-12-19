# ZinharCMS v4 Test Release Packet

## Recommendation and release boundary

Recommend this candidate for **isolated, disposable testing**, identified by
the tested Git commit below. Do not treat it as a stable v4 release or a
production-ready deployment. The owner deferred target-host validation because
no real target exists; DNS, production TLS, CORS/cookie configuration, backups,
uploads, monitoring, and support operations remain unverified.

No GitHub Release, tag, registry image, or deployment is part of this packet.
The accompanying source archive and checksum are local test artifacts only.

## Candidate identity

| Item | Value |
| --- | --- |
| Candidate label | `ZinharCMS v4 test candidate — fa8398135ee7` |
| Tested application/source commit | `fa8398135ee7f8a9a424808f2daafcf6925015fa` |
| Branch | `codex/v4-authoring-workflows` |
| Packet preparation base | `a759d974714c8b139cab9f88b5d5a8804ff3cf83` |
| V3 upgrade baseline | `01005fcded6e22deb12b3edf5c4ded92c46da3b6` |
| Passing image/browser rehearsal | [GitHub Actions run 50457423336](https://github.com/sasanzare/ZinharCMS/actions/runs/50457423336) |
| Application version in manifests | `3.0.0` (unchanged) |
| License | `GPL-3.0-only` |

The passing run built these local-only production images on `linux/amd64`:

- Backend: `sha256:00a4b2a1f6ec309a446e7e43cf000b40621e0b61896edbc72dc3a226ef133fc4`
- Frontend: `sha256:2aa1d4d18ab6d860949427bac106871bc39e0b945ac0ce2d1a88c6f239849595`

These image IDs are evidence from that run; no image was pushed to a registry.
Upstream Docker base images are referenced by version tags rather than immutable
digests, so future rebuilds may produce different image IDs.

## Version and package naming review

`npm run check:version` passed with `3.0.0` consistent across eight checked
sources: root package, frontend manifest and lockfile, backend manifest and
lockfile, Marketplace compatibility version, and dashboard fallback. The
checker requires stable `MAJOR.MINOR.PATCH` and rejects prerelease suffixes.
The repository's release process has no defined prerelease channel; public
`v1.0.0`, `v2.0.0`, and stable `v3.0.0` releases exist, with `v3.0.0` pointing
to `64d780b67e9b25feb81e33a737c4fcffc4b77ac0` on `main`.

Therefore use the branch and SHA label above for this test candidate. A formal
`v4.0.0-rc.1` requires a separate owner-approved version/channel decision and
coordinated changes to the eight version sources and validation policy. Do not
reuse or move the existing `v3.0.0` tag.

## Release notes

The accompanying [`V4_TEST_RELEASE_NOTES.md`](V4_TEST_RELEASE_NOTES.md) is the
candidate-facing summary. Highlights are page-layout comparison, private entry
history with draft-only recovery, strict local content-model portability, and
the operator rehearsal. It records migration history limits and excludes
unsupported schemas, entries, files, relations, tenant identifiers, and
secrets from model exchange.

## Source archive

The companion `.tar.gz` is assembled from a committed branch tree with Git
metadata omitted. It excludes the tracked `HANDOFF.md` recovery log and any
untracked local environment files. A detached `SHA256SUMS` file accompanies the
archive. Verify the checksum before unpacking. The archive is not signed and is
not an official GitHub source-release artifact.

## Rebuild the tested production images and run the disposable install smoke

Requirements matching the passing run: Linux AMD64, Bash, Git, OpenSSL, Node.js
`24.22.3`, npm `11.19.1`, Docker Engine `28.0.4`, and Docker Compose `v2.38.2`.
The backend Dockerfile uses Rust `1.96`; the script pulls PostgreSQL 16 and
Redis 7 runtime images. Docker Hub and npm registry access are needed to fetch
the declared base images and pinned Playwright client.

From a disposable checkout, fetch the candidate branch and pin the exact
tested source, then create the isolated V3 baseline checkout:

```sh
git clone --branch codex/v4-authoring-workflows --single-branch \
  https://github.com/sasanzare/ZinharCMS.git ZinharCMS-test
cd ZinharCMS-test
git checkout --detach fa8398135ee7f8a9a424808f2daafcf6925015fa
git clone https://github.com/sasanzare/ZinharCMS.git .staging-v3
git -C .staging-v3 checkout --detach 01005fcded6e22deb12b3edf5c4ded92c46da3b6
npm run check:version
GITHUB_SHA=fa8398135ee7f8a9a424808f2daafcf6925015fa \
V3_BASE_SHA=01005fcded6e22deb12b3edf5c4ded92c46da3b6 \
V3_SOURCE_DIR=.staging-v3 \
bash scripts/v4-production-image-smoke.sh
```

The script builds the V4 backend and frontend production images from
`backend/Dockerfile.prod` and `frontend/Dockerfile.prod`, plus the pinned V3
backend image. It validates `docker-compose.prod.yml`, starts PostgreSQL,
Redis, and application containers on an internal-only Docker network without
published ports, and cleans its containers, network, and temporary backup on
exit. It uses synthetic seed credentials and records no production secrets.

The successful run verified:

1. **Fresh install:** the V4 backend applied migrations through 28, became
   ready against fresh PostgreSQL/Redis, and seeded the default organization
   and test administrator.
2. **V3 upgrade:** the pinned V3 backend initialized migration 26; the script
   added one synthetic published entry and took a custom-format `pg_dump`.
   V4 applied migrations 27–28, retained the exact entry ID, payload, status,
   and version, and recorded the baseline revision. Public delivery returned
   the unchanged payload without revision metadata.
3. **Browser authoring:** built frontend and API were exercised over two
   internal HTTPS origins with a short-lived certificate. Chromium logged in,
   used the Secure/HttpOnly/SameSite=Lax refresh cookie, passed a CORS
   preflight, created and edited a draft, reloaded, and verified persisted
   values. A database query confirmed draft version 2.
4. **Backup recovery:** `pg_restore` restored the pre-upgrade backup to a
   separate database at migration 26. The pinned V3 image started on the
   restored database and served the preserved synthetic entry.

The script tests this isolated path, not an externally reachable admin site.
`docker-compose.prod.yml` maps host ports 8080 and 5173; do not expose that
compose stack on an internet-accessible test host. Any future interactive
staging host needs separately reviewed network/TLS settings and the deferred
target-specific checks documented in
[`V4_RELEASE_READINESS.md`](V4_RELEASE_READINESS.md).

## Rollback guidance for the test

The tested procedure restores the verified pre-upgrade PostgreSQL backup into
a separate database and starts the pinned V3 image there. It does not perform
an in-place downgrade of a migrated database. For a later manual disposable
Compose test, discard named volumes only after confirming they contain no data
to retain. In a real environment, use the separately reviewed operator
recovery procedure and back up the uploads volume independently. Do not apply
destructive down migrations as a normal rollback.

## Deferred gates and concrete blockers

- **Formal v4 prerelease naming is blocked** by the stable-only `3.0.0`
  version checks and the repository's undefined prerelease policy. No version
  bump or release-channel change is made in this packet.
- **Target-host checks are deferred by owner direction**, not passed. There is
  no real target server; DNS, production TLS, target CORS/cookie behavior,
  upload recovery, monitoring, and operational ownership remain open for any
  later deployment decision.
- The V4 source has no registry-published image, signed binary package, release
  workflow, or signed checksum publication process. This packet's local source
  checksum is for transfer integrity only.

The test-candidate recommendation applies only to private, disposable
evaluation of the identified source. Publication, tag creation, version bump,
and deployment each require separate explicit authorization.
