# ZinharCMS v4.0.0-rc.1 Candidate Packet

## Recommendation and release boundary

Prepare this candidate for a **GitHub prerelease**, identified by the exact
versioned source commit and passing branch workflow. `4.0.0-rc.1` is a SemVer
prerelease; it is not the stable `4.0.0` release. The candidate is intended for
isolated, disposable testing and is not approval for production deployment.
The owner deferred target-host validation because no real target exists; DNS,
production TLS, target CORS/cookie configuration, uploads, monitoring, and
support operations remain unverified.

This work prepares the candidate but does not create a Git tag, GitHub Release,
registry image, or deployment. A public prerelease still requires a separate
go/no-go decision after the exact candidate workflow passes. GitHub's expected
assets for the approved source-only scope are its generated source ZIP and tar
archives from the prerelease tag; no binary or container image is expected.

## Candidate identity

| Item | Value |
| --- | --- |
| Candidate label | `ZinharCMS v4.0.0-rc.1` |
| Candidate source commit | Exact `codex/v4-authoring-workflows` commit checked out by the passing candidate Actions run; record that SHA with any publication request |
| Branch | `codex/v4-authoring-workflows` |
| Version | `4.0.0-rc.1` (prerelease; stable `4.0.0` has not been released) |
| V3 upgrade baseline | `01005fcded6e22deb12b3edf5c4ded92c46da3b6` |
| Prior image/browser rehearsal | [GitHub Actions run 50457423336](https://github.com/sasanzare/ZinharCMS/actions/runs/50457423336), on pre-versioning source commit `fa8398135ee7f8a9a424808f2daafcf6925015fa` |
| Application version in manifests | `4.0.0-rc.1` |
| License | `GPL-3.0-only` |

That earlier run built these local-only production images on `linux/amd64`;
these IDs describe the pre-versioning baseline, not the RC candidate:

- Backend: `sha256:00a4b2a1f6ec309a446e7e43cf000b40621e0b61896edbc72dc3a226ef133fc4`
- Frontend: `sha256:2aa1d4d18ab6d860949427bac106871bc39e0b945ac0ce2d1a88c6f239849595`

These image IDs are evidence from that run; no image was pushed to a registry.
Upstream Docker base images are referenced by version tags rather than immutable
digests, so future rebuilds may produce different image IDs.

## Version and package naming review

The candidate sets `4.0.0-rc.1` consistently in nine sources: root package,
frontend package and both lockfile version fields, backend manifest and
lockfile, Marketplace compatibility runtime and CLI, and dashboard fallback.
The version checker accepts valid SemVer stable, prerelease, and build-metadata
forms while rejecting malformed versions and leading zeroes.
Run `npm run test:version` for stable/prerelease unit coverage and
`npm run check:version` to verify all nine sources agree. Cargo and npm package
metadata accept `4.0.0-rc.1` without changing package names or dependency versions. The
existing public `v3.0.0` tag and release remain unchanged. The production
Dockerfiles define no release-version tag or OCI version label; the source-only
candidate does not add or publish container metadata.

The repository's historical V3 source-release procedure remains stable-only;
the release-process document records a separate manual prerelease path for
this RC. The path requires a passing candidate workflow, the exact tested
commit, an absent `v4.0.0-rc.1` tag before publication, and a separately
approved GitHub Release marked as a prerelease. Do not reuse or move the
existing `v3.0.0` tag.

## Release notes

The accompanying [`V4_TEST_RELEASE_NOTES.md`](V4_TEST_RELEASE_NOTES.md) is the
candidate-facing summary. Highlights are page-layout comparison, private entry
history with draft-only recovery, strict local content-model portability, and
the operator rehearsal. It records migration history limits and excludes
unsupported schemas, entries, files, relations, tenant identifiers, and
secrets from model exchange.

## Source archive

The companion test `.tar.gz` is assembled from a committed branch tree with
Git metadata omitted. It excludes `HANDOFF.md` and local environment files.
Its detached `SHA256SUMS` file is for transfer integrity only; the archive is
not an official GitHub release asset. GitHub-generated source archives use the
tracked tree from the tag and are not filtered by this local archive
procedure. `HANDOFF.md` is tracked, so its committed contents will be included
in GitHub's generated source archives; review that file for public-release
suitability before creating the tag. The local, uncommitted handoff change is
excluded from the candidate commit.

## Rebuild the tested production images and run the disposable install smoke

Requirements matching the passing run: Linux AMD64, Bash, Git, OpenSSL, Node.js
`24.22.3`, npm `11.19.1`, Docker Engine `28.0.4`, and Docker Compose `v2.38.2`.
The backend Dockerfile uses Rust `1.96`; the script pulls PostgreSQL 16 and
Redis 7 runtime images. Docker Hub and npm registry access are needed to fetch
the declared base images and pinned Playwright client.

From a disposable checkout, fetch the candidate branch and pin the exact
source commit reported by its passing image/browser workflow, then create the
isolated V3 baseline checkout:

```sh
git clone --branch codex/v4-authoring-workflows --single-branch \
  https://github.com/sasanzare/ZinharCMS.git ZinharCMS-test
cd ZinharCMS-test
CANDIDATE_SHA=40_CHARACTER_SHA_FROM_PASSING_RUN
git checkout --detach "$CANDIDATE_SHA"
git clone https://github.com/sasanzare/ZinharCMS.git .staging-v3
git -C .staging-v3 checkout --detach 01005fcded6e22deb12b3edf5c4ded92c46da3b6
npm run check:version
npm run test:version
GITHUB_SHA="$CANDIDATE_SHA" \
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

- **Candidate validation:** require the exact RC commit's Backend CI,
  Frontend CI, and production-image/browser staging run to pass before public
  prerelease approval. The earlier run above is baseline evidence only.
- **Target-host checks are deferred by owner direction**, not passed. There is
  no real target server; DNS, production TLS, target CORS/cookie behavior,
  upload recovery, monitoring, and operational ownership remain open for any
  later deployment decision.
- The V4 source has no registry-published image, signed binary package,
  automated release workflow, or signed checksum publication process. The
  GitHub-generated source archives will not have a project-provided detached
  checksum or signature under the current repository process.

The prerelease recommendation applies only to the exact candidate commit. The
version change and candidate preparation do not themselves create a tag,
public prerelease, stable release, or deployment.
