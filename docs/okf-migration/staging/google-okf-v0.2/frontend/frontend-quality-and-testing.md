---
type: Development Guide
title: Frontend Quality and Testing
description: Configured React/Vite lint, typecheck, test, build, security-sink, and browser-quality evidence.
status: draft
sources:
  - id: source-frontend-package
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/frontend/package.json
    title: Frontend package scripts
  - id: source-frontend-ci
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/.github/workflows/frontend-ci.yml
    title: Frontend CI workflow
  - id: source-vitest
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/frontend/vitest.config.ts
    title: Vitest configuration
  - id: source-frontend-tests
    resource: https://github.com/sasanzare/ZinharCMS/tree/b68a4b8326b45fd4094e1f5c763af7de16933d63/frontend/src
    title: Frontend source and test tree
  - id: source-readme
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/README.md
    title: Frontend validation commands
---

# Configured quality surface

The frontend package targets Node 24 and npm 11. Its local scripts expose
`lint`, `typecheck`, Vitest `test`, Vite `build`, and the repository security
sink check `security:sinks`. The root scripts also expose the frontend test and
build commands.

## CI gates

The frontend workflow installs dependencies with `npm ci`, runs
`npm audit --audit-level=high`, and then runs:

```text
npm run lint
npm run typecheck
npm test
npm run build
```

The workflow also invokes the repository version-consistency script. The
package-level `security:sinks` script is available for local validation but is
not a separate step in the current frontend CI workflow.

## Tracked test surface

The current tree contains 13 Vitest/JSDOM test files covering:

- route protection, authentication/MFA, session coordination, API refresh,
  and preview WebSocket credential handling;
- dashboard, pages, Marketplace, media, and settings page behavior;
- rich-content sanitization, Trusted Types, and production security headers.

The test files are `RequireAuth.test.tsx`, `AuthPage.test.tsx`,
`DashboardPage.test.tsx`, `MarketplacePage.test.tsx`, `MediaPage.test.tsx`,
`PagesPage.test.tsx`, `SettingsPage.test.tsx`, `richContent.test.tsx`,
`securityHeaders.test.ts`, `trustedTypes.test.ts`, `api.test.ts`,
`authSession.test.ts`, and `previewSocket.test.ts`.

## Browser and policy limits

Vitest with JSDOM is the tracked frontend test mechanism. No Playwright,
Cypress, or browser end-to-end suite is present, so this Concept does not
claim a supported browser matrix, visual browser pass, accessibility target, or
production ingress behavior. Those policy and owner questions remain separate
from the source-backed checks. The client routing and state boundary is in
[routing and state](/frontend/routing-and-state.md); backend/API behavior is
owned by [the API contract overview](/api/api-contract-overview.md).
