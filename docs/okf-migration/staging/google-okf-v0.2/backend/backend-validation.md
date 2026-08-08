---
type: Development Guide
title: Backend Validation
description: Configured Rust backend formatting, linting, tests, migration checks, and their evidence boundaries.
status: draft
sources:
  - id: source-cargo
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/Cargo.toml
    title: Backend package manifest
  - id: source-backend-ci
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/.github/workflows/backend-ci.yml
    title: Backend CI workflow
  - id: source-db
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/db/mod.rs
    title: SQLx migration bootstrap
  - id: source-tests
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/tests
    title: Backend integration and migration tests
  - id: source-readme
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/README.md
    title: Repository validation commands
---

# Configured validation surface

The backend package is a Rust 2024 crate targeting Rust 1.96. The root
`test:backend` script runs `cargo test --manifest-path backend/Cargo.toml
--all-features`. The repository README also documents formatting and Clippy
commands with the backend manifest.

## CI gates

The backend workflow provisions PostgreSQL 16 and Redis 7 service containers,
checks release-version consistency, installs Rust 1.96 with `clippy` and
`rustfmt`, and runs:

```text
cargo fmt --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test --all-features
```

These are configured CI steps. The workflow definition is evidence that the
steps are requested, not a result of a CI run recorded by this Concept.

## Test and migration surfaces

Backend validation is distributed across inline unit tests under `backend/src`
and five tracked integration/migration/security files:

- `backend/tests/security_phase2_rls.rs`;
- `backend/tests/security_phase5_migration.rs`;
- `backend/tests/security_phase6_migration.rs`;
- `backend/tests/security_phase7_files.rs`;
- `backend/tests/security_phase7_migration.rs`.

The migration tests exercise fresh or upgrade database scenarios when their
environment-provided test database URLs are available. Some tests return a
skip result when that external disposable database is not configured; a local
test invocation must report that distinction rather than treating it as live
database proof.

`backend/src/db/mod.rs` uses `sqlx::migrate!("./migrations")`, and
`backend/src/main.rs` runs that migration set during startup. The current
ordered set ends at migration `0030_security_phase_seven_file_storage.sql`.
Schema details are owned by [schema and migrations](/database/schema-and-migrations.md),
while the high-level application boundary is described by [backend
runtime](/backend/backend-runtime.md).

## Limits of the gate

The repository does not track a general-purpose OKF validator or documentation
CI gate. It also does not track a Playwright, Cypress, or other browser E2E
suite. Backend commands can validate source and configured integration behavior
but cannot establish production deployment, applied-schema state, backup,
observability, or support ownership.
