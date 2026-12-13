# ZinharCMS

[![Backend CI](https://github.com/sasanzare/ZinharCMS/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/sasanzare/ZinharCMS/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/sasanzare/ZinharCMS/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/sasanzare/ZinharCMS/actions/workflows/frontend-ci.yml)

ZinharCMS is a multi-tenant headless CMS. Editors define content models, write
entries and build pages in a React admin available in English and Persian
(RTL). A Rust/Axum API serves published content as JSON to your website or
app. Teams can also manage organizations, subscriptions and reviewed
Marketplace extensions from the same workspace.

[Prerequisites](#prerequisites) · [Quick start](#quick-start) ·
[Publish your first entry](#publish-your-first-entry) ·
[Troubleshooting](#troubleshooting) · [Validation](#validation) ·
[Documentation](#documentation)

## Release Status

| Track | Repository status |
| --- | --- |
| Core CMS | Implemented through the original Phase Seven scope |
| V2 SaaS | Implemented through the Phase Ten GA-readiness scope |
| V3 Marketplace | Implementation phases 0.1 through 15 complete |
| V3 source release | [v3.0.0 on GitHub](https://github.com/sasanzare/ZinharCMS/releases/tag/v3.0.0) includes source and documentation for version `3.0.0` |
| V3 production deployment | Requires separate target-environment validation and owner sign-off |
| OKF knowledge base | Complete with documented open owner and operational questions |

V3 source-release scope, deployment criteria, known limitations, support
expectations, and rollback conditions are defined in the
[Phase 15 guide](docs/V3_PHASE_FIFTEEN.md),
[release notes](docs/V3_MARKETPLACE_RELEASE_NOTES.md), and
[operations runbook](docs/V3_MARKETPLACE_OPERATIONS_RUNBOOK.md).

## Capabilities

### Core CMS

- Authentication, refresh-token sessions, global RBAC, and security hardening.
- Content-type schemas, validated content entries, editorial workflow, and
  collaboration comments.
- Media uploads, metadata, image variants, and organization-scoped ownership.
- Visual page builder, component registry, page versions, restoration, and live
  preview streaming.
- Public delivery APIs, SEO endpoints, Redis-backed caching, and signed
  webhooks.
- Built-in plugin registration and English/Persian admin localization with RTL
  support.

### Multi-Tenant SaaS

- Organizations, memberships, invitations, workspace URLs, and custom-domain
  records.
- Tenant-aware middleware and PostgreSQL forced row-level security.
- Subscription plans, usage quotas, Stripe subscription hooks, and billing
  administration.
- Audit logs, email-delivery records, SaaS alerts, beta feedback, dashboards,
  and GA blocker tracking.

### V3 Marketplace

- Creator profiles, listings, package versions, submissions, and immutable
  artifact metadata.
- Manifest, ZIP structure, compatibility, permission, and security validation.
- Reviewer queues, approval decisions, moderation, takedown, and emergency
  blocking.
- Tenant-aware catalog, search, listing details, installation lifecycle,
  version pinning, update, and rollback.
- Permission snapshots, host-owned adapters, runtime authorization policy, and
  organization/global kill switches.
- Free purchases, one-time paid checkout with Stripe configured, entitlements,
  full-refund revocation, revenue ledger entries and payout-provider onboarding.
- Customer reviews, abuse reports, internal critical notifications, creator
  analytics, and global administration analytics.
- Creator CLI commands, sample packages, security QA, performance baselines,
  beta-readiness checks, and GA-readiness tooling.

## Architecture

| Area | Implementation |
| --- | --- |
| Backend | Rust 2024, Axum 0.8, Tokio, SQLx; modular monolith |
| Frontend | React 19.2, TypeScript, Vite 7, React Router 8, Zustand |
| Database | PostgreSQL 16 with embedded SQLx migrations and forced RLS |
| Cache and limits | Redis 7 for delivery caching and rate-limit counters |
| Storage | Local filesystem for CMS uploads and Marketplace artifacts |
| Authentication | Argon2id passwords, HMAC-SHA256 access tokens, hashed refresh tokens |
| Local infrastructure | Docker Compose for PostgreSQL, Redis, and pgAdmin |
| Production-like images | Rust backend image and Nginx-hosted frontend image |
| CI | Separate GitHub Actions workflows for backend and frontend validation |

The backend runs as one service. It owns routing, business logic, database
migrations and extension adapters. The admin writes through authenticated
routes. A separate set of public routes serves published entries and pages.

See the [architecture guide](docs/ARCHITECTURE.md), the
[architecture diagrams](docs/diagrams/README.md), and the
[OKF architecture section](okf/architecture/README.md) for verified boundaries
and evidence.

## Prerequisites

- Git for cloning the repository.
- Rust 1.96 with `cargo`, `rustfmt`, and `clippy`.
- Node.js 24.x and npm 11.x. CI and both frontend container builds use Node.js
  24.
- Docker with Docker Compose for the repository-provided local infrastructure.
- PowerShell for the examples below and the supplied readiness scripts.

Check the local toolchain before installing dependencies. The frontend
[package manifest](frontend/package.json) specifies Node 24 and npm 11.

```powershell
git --version
rustc --version
cargo --version
node --version
npm --version
docker compose version
```

See [Development Prerequisites](okf/development/prerequisites.md) for the
evidence-backed version and environment matrix.

## Quick Start

### 1. Prepare a local checkout

For a new checkout, run the following in a parent directory. If you already
have a checkout, open its root and skip the clone.

```powershell
git clone https://github.com/sasanzare/ZinharCMS.git
Set-Location ZinharCMS
```

For the exact release, add `--branch v3.0.0` to `git clone` before the URL.
Run the remaining commands from the repository root. This setup creates a
local configuration with a random signing secret only if `.env` is absent.

> **Use an isolated development machine.** The API and Vite listen on all
> interfaces, Compose publishes database ports, and an empty database gets
> a development administrator. Keep this stack off public networks.

```powershell
if (-not (Test-Path -LiteralPath .env)) {
    node -e "
        const fs = require('node:fs')
        const key = require('node:crypto').randomBytes(32).toString('hex')
        const template = fs.readFileSync('.env.example', 'utf8')
        const config = template.replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=' + key)
        fs.writeFileSync('.env', config, { flag: 'wx' })
    "
}
npm --prefix frontend ci
```

Review the ignored root `.env` before starting the API. Use the
[template](.env.example) for names and [backend configuration](backend/src/config.rs)
for defaults. Leave Stripe and external email delivery unconfigured for this walkthrough.

| Setting | What to check locally |
| --- | --- |
| `DATABASE_URL` | Required. Point it at the local `cms_dev` database on port `5432`. Startup applies migrations automatically. |
| `REDIS_URL` | Use the local Redis instance on port `6379`. Readiness checks both data services. |
| `JWT_SECRET` | Required. For an existing file, check that it contains a private, randomly generated value of at least 32 ASCII characters. |
| `PORT` | The API listens on `8080` by default. |
| `CORS_ORIGIN`, `APP_BASE_URL` | Match the UI origin, normally `http://localhost:5173`. |
| `UPLOAD_DIR` | The default `./uploads` must be writable and persists separately from the database. |
| `VITE_API_URL` | The browser uses `http://localhost:8080` by default. Set an override in the frontend terminal before starting Vite. |

The frontend runs from `frontend/`. Editing only the root `.env` will not
change Vite's API URL. For example, if you set the backend `PORT` to `8081`,
set `$env:VITE_API_URL = "http://localhost:8081"` in the frontend terminal and
restart Vite. Keep secrets out of all `VITE_*` variables.

### 2. Start the services

**Terminal 1** starts PostgreSQL, Redis and pgAdmin in the background.

```powershell
npm run dev:infra
docker compose ps
```

Wait until `postgres` and `redis` report `healthy`. The root `npm run dev`
command also starts only infrastructure, in the foreground.

**Terminal 2** starts the API. Leave it running.

```powershell
npm run dev:backend
```

The first build can take several minutes. On startup the backend runs
[embedded SQLx migrations](backend/migrations/) and, if `users` is empty,
creates a development administrator in the `default` organization. You do
not need the SQLx CLI or a manual sample-data import.

**Terminal 3** starts the admin UI. Leave it running.

```powershell
npm run dev:frontend
```

### 3. Check the API and sign in

Back in **Terminal 1**, check the running API. Adjust the port if necessary.

```powershell
$api = "http://localhost:8080"
Invoke-RestMethod "$api/health"
(Invoke-RestMethod "$api/ready").checks
```

Expect `status = ok` and version `3.0.0` from `/health`. A ready instance
returns HTTP 200 from `/ready` with `ok = true` for both `postgres` and `redis`.

Open [the login screen](http://localhost:5173/login). On a fresh, isolated
database, the prefilled development account matches the seeded administrator.
Choose **Login** and then **Enter admin**. On an existing database, use your
own account. Restarting the backend does not reset existing users.

The dashboard opens after sign-in. Use the language selector to switch
between English and Persian. The walkthrough uses the English button labels.

### Local endpoints

| Service | URL |
| --- | --- |
| Admin UI | `http://localhost:5173` |
| API | `http://localhost:8080` |
| Liveness | `http://localhost:8080/health` |
| Readiness | `http://localhost:8080/ready` |
| Generated OpenAPI document | `http://localhost:8080/openapi.json` |
| pgAdmin | `http://localhost:5050` |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |

## Publish Your First Entry

Use the active `default` organization and an **owner**, **admin** or
**editor** membership. These roles can create content types and publish.
Registering another account after bootstrap gives it the author role, which
can save and submit drafts.

1. Open **Content Types** (`/content-types`). Create **Article** with the
   type slug `article` and one required text field named `title`. Choose
   **Save schema**. If that slug already exists, use a fresh slug and adjust
   the request below.
2. Open **Entries** (`/entries`), choose **Article**, enter `Hello Zinhar`
   in **Title** and choose **Save entry**. The new row is a draft.
3. In that row, choose **Submit**. When the status changes to pending review,
   choose **Publish**. Confirm that the row is marked **Published**.
4. Read the published entry from the public Delivery API in Terminal 1.

```powershell
$api = "http://localhost:8080"
$content = "$api/api/v1/content/article"
$result = Invoke-RestMethod $content
$entry = $result.data |
    Where-Object { $_.data.title -eq "Hello Zinhar" } |
    Select-Object -First 1
if (-not $entry) { throw "Check the organization, type slug and publication status." }
Invoke-RestMethod "$content/$($entry.id)" | ConvertTo-Json -Depth 8
```

The detail response should include `type_slug` set to `article`, the saved
title under `data.title`, an `id` and a `published_at` timestamp. The example
uses the returned UUID because the schema has no entry-level `slug` field.

To try the visual builder, open **Pages** (`/pages`), choose **New**, set
a title and the slug `hello-zinhar`, then choose **Save page**. Use
**Submit** and **Publish** on the saved row. Read the resulting layout at
`GET /api/v1/pages/hello-zinhar` in the `page_json` field.

### How requests are scoped

| Client | Request | Scope |
| --- | --- | --- |
| Public site | `GET /api/v1/content/{type_slug}/{id_or_slug}` | Published entry by UUID or the value of `data.slug` |
| Public site | `GET /api/v1/pages/{slug}` | Published page by page slug |
| Admin UI | Tenant routes such as `/api/marketplace/installations` | Bearer access token and `X-Organization-Id` for the active membership |

The [Delivery API](backend/src/routes/delivery.rs) currently reads the active
organization with slug `default`. Changing workspaces in the admin does not
change the organization used by these public endpoints. See the
[API guide](docs/API.md) for route groups and the generated
[OpenAPI JSON](http://localhost:8080/openapi.json) for registered schemas.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Compose cannot start a service | Check that Docker is running and ports `5432`, `6379` and `5050` are available. Inspect `docker compose ps`. |
| Backend exits during configuration or migration | Check the first error in Terminal 2, the target database and the length of `JWT_SECRET`. Keep the existing volume intact. |
| `/health` works but `/ready` returns 503 | Inspect `docker compose logs --tail 50 postgres redis` and compare the two connection URLs with the running services. |
| Browser requests fail while PowerShell works | Compare the address Vite printed with `CORS_ORIGIN`, including port and hostname. Check the frontend's `VITE_API_URL` and restart the affected process. |
| A write returns 403 | Check the selected organization and your membership role. Authors can submit an entry for review but need a publisher to publish it. |
| The public result is empty | Check the `default` organization, type slug, publication status and list pagination. Drafts are excluded. |

### Stop and resume

Press `Ctrl+C` in Terminals 2 and 3. Stop the local containers from Terminal 1
while preserving the named volumes.

```powershell
docker compose stop
```

To resume, repeat [Start the services](#2-start-the-services). For additional
configuration and recovery guidance, see the
[Local Environment Guide](okf/development/local-environment.md) and
[Troubleshooting Guide](okf/operations/troubleshooting.md).

## Validation

Run checks from the repository root. Start the local data services for
environment-dependent tests and install frontend dependencies first.
The version check compares eight sources across both applications.

```powershell
npm run check:version
```

Run the backend formatting, lint and test commands used by CI.

```powershell
cargo fmt --manifest-path backend/Cargo.toml --check
cargo clippy --manifest-path backend/Cargo.toml --all-targets --all-features -- -D warnings
npm run test:backend
```

Run the frontend checks in CI order. The audit needs registry access.

```powershell
npm run audit:frontend
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm run test:frontend
npm run build:frontend
```

See the [Command Catalog](okf/development/commands.md),
[Testing Workflow](okf/development/testing-workflow.md), and
[CI Architecture](okf/delivery/ci-architecture.md) for command provenance and
known limitations.

## Marketplace Creator Tooling

Validate and package the tracked Component Pack sample locally. The CLI
writes a ZIP under `marketplace-dist/` and reports its SHA-256 digest.

```powershell
npm run marketplace -- validate docs/marketplace-samples/component-pack
npm run marketplace -- pack docs/marketplace-samples/component-pack
```

The CLI can also submit a package to an authenticated Marketplace API. Submission
is an external mutation and requires an approved creator/listing context. See
the [Marketplace Creator Guide](docs/MARKETPLACE_CREATOR_GUIDE.md).

## V3 Release Readiness

Run the Phase 15 Marketplace tests and frontend lint locally. The explicit
`-SkipApiSmoke` switch keeps the script offline from any configured API.

```powershell
./scripts/marketplace-phase15-ga-check.ps1 -ReportOnly -SkipFrontendBuild -SkipApiSmoke
```

Inspect `failed_checks` in the JSON report. With `-ReportOnly` the script can
return a successful exit code even when checks fail. This invocation skips
the frontend build and all target-environment checks.

The [source release](https://github.com/sasanzare/ZinharCMS/releases/tag/v3.0.0)
provides GitHub source archives. Binaries, container images and hosting are
outside its scope. The [release process](okf/delivery/release-process.md)
records the checks for publishing source.

A future production deployment additionally requires a safe target environment,
explicit authorization, organization and authentication context, reviewed beta
evidence, assigned support/release/rollback owners, healthy `/health` and
`/ready` responses, and resolution or approval of reported exceptions.

The repository contains production-like container build definitions, but it
does not define a production provider, deployment workflow, environment
promotion system, automatic backup/restore process, or application
metrics/alerting integration. Do not infer those guarantees from
`docker-compose.prod.yml`.

## Marketplace Runtime Boundaries

- Uploaded Marketplace package code is never executed.
- Component Packs, Design Templates, and public Plugin Hooks use host-owned
  adapters and policy checks.
- Only reviewed, approved, compatible, and safe product versions are eligible
  for catalog/install flows.
- Automated payout transfers are not implemented.
- Partial Marketplace refunds are not supported.
- External critical-report notification delivery is deferred; persisted
  internal notifications and moderation queues remain authoritative.
- Runtime execution telemetry, warehouse export, and anomaly alerting are not
  implemented.

These boundaries are part of the release contract. See the
[Marketplace Scope](docs/V3_MARKETPLACE_SCOPE.md),
[Product Taxonomy](docs/V3_PRODUCT_TAXONOMY.md), and
[Marketplace Policy](docs/V3_MARKETPLACE_POLICY.md).

## Documentation

| Topic | Document |
| --- | --- |
| API routes and contracts | [API Guide](docs/API.md) |
| System architecture | [Architecture Guide](docs/ARCHITECTURE.md) |
| Localization and RTL | [Internationalization Guide](docs/I18N.md) |
| V3 scope | [Marketplace Scope](docs/V3_MARKETPLACE_SCOPE.md) |
| V3 domain model | [Marketplace Domain Model](docs/V3_MARKETPLACE_DOMAIN_MODEL.md) |
| Package manifest | [Manifest Schema](docs/V3_MARKETPLACE_MANIFEST_SCHEMA.md) |
| Package storage | [Package Storage](docs/V3_PACKAGE_STORAGE.md) |
| Creator workflow | [Marketplace Creator Guide](docs/MARKETPLACE_CREATOR_GUIDE.md) |
| Review and moderation | [Marketplace Policy](docs/V3_MARKETPLACE_POLICY.md) |
| GA criteria | [Phase 15](docs/V3_PHASE_FIFTEEN.md) |
| Release notes | [V3 Marketplace Release Notes](docs/V3_MARKETPLACE_RELEASE_NOTES.md) |
| Operations | [Marketplace Operations Runbook](docs/V3_MARKETPLACE_OPERATIONS_RUNBOOK.md) |
| Complete knowledge base | [Open Knowledge Format](okf/README.md) |
| Repository navigation | [OKF Navigation Guide](okf/project/navigation-guide.md) |
| Final documentation status | [OKF Completion Report](okf/maintenance/final-completion-report.md) |

Historical implementation records remain under `docs/`. Current source code,
configuration, migrations, and tests take precedence when historical phase
documents conflict with implementation.

## Repository Layout

| Path | Purpose |
| --- | --- |
| `backend/` | Rust API, services, middleware, migrations, tests, and container builds |
| `frontend/` | React administration application, tests, and frontend container build |
| `docs/` | Product, API, architecture, Marketplace, release, and runbook documents |
| `docs/diagrams/` | Evidence-linked Mermaid architecture diagrams |
| `docs/marketplace-samples/` | Creator tooling sample packages |
| `scripts/` | Marketplace CLI, smoke checks, and release-readiness scripts |
| `okf/` | Structured, indexed, evidence-based repository knowledge |
| `okf-bootstrap/` | Original OKF inventory and planning analysis |
| `.github/workflows/` | Backend and frontend CI definitions |

Generated and dependency directories such as `backend/target`,
`frontend/node_modules`, `frontend/dist`, and `marketplace-dist` are not source
of truth.

## License

ZinharCMS is licensed under the GNU General Public License version 3 only
(`GPL-3.0-only`). See [LICENSE](LICENSE) for the complete license terms.

## Security and Project Governance

- Never commit `.env` files, credentials, tokens, private keys, or production
  data.
- Review [Security Architecture](okf/security/README.md) and
  [Secrets and Configuration](okf/security/secrets-and-configuration.md) before
  changing authentication, authorization, tenant isolation, or secret handling.
- No repository-wide `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, or
  ownership policy is currently tracked.
- Do not infer a vulnerability disclosure channel until the project owner
  publishes a security policy.
