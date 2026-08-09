# Phase 8 Owner Decision Package

**Status:** OPEN decision boundary; no owner answer is assumed
**Date:** 2026-08-08
**Source HEAD:** `b5329f3559822102168980a689203df71e1e0f01`
**Target blockers:** TARGET-002, TARGET-004, TARGET-026, TARGET-043,
TARGET-044, TARGET-046, TARGET-048
**Machine-readable companion:** [PHASE_08_OWNER_DECISION_MANIFEST.json](PHASE_08_OWNER_DECISION_MANIFEST.json)

This is the human-facing decision packet for the seven owner-blocked target
Concepts. It separates repository facts from owner, legal, business,
operations, provider, and deployed-environment evidence. A decision remains
open until the stated evidence is recorded; a preference without supporting
authority is not enough to make a target buildable.

## Summary

| Measure | Result |
| --- | ---: |
| Open NOC records | 17 (`NOC-01` through `NOC-15`, `NOC-17`, `NOC-18`) |
| Carried UNKNOWN labels | 15 (`U-01` through `U-15`) |
| Open UNKNOWN labels | 14 (`U-10` is resolved by NOC-16) |
| NOC-derived atomic decisions | 24 |
| Additional migration-governance decision | 1 (`GOV-08-CUTOVER`) |
| Open decision records | 25 |
| Repository-resolved owner records | 1 (`NOC-16` / `U-10`, historical license decision) |
| Cutover-blocking target areas | 4 (`TARGET-026`, `TARGET-043`, `TARGET-044`, `TARGET-048`) |
| Nonblocking-but-incomplete target areas | 3 (`TARGET-002`, `TARGET-004`, `TARGET-046`) |

The target-level classification is recorded in
[PHASE_08_CUTOVER_READINESS.md](PHASE_08_CUTOVER_READINESS.md). The fact that
some decisions are nonblocking for structural parsing does not authorize an
incomplete canonical bundle.

## Blocked target inventory

| Target | Responsibility | Related NOCs / UNKNOWNs | Repository resolution | Classification |
| --- | --- | --- | --- | --- |
| TARGET-002 | Owner-approved product terminology and canonical labels. | NOC-18; U-12 is not a terminology answer. | Not resolved; code/UI frequency is not owner approval. | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-004 | Canonical-document ownership, review, retirement, and handoff rules. | NOC-13, NOC-15; U-12, U-15. | Not resolved; filenames, Git history, and current instructions do not assign durable owners. | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-026 | Retention, deletion, privacy, residency, audit, legal hold, billing, and artifact lifecycle policy. | NOC-05; U-07. | Not resolved; schema and cleanup mechanics do not establish legal/product policy. | CUTOVER_BLOCKING |
| TARGET-043 | Production environments, promotion, rollback, backup, restore, RPO, and RTO. | NOC-03, NOC-06; U-01, U-02, U-04, U-06. | Not resolved; local/reference Compose and CI do not prove deployed production facts. | CUTOVER_BLOCKING |
| TARGET-044 | Production observability, SLOs, alerts, dashboards, on-call, and escalation. | NOC-04, NOC-15; U-03, U-13, U-14, U-15. | Not resolved; source tracing and health/readiness routes do not establish a production system or owner map. | CUTOVER_BLOCKING |
| TARGET-046 | Branch, review, required-check, migration, documentation, and change-validation policy. | NOC-14, NOC-15; U-09, U-12. | Not resolved; CI and recent Git patterns are evidence of configured checks, not an owner-approved contribution contract. | CUTOVER_NONBLOCKING_BUT_INCOMPLETE |
| TARGET-048 | Controlled decision-debt Concept for all open NOCs, UNKNOWNs, affected Concepts, and accepted resolution evidence. | NOC-01 through NOC-15, NOC-17, NOC-18; U-01 through U-15, with U-10 resolved. | Not built; the Phase 8 packet is the external resolution boundary and does not replace the target Concept. | CUTOVER_BLOCKING |

## Answer rules

- Do not answer a production-fact question with a repository configuration
  file, local Compose file, example environment file, or aspiration.
- Do not answer an owner, legal, or business-policy question with a foreign key,
  role check, current implementation behavior, or usage frequency.
- Every accepted answer needs an accountable source, effective scope/date, and
  enough evidence for a future Concept to cite it.
- A target may move to construction only after its evidence requirements and
  post-decision build recipe are satisfied.

## Open atomic decisions

### NOC-01 — Public organization selection

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/public-delivery.md`, `/api/public-delivery-and-webhooks-contract.md`,
  and `/security/tenant-isolation.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Which production rule selects the public
  organization: the current default slug, request host/custom domain, route
  parameter, or another explicit mapping?
- **Why unresolved:** The repository demonstrates current default-organization
  behavior but not product intent or the deployed routing policy.
- **Known current facts:** Current Concepts describe the observed repository
  behavior and explicitly do not claim production custom-domain routing.
- **Unknowns:** U-08, and any deployed ingress mapping.
- **Who/what must answer:** Product/project owner, with deployment evidence if
  the answer depends on an ingress or domain provider.
- **Accepted evidence:** Approved routing policy plus the selected production
  configuration and tests or a verified deployment manifest.
- **Allowed answer shape:** One selected routing rule, explicit exclusions,
  domain-verification dependency, effective date, and authoritative owner.
- **Impact if unresolved:** TARGET-048 remains open; current delivery Concepts
  retain their observed-behavior boundary.
- **Post-decision build action:** Build TARGET-048's NOC-01 section, update
  affected delivery/tenant Concepts, add route/configuration evidence, and
  revalidate cross-tenant/public links.

### NOC-02A — Production storage topology

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/media-and-file-storage.md`, `/security/storage-and-file-security.md`,
  and `/operations/local-and-reference-topology.md`.
- **Category:** EXTERNAL_PROVIDER_DECISION_REQUIRED.
- **Question requiring resolution:** What production storage serves CMS media
  and Marketplace artifacts: instance-local filesystem, shared filesystem,
  object storage, CDN-backed storage, or a named alternative?
- **Why unresolved:** The repository contains local/reference filesystem
  behavior, not production provider configuration or durability evidence.
- **Known current facts:** The application owns local/reference paths and
  database lifecycle state; Phase 7 explicitly excludes a production provider.
- **Unknowns:** U-05 and the actual deployed storage/provider boundary.
- **Who/what must answer:** Operations/platform owner and the selected storage
  provider configuration.
- **Accepted evidence:** Approved storage architecture, deployment manifest or
  provider configuration, durability/backup boundary, and asset migration plan.
- **Allowed answer shape:** One topology per environment, asset classes,
  durability/availability boundary, provider, and owner.
- **Impact if unresolved:** TARGET-048 remains open and TARGET-043/TARGET-044
  cannot claim storage-backed recovery or monitoring.
- **Post-decision build action:** Build the storage subsection of TARGET-048,
  update media/security/operations Concepts, and verify authorization and
  backup references against the selected provider.

### NOC-02B — Asset access classification

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/media-and-file-storage.md`, `/domain/public-delivery.md`, and
  `/security/storage-and-file-security.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Which media and Marketplace assets are
  public, authenticated, tenant-scoped, creator-only, reviewer-only, or
  otherwise restricted, and which delivery mechanism is authoritative?
- **Why unresolved:** Current route behavior is an implementation boundary,
  not a complete product authorization policy for every production asset.
- **Known current facts:** Phase 7 distinguishes verified public raster media
  from authenticated private downloads and keeps production CDN/provider
  behavior unresolved.
- **Unknowns:** U-05 and the owner-approved asset classification.
- **Who/what must answer:** Product/security owner, with platform configuration
  where delivery is provider-managed.
- **Accepted evidence:** Asset-classification policy, authorization matrix,
  route/provider configuration, and tests for each class.
- **Allowed answer shape:** A finite asset-class table with audience,
  authorization, caching, disposition, and owner for each class.
- **Impact if unresolved:** TARGET-048 remains open; no current Concept may
  describe an unverified production public/private promise.
- **Post-decision build action:** Build the policy section, update media and
  security links, and run the asset access regression matrix.

### NOC-03A — Deployed database and storage recovery mechanism

- **Affected target(s):** TARGET-026, TARGET-043, TARGET-048; current
  dependencies include `/database/schema-and-migrations.md` and
  `/operations/local-and-reference-topology.md`.
- **Category:** PRODUCTION_FACT_REQUIRED.
- **Question requiring resolution:** What actual production backup and restore
  mechanism covers PostgreSQL and stored files, and what deployed migration
  state and schema-drift evidence accompany it?
- **Why unresolved:** Repository migrations and local/reference Compose cannot
  prove the applied production schema or an operational restore system.
- **Known current facts:** SQLx migrations run from the application boundary;
  Phase 7 documents that applied production state, backup, and restore are not
  verified.
- **Unknowns:** U-02, U-04, and the provider/environment in U-01/U-05.
- **Who/what must answer:** Operations/database owner and the deployed
  environment or provider evidence.
- **Accepted evidence:** Environment inventory, applied migration record,
  backup configuration, restore runbook, and a dated successful restore test.
- **Allowed answer shape:** Environment-by-environment mechanism, scope,
  applied migration, restore owner, and evidence date.
- **Impact if unresolved:** TARGET-043 and its recovery claims remain blocked;
  TARGET-026 cannot state lifecycle durability or deletion safety.
- **Post-decision build action:** Build only after production evidence is
  independently checked; link the exact runbook/configuration and revalidate
  schema and recovery wording.

### NOC-03B — Recovery objectives and retention

- **Affected target(s):** TARGET-026, TARGET-043, TARGET-048.
- **Category:** LEGAL_OR_RETENTION_DECISION_REQUIRED.
- **Question requiring resolution:** What backup schedule, retention period,
  RPO, RTO, restore-test cadence, and legal/operational retention boundary
  apply to PostgreSQL and stored files?
- **Why unresolved:** No repository artifact chooses the required business,
  legal, or service-level objectives.
- **Known current facts:** The repository has migration and file lifecycle
  mechanics but no authoritative production recovery guarantee.
- **Unknowns:** U-04, plus any legal retention dependency in U-07.
- **Who/what must answer:** Product/legal/security owner for retention and
  operations/database owner for RPO/RTO and drills.
- **Accepted evidence:** Approved policy, service objectives, retention
  schedule, legal-hold rule, owner, and dated restore-test evidence.
- **Allowed answer shape:** Numeric/objective values or explicit `not defined`
  for each dimension, with scope, exceptions, and review trigger.
- **Impact if unresolved:** TARGET-026 and TARGET-043 remain cutover-blocking.
- **Post-decision build action:** Build the lifecycle/recovery Concepts only
  from the approved policy and verified operational evidence.

### NOC-04A — Production observability platform

- **Affected target(s):** TARGET-044, TARGET-048; current dependencies include
  `/operations/local-and-reference-topology.md` and
  `/security/security-posture-and-risks.md`.
- **Category:** PRODUCTION_FACT_REQUIRED.
- **Question requiring resolution:** Which production logs, metrics, traces,
  dashboards, collectors, and alert integrations are actually deployed and
  authoritative?
- **Why unresolved:** Source tracing and readiness routes do not establish a
  production monitoring platform.
- **Known current facts:** The repository exposes code-level logging/tracing
  and health/readiness behavior; no production collector or dashboard is
  evidenced.
- **Unknowns:** U-03, U-13, U-14.
- **Who/what must answer:** Operations/platform owner with deployed monitoring
  configuration.
- **Accepted evidence:** Provider/configuration export, dashboard/alert
  inventory, retention boundary, and a verified signal path.
- **Allowed answer shape:** Named platform and signal classes per environment;
  explicitly mark absent signals rather than inventing them.
- **Impact if unresolved:** TARGET-044 remains cutover-blocking.
- **Post-decision build action:** Build the platform fact section, link current
  instrumentation only where evidenced, and validate alert ownership.

### NOC-04B — SLO, alert, and support operating model

- **Affected target(s):** TARGET-044, TARGET-048.
- **Category:** OPERATIONS_DECISION_REQUIRED.
- **Question requiring resolution:** What SLOs, alert thresholds, dashboard
  ownership, on-call schedule, escalation path, and incident evidence are
  authoritative for ZinharCMS?
- **Why unresolved:** A technical signal is not an SLO or an accountable
  response model.
- **Known current facts:** Repository health/readiness and business/security
  signals exist only at the implementation boundary.
- **Unknowns:** U-03, U-13, U-15.
- **Who/what must answer:** Operations owner and support/security leadership.
- **Accepted evidence:** Approved SLO/SLA document, alert rules, named roster,
  escalation runbook, and a tested notification path.
- **Allowed answer shape:** Service, objective, measurement window, alert,
  response role, escalation, and review cadence.
- **Impact if unresolved:** TARGET-044 remains cutover-blocking.
- **Post-decision build action:** Build the support Concept from the approved
  operating model and link only verified platform signals.

### NOC-05 — Legal and data-lifecycle policy

- **Affected target(s):** TARGET-026, TARGET-048; current dependencies include
  `/database/entities-and-relationships.md`,
  `/security/storage-and-file-security.md`, and `/domain/marketplace.md`.
- **Category:** LEGAL_OR_RETENTION_DECISION_REQUIRED.
- **Question requiring resolution:** Which privacy, residency, audit-log,
  security-log, artifact, billing, and user-data retention/deletion/legal-hold
  requirements apply?
- **Why unresolved:** Code and schema show mechanisms but cannot choose legal or
  product obligations.
- **Known current facts:** Database rows, file/artifact states, audit-related
  structures, and cleanup paths are repository-visible; policy periods and
  legal holds are not.
- **Unknowns:** U-07 and the retention portion of U-04.
- **Who/what must answer:** Project/legal/security owner, with applicable
  jurisdiction or contract evidence.
- **Accepted evidence:** Approved retention schedule, privacy/residency rule,
  deletion/legal-hold procedure, audit owner, and policy effective date.
- **Allowed answer shape:** Data class, region, retention, deletion trigger,
  hold exception, and responsible owner.
- **Impact if unresolved:** TARGET-026 remains cutover-blocking; current
  Concepts must retain policy limits.
- **Post-decision build action:** Build TARGET-026 and update affected data,
  security, Marketplace, and cleanup references together.

### NOC-06A — Environment and promotion workflow

- **Affected target(s):** TARGET-043, TARGET-048; current dependencies include
  `/operations/local-and-reference-topology.md` and
  `/operations/ci-and-release-gates.md`.
- **Category:** PRODUCTION_FACT_REQUIRED.
- **Question requiring resolution:** What environments exist, which deployment
  mechanism is used, and what promotion gates are actually enforced?
- **Why unresolved:** CI and production-like Compose stop short of a deployed
  environment contract.
- **Known current facts:** Local/reference Compose, Dockerfiles, and CI checks
  are documented; no live provider, promotion workflow, or approval evidence is
  tracked.
- **Unknowns:** U-01, U-02, U-06, U-13.
- **Who/what must answer:** DevOps/platform owner with deployed manifests and
  release records.
- **Accepted evidence:** Environment matrix, deployment/promotion workflow,
  approval gates, release record, and applied migration evidence.
- **Allowed answer shape:** Environment name, purpose, provider, promotion
  trigger, gate, approver, and rollback boundary.
- **Impact if unresolved:** TARGET-043 remains cutover-blocking.
- **Post-decision build action:** Build only from verified environment evidence;
  keep local/reference topology explicitly separate.

### NOC-06B — Rollback, cadence, and release authority

- **Affected target(s):** TARGET-043, TARGET-048.
- **Category:** OPERATIONS_DECISION_REQUIRED.
- **Question requiring resolution:** What rollback method, release cadence,
  incident authority, and release owner govern production changes?
- **Why unresolved:** The repository contains source-release gates and
  conditional runbooks, not a selected production operating model.
- **Known current facts:** Git can provide a reviewed revert; no production
  release authority or rollback runbook is verified.
- **Unknowns:** U-06 and U-15.
- **Who/what must answer:** Release/operations owner.
- **Accepted evidence:** Approved release runbook, owner map, rollback test,
  cadence, and incident decision record.
- **Allowed answer shape:** Cadence, release authority, rollback trigger,
  mechanism, data-recovery dependency, and escalation owner.
- **Impact if unresolved:** TARGET-043 remains cutover-blocking.
- **Post-decision build action:** Build recovery/release sections only after
  verifying the runbook against deployed systems.

### NOC-07 — Supported toolchain and platform matrix

- **Affected target(s):** TARGET-048; current dependencies include
  `/development/development-and-testing.md` and
  `/frontend/frontend-quality-and-testing.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Which Rust, Node, package-manager,
  database, Redis, browser, and operating-system versions are officially
  supported?
- **Why unresolved:** Manifests and CI show configured versions, not a support
  promise or lifecycle policy.
- **Known current facts:** Current configured prerequisites and CI boundaries
  are documented without claiming support guarantees.
- **Unknowns:** U-09.
- **Who/what must answer:** Maintainer/project owner with engineering policy.
- **Accepted evidence:** Published support matrix and update/EOL policy,
  aligned with CI and deployment images.
- **Allowed answer shape:** Component, supported versions/ranges, end-of-life
  treatment, and validation gate.
- **Impact if unresolved:** TARGET-048 remains open; current development
  Concepts retain configured-versus-supported caveats.
- **Post-decision build action:** Build the NOC section and update development,
  frontend, and operations Concepts as one consistency change.

### NOC-08 — API compatibility and lifecycle policy

- **Affected target(s):** TARGET-048; current dependencies include
  `/api/api-contract-overview.md`, `/api/route-surface.md`, and
  `/api/public-delivery-and-webhooks-contract.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** What compatibility, versioning,
  deprecation, and support-window policy applies to administrative, public,
  WebSocket, and webhook contracts?
- **Why unresolved:** Route prefixes and current contracts are implementation
  history, not a consumer promise.
- **Known current facts:** The route surface and OpenAPI boundary are
  reconstructed; no owner-approved compatibility window is recorded.
- **Unknowns:** The NOC-08 policy itself; no repository evidence can substitute
  for it.
- **Who/what must answer:** Product/API owner.
- **Accepted evidence:** Versioning policy, deprecation rules, support window,
  migration notice process, and contract tests.
- **Allowed answer shape:** Contract family, version rule, compatibility
  guarantee, deprecation period, and owner.
- **Impact if unresolved:** TARGET-048 remains open; route Concepts cannot
  promise client support beyond observed behavior.
- **Post-decision build action:** Build the policy section and update API
  Concepts with the selected contract guarantees.

### NOC-09 — Side-effect failure guarantees

- **Affected target(s):** TARGET-048; current dependencies include
  `/architecture/integrations-and-side-effects.md`,
  `/domain/marketplace.md`, and `/api/public-delivery-and-webhooks-contract.md`.
- **Category:** BUSINESS_RULE_REQUIRED.
- **Question requiring resolution:** After a database mutation succeeds but
  cache invalidation, webhook delivery, file cleanup, email, or provider work
  fails, what retry, compensation, idempotency, and user-visible outcome is
  required?
- **Why unresolved:** Current code shows heterogeneous transaction/task
  boundaries but cannot choose the desired product guarantee.
- **Known current facts:** Existing Concepts describe observed side-effect
  boundaries and avoid claiming uniform atomicity.
- **Unknowns:** Product failure semantics, retry ownership, and provider
  behavior.
- **Who/what must answer:** Backend/domain/product owner, with provider
  contracts where applicable.
- **Accepted evidence:** Approved failure matrix, retry/compensation design,
  idempotency rules, tests, and user-facing error contract.
- **Allowed answer shape:** Operation, failure point, retry owner, compensation,
  idempotency key, and client result.
- **Impact if unresolved:** TARGET-048 remains open; current Concepts retain
  explicit partial-failure limits.
- **Post-decision build action:** Update architecture/API/domain Concepts in one
  consistency pass and add only evidence-backed guarantees.

### NOC-10A — Marketplace runtime and lifecycle scope

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/marketplace.md`, `/domain/marketplace-runtime-and-safety-boundary.md`,
  and `/domain/extensibility-and-built-in-plugins.md`.
- **Category:** BUSINESS_RULE_REQUIRED.
- **Question requiring resolution:** Are external package-code execution,
  moderation appeals/restoration, artifact cleanup automation, or other
  Marketplace runtime capabilities in scope, planned, or excluded?
- **Why unresolved:** Current code proves implemented safety boundaries, not
  future roadmap commitments.
- **Known current facts:** Uploaded package code is not executed by the current
  application; current review/install/runtime boundaries are documented.
- **Unknowns:** Product roadmap and security scope for unimplemented
  capabilities.
- **Who/what must answer:** Marketplace/product/security owner.
- **Accepted evidence:** Approved scope matrix, threat model, roadmap status,
  and any authorized implementation/operation contract.
- **Allowed answer shape:** Capability, `implemented/planned/excluded`, owner,
  security condition, and review trigger.
- **Impact if unresolved:** TARGET-048 remains open; current Marketplace
  Concepts must not imply future execution or appeal support.
- **Post-decision build action:** Build only the resolved scope sections and
  update Marketplace/runtime indexes and links.

### NOC-10B — Marketplace finance and settlement policy

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/marketplace.md`, `/domain/billing-and-quotas.md`, and
  `/api/marketplace-and-extension-contracts.md`.
- **Category:** BUSINESS_RULE_REQUIRED.
- **Question requiring resolution:** What policy governs refunds, disputes,
  tax, transfers, payout settlement, creator obligations, and any provider
  dependency?
- **Why unresolved:** Existing finance mechanisms do not establish roadmap,
  contractual, tax, or provider policy.
- **Known current facts:** The repository documents implemented one-time
  purchase/entitlement and revenue-ledger boundaries with explicit limits.
- **Unknowns:** NOC-10 finance scope, tax/legal rules, and provider settlement.
- **Who/what must answer:** Marketplace/business/finance owner and external
  provider where applicable.
- **Accepted evidence:** Approved finance policy, provider contract/configuration,
  refund/dispute/tax matrix, and accounting owner.
- **Allowed answer shape:** Capability and jurisdiction, included/excluded
  behaviors, provider, timing, owner, and audit record.
- **Impact if unresolved:** TARGET-048 remains open; no current Concept may
  imply unsupported payout, tax, or refund guarantees.
- **Post-decision build action:** Build the finance decision section and update
  Marketplace/API/billing Concepts consistently.

### NOC-11 — Organization-domain verification lifecycle

- **Affected target(s):** TARGET-048; current dependencies include
  `/security/tenant-isolation.md`, `/domain/public-delivery.md`, and
  `/api/public-delivery-and-webhooks-contract.md`.
- **Category:** EXTERNAL_PROVIDER_DECISION_REQUIRED.
- **Question requiring resolution:** What provider/process verifies organization
  domains, and how do renewal, failure, and verification state affect routing?
- **Why unresolved:** Schema and routes do not establish a complete production
  verification lifecycle.
- **Known current facts:** Domain records and current route boundaries are
  repository-visible; live provider and routing effect are not.
- **Unknowns:** U-08 and the provider/process in NOC-11.
- **Who/what must answer:** Project/backend owner with the domain provider or
  operations configuration.
- **Accepted evidence:** Verification protocol, provider configuration,
  renewal/failure state machine, routing tests, and owner.
- **Allowed answer shape:** Provider, challenge, states, renewal period,
  failure behavior, routing effect, and evidence source.
- **Impact if unresolved:** TARGET-048 remains open; public routing remains an
  observed implementation boundary only.
- **Post-decision build action:** Build the decision section and update routing
  Concepts only after provider evidence is verified.

### NOC-12A — Content, workflow, and builder evolution

- **Affected target(s):** TARGET-048; current dependencies include
  `/domain/content-and-editorial-workflow.md` and
  `/domain/page-builder-and-preview.md`.
- **Category:** BUSINESS_RULE_REQUIRED.
- **Question requiring resolution:** What long-term policy governs content-schema
  evolution, workflow meaning, page-component compatibility, and migration of
  existing content?
- **Why unresolved:** Current mechanics do not choose future compatibility or
  product semantics.
- **Known current facts:** Current schema, editorial, page-builder, and preview
  behavior is documented as implementation evidence.
- **Unknowns:** Evolution rules, compatibility promise, and owner authority.
- **Who/what must answer:** Product/content/backend owner.
- **Accepted evidence:** Approved evolution policy, compatibility matrix,
  migration obligations, and tests.
- **Allowed answer shape:** Artifact, versioning rule, compatibility window,
  migration path, and owner.
- **Impact if unresolved:** TARGET-048 remains open; current workflow Concepts
  retain implementation-only wording.
- **Post-decision build action:** Build the policy section and update affected
  domain/API/frontend links.

### NOC-12B — Frontend session, accessibility, and decomposition policy

- **Affected target(s):** TARGET-048; current dependencies include
  `/frontend/admin-application.md`, `/frontend/frontend-quality-and-testing.md`,
  `/frontend/routing-and-state.md`, and `/api/authentication-and-session-contract.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** What supported-browser, accessibility,
  session-recovery, and frontend-decomposition policy should the project
  promise?
- **Why unresolved:** Source and tests expose current mechanics but not a
  product support or quality commitment.
- **Known current facts:** Frontend scripts/tests and current session projection
  are documented; no owner-approved support matrix is recorded.
- **Unknowns:** NOC-07/NOC-12 policy choices and any formal accessibility target.
- **Who/what must answer:** Project/frontend/backend owner.
- **Accepted evidence:** Published support/accessibility matrix, session
  recovery policy, component ownership/design rules, and corresponding checks.
- **Allowed answer shape:** Browser/support range, accessibility level, recovery
  behavior, decomposition rule, and validation gate.
- **Impact if unresolved:** TARGET-048 remains open; current frontend Concepts
  avoid claiming official support.
- **Post-decision build action:** Build the policy section and update frontend,
  API, and development Concepts together.

### NOC-13 — Canonical documentation governance

- **Affected target(s):** TARGET-004, TARGET-048; current dependencies include
  `/project/repository-and-evidence-map.md` and
  `/development/documentation-maintenance.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Which document is canonical for each
  domain, who owns it, and when are historical/conflicting documents corrected,
  superseded, or archived?
- **Why unresolved:** Git filenames and current instructions do not assign
  durable document authority.
- **Known current facts:** Phase 7 documents an evidence hierarchy and
  maintenance triggers; the owner map and retirement authority are absent.
- **Unknowns:** U-12 and the canonical owner/review roster.
- **Who/what must answer:** Project/documentation owner.
- **Accepted evidence:** Canonical path map, owners/reviewers, retirement
  criteria, review trigger, and approved handoff policy.
- **Allowed answer shape:** Domain, canonical path, owner role, reviewer,
  retirement condition, and escalation.
- **Impact if unresolved:** TARGET-004 and TARGET-048 remain open.
- **Post-decision build action:** Build the governance Concept and update
  maintenance/navigation references without rewriting historical records.

### NOC-14 — Contribution and change-validation policy

- **Affected target(s):** TARGET-046, TARGET-048; current dependencies include
  `/backend/backend-validation.md`, `/frontend/frontend-quality-and-testing.md`,
  and `/development/documentation-maintenance.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** What branch, commit, review, required
  check, coverage, browser-E2E, migration-test, and documentation-update policy
  must contributors follow?
- **Why unresolved:** CI workflows and recent Git history show configured
  checks, not a complete owner-approved contribution contract.
- **Known current facts:** Current backend/frontend checks and documentation
  maintenance expectations are recorded as configured evidence.
- **Unknowns:** U-09, U-12, and policy thresholds/required reviewers.
- **Who/what must answer:** Project/maintainer owner.
- **Accepted evidence:** Published contribution policy, branch protection or
  review configuration, required-check list, and documentation-update rule.
- **Allowed answer shape:** Change class, required review/checks, threshold,
  exception, and enforcement source.
- **Impact if unresolved:** TARGET-046 and TARGET-048 remain open.
- **Post-decision build action:** Build the policy Concept and reconcile it with
  current CI and development Concepts.

### NOC-15A — Module and Marketplace-review ownership

- **Affected target(s):** TARGET-004, TARGET-044, TARGET-046, TARGET-048;
  current dependencies include `/project/project-overview.md`,
  `/domain/marketplace.md`, and `/development/documentation-maintenance.md`.
- **Category:** OWNERSHIP_DECISION_REQUIRED.
- **Question requiring resolution:** Who is accountable for each product
  module, Marketplace review/moderation, security decisions, and final
  documentation approval?
- **Why unresolved:** No CODEOWNERS, team directory, or accountable roster is
  tracked.
- **Known current facts:** Technical module and route boundaries are observable;
  technical boundaries do not identify business or approval ownership.
- **Unknowns:** U-12 and ownership dimensions for modules/review/docs.
- **Who/what must answer:** Project owner with named accountable roles.
- **Accepted evidence:** Versioned owner map or CODEOWNERS-equivalent,
  escalation contacts, and approval scope.
- **Allowed answer shape:** Area, accountable role/person identifier,
  reviewer/backup, escalation, and effective date.
- **Impact if unresolved:** TARGET-004, TARGET-044, TARGET-046, and TARGET-048
  remain open.
- **Post-decision build action:** Build ownership only from explicit supplied
  identifiers; do not infer ownership from database relations or roles.

### NOC-15B — Support, incident, and operations ownership

- **Affected target(s):** TARGET-004, TARGET-044, TARGET-046, TARGET-048.
- **Category:** OWNERSHIP_DECISION_REQUIRED.
- **Question requiring resolution:** Who owns production operations, support,
  security response, incident escalation, and documentation approval, and what
  is the escalation route?
- **Why unresolved:** No support roster, on-call schedule, incident contacts,
  or durable operations owner is tracked.
- **Known current facts:** The repository has health/readiness and security
  mechanisms but no accountable production response model.
- **Unknowns:** U-15, plus ownership portions of U-03/U-06/U-12.
- **Who/what must answer:** Project/operations/security owner.
- **Accepted evidence:** On-call/support roster, escalation runbook, incident
  response policy, and documentation approval ownership.
- **Allowed answer shape:** Service, primary/backup role, response channel,
  severity route, security escalation, and review date.
- **Impact if unresolved:** TARGET-044 remains cutover-blocking and the other
  governance targets remain incomplete.
- **Post-decision build action:** Build support/ownership sections only from a
  versioned roster and verify them against observability records.

### NOC-17 — Generated Marketplace artifact lifecycle

- **Affected target(s):** TARGET-048; current dependencies include
  `/project/source-lineage.md`, `/domain/marketplace.md`, and
  `/development/documentation-maintenance.md`.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Should ignored Marketplace distribution
  archives and generated local samples be retained, reproducibly regenerated,
  or removed after use?
- **Why unresolved:** Ignore rules and local artifacts do not define lifecycle
  intent or provenance obligations.
- **Known current facts:** The repository provides creator tooling and generated
  output boundaries; local generated files are not canonical source knowledge.
- **Unknowns:** U-11 and the owner-approved retention/regeneration policy.
- **Who/what must answer:** Marketplace/maintainer owner.
- **Accepted evidence:** Artifact lifecycle policy, reproducibility command,
  retention period, cleanup owner, and release/archive rule.
- **Allowed answer shape:** Artifact class, retention, regeneration command,
  deletion trigger, and owner.
- **Impact if unresolved:** TARGET-048 remains open; no generated archive is
  promoted to durable provenance.
- **Post-decision build action:** Build the decision section and update source
  lineage/Marketplace maintenance links.

### NOC-18 — Canonical terminology and glossary

- **Affected target(s):** TARGET-002, TARGET-048; current dependencies include
  `/project/project-overview.md` and all user-facing Concepts.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Which product terms and abbreviations are
  preferred where code, UI, and historical documents use alternatives?
- **Why unresolved:** Usage frequency does not establish owner-approved
  terminology.
- **Known current facts:** Current Concepts preserve code/API identifiers where
  needed and do not claim a canonical glossary.
- **Unknowns:** Preferred product labels, abbreviations, and historical aliases.
- **Who/what must answer:** Project/documentation owner.
- **Accepted evidence:** Approved glossary with canonical term, aliases,
  prohibited ambiguity, and review owner.
- **Allowed answer shape:** Term, preferred label, abbreviation, aliases,
  context, and owner.
- **Impact if unresolved:** TARGET-002 and TARGET-048 remain open.
- **Post-decision build action:** Build the glossary and run a terminology
  consistency scan across indexes and Concept descriptions.

### GOV-08-CUTOVER — Incomplete final bundle governance

- **Affected target(s):** TARGET-002, TARGET-004, TARGET-026, TARGET-043,
  TARGET-044, TARGET-046, TARGET-048.
- **Category:** OWNER_POLICY_REQUIRED.
- **Question requiring resolution:** Must canonical cutover wait until all 54
  target Concepts are built and evidenced, or may it proceed with the seven
  explicitly blocked responsibilities omitted and visibly recorded?
- **Why unresolved:** Phase 2 defines a 54-target bundle and an atomic cutover,
  but does not select the owner's tolerance for an intentionally incomplete
  canonical knowledge layer.
- **Known current facts:** Google structural conformance is independent of the
  local 54-target completeness contract; Phase 8 staging is non-canonical and
  the legacy tree is intact.
- **Unknowns:** Governance choice, review/approval authority, and whether any
  omitted target is acceptable for deletion of legacy knowledge.
- **Who/what must answer:** Repository/project owner, after reviewing the
  cutover-risk and rollback implications.
- **Accepted evidence:** Explicit decision record selecting Option A or B,
  owner/date, risk acceptance, navigation/legacy-retention rule, and rollback
  plan.
- **Allowed answer shape:** `A: all 54 required` or `B: explicitly blocked
  targets may be omitted`, with conditions, owner, and review trigger.
- **Impact if unresolved:** Canonical cutover and legacy deletion remain
  blocked regardless of staging structural conformance.
- **Post-decision build action:** Update readiness/status/governance records;
  if B is selected, create only the explicitly authorized incomplete-bundle
  marker after a separate phase review. Phase 8 does not implement either
  option.

## Repository-resolved decision carried forward

`NOC-16` and `U-10` are not open Phase 8 blockers. The repository contains the
root `GPL-3.0-only` license and aligned package metadata, which resolved the
original product/distribution question on 2026-07-25. The original question
remains historical evidence in the bootstrap record and owner register. This
resolution does not resolve any of the seven Phase 8 target responsibilities.

## Accepted-resolution gate

The next phase may construct a blocked target only when its record has:

1. an explicit answer in the allowed shape;
2. an accountable owner or authoritative provider/legal source;
3. the evidence listed above, including deployed-environment evidence where
   required;
4. affected current Concepts and indexes identified for consistency updates;
5. an updated target status and deterministic validation result.

Casual chat, an unpinned note, a local configuration file, or a guessed policy
does not satisfy this gate.
