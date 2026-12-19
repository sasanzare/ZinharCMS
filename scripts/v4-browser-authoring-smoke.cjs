"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("/test/node_modules/playwright");

const cmsOrigin = process.env.CMS_ORIGIN;
const apiOrigin = process.env.API_ORIGIN;
const spkiPin = process.env.SPKI_PIN;
const ownerEmail = process.env.ZINHAR_TEST_OWNER_EMAIL;
const ownerPassword = process.env.ZINHAR_TEST_OWNER_PASSWORD;
const initialTitle = "Synthetic browser draft";
const initialBody = "Synthetic body created through the built frontend over HTTPS.";
const editedTitle = "Synthetic browser draft edited";
const editedBody = "Synthetic body edited and persisted after reload.";

const diagnostics = {
  apiRequests: [],
  entryMutations: [],
  apiHttpErrors: [],
  apiRequestFailures: [],
  wrongApiOrigins: [],
  consoleErrors: [],
  pageErrors: [],
};

function sanitize(value) {
  let result = String(value);
  for (const secret of [ownerEmail, ownerPassword]) {
    if (secret) result = result.split(secret).join("[synthetic credential]");
  }
  return result;
}

function requestPath(requestUrl) {
  try {
    const parsed = new URL(requestUrl);
    return parsed.pathname.startsWith("/api/") ? parsed : null;
  } catch {
    return null;
  }
}

function recordApiRequest(method, requestUrl) {
  const parsed = requestPath(requestUrl);
  if (!parsed) return;
  if (parsed.origin !== apiOrigin) {
    diagnostics.wrongApiOrigins.push({ method, origin: parsed.origin, path: parsed.pathname });
    return;
  }

  diagnostics.apiRequests.push({ method, path: parsed.pathname });
  if (
    (method === "POST" || method === "PUT") &&
    parsed.pathname.startsWith("/api/entries/browser-smoke-article")
  ) {
    diagnostics.entryMutations.push({ method, path: parsed.pathname });
  }
}

async function main() {
  assert.ok(cmsOrigin && apiOrigin && spkiPin, "the isolated HTTPS test origins and certificate pin are required");
  assert.ok(ownerEmail && ownerPassword, "the synthetic owner credentials are required");
  assert.equal(new URL(cmsOrigin).protocol, "https:");
  assert.equal(new URL(apiOrigin).protocol, "https:");
  assert.notEqual(new URL(cmsOrigin).origin, new URL(apiOrigin).origin);

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--ignore-certificate-errors-spki-list=" + spkiPin,
      ],
    });
    const context = await browser.newContext();
    const page = await context.newPage();

    page.on("request", (request) => recordApiRequest(request.method(), request.url()));
    page.on("response", (response) => {
      const parsed = requestPath(response.url());
      if (parsed && parsed.origin === apiOrigin && response.status() >= 400) {
        diagnostics.apiHttpErrors.push({
          method: response.request().method(),
          path: parsed.pathname,
          status: response.status(),
        });
      }
      if (parsed && parsed.origin !== apiOrigin) {
        diagnostics.wrongApiOrigins.push({
          method: response.request().method(),
          origin: parsed.origin,
          path: parsed.pathname,
          status: response.status(),
        });
      }
    });
    page.on("requestfailed", (request) => {
      const parsed = requestPath(request.url());
      if (!parsed) return;
      const failure = request.failure();
      const detail = {
        method: request.method(),
        path: parsed.pathname,
        error: failure ? failure.errorText : "unknown browser network failure",
      };
      if (parsed.origin === apiOrigin) diagnostics.apiRequestFailures.push(detail);
      else diagnostics.wrongApiOrigins.push({ ...detail, origin: parsed.origin });
    });
    page.on("console", (message) => {
      if (message.type() === "error") diagnostics.consoleErrors.push(sanitize(message.text()));
    });
    page.on("pageerror", (error) => diagnostics.pageErrors.push(sanitize(error.stack || error.message)));

    await page.goto(cmsOrigin + "/login", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByLabel("Email", { exact: true }).fill(ownerEmail);
    await page.getByLabel("Password", { exact: true }).fill(ownerPassword);
    await page.getByRole("button", { name: "Enter admin", exact: true }).click();
    await page.waitForURL(
      (url) => url.origin === new URL(cmsOrigin).origin && url.pathname === "/",
      { timeout: 45000 },
    );

    const authState = await page.evaluate(() => ({
      secureContext: window.isSecureContext,
      accessTokenStored: Boolean(window.localStorage.getItem("zinhar.access_token")),
      organizationStored: Boolean(window.localStorage.getItem("zinhar.active_organization_id")),
    }));
    assert.equal(authState.secureContext, true, "the frontend must run in a secure browser context");
    assert.equal(authState.accessTokenStored, true, "the real login flow did not persist its access token");
    assert.equal(authState.organizationStored, true, "the real login flow did not select its organization");

    const cookieUrl = apiOrigin + "/api/auth";
    let refreshCookie = (await context.cookies(cookieUrl)).find(
      (cookie) => cookie.name === "zinhar_refresh_token",
    );
    assert.ok(refreshCookie, "login did not set the HttpOnly refresh cookie on the API origin");
    assert.equal(refreshCookie.secure, true, "the refresh cookie must be Secure");
    assert.equal(refreshCookie.httpOnly, true, "the refresh cookie must be HttpOnly");
    assert.equal(refreshCookie.sameSite, "Lax", "the refresh cookie must retain the configured SameSite policy");
    assert.equal(refreshCookie.domain.replace(/^\./, ""), new URL(apiOrigin).hostname);
    assert.equal(refreshCookie.path, "/api/auth");

    const cookieRefreshStatus = await page.evaluate(async (origin) => {
      const response = await fetch(origin + "/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
      return response.status;
    }, apiOrigin);
    assert.equal(
      cookieRefreshStatus,
      200,
      "the cross-origin HTTPS refresh request did not authenticate with the Secure HttpOnly cookie",
    );
    refreshCookie = (await context.cookies(cookieUrl)).find(
      (cookie) => cookie.name === "zinhar_refresh_token",
    );
    assert.ok(refreshCookie && refreshCookie.secure && refreshCookie.httpOnly);

    const contentTypeResult = await page.evaluate(async (origin) => {
      const accessToken = window.localStorage.getItem("zinhar.access_token");
      const organizationId = window.localStorage.getItem("zinhar.active_organization_id");
      const response = await fetch(origin + "/api/content-types", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + accessToken,
          "X-Organization-Id": organizationId,
        },
        body: JSON.stringify({
          name: "Browser Smoke Article",
          slug: "browser-smoke-article",
          fields: {
            fields: [
              { name: "title", label: "Title", type: "text", required: true },
              { name: "body", label: "Body", type: "text", required: true },
            ],
          },
        }),
      });
      const payload = await response.json();
      return { status: response.status, slug: payload.slug };
    }, apiOrigin);
    assert.equal(contentTypeResult.status, 200, "the normal authenticated API fixture request failed");
    assert.equal(contentTypeResult.slug, "browser-smoke-article");
    assert.ok(
      diagnostics.apiRequests.some((request) => request.method === "OPTIONS"),
      "the browser did not exercise a CORS preflight",
    );

    await page.goto(cmsOrigin + "/entries", { waitUntil: "domcontentloaded", timeout: 45000 });
    const titleInput = page.getByLabel("Title", { exact: true });
    const bodyInput = page.getByLabel("Body", { exact: true });
    await titleInput.waitFor({ state: "visible", timeout: 45000 });
    await bodyInput.waitFor({ state: "visible", timeout: 45000 });

    await titleInput.fill(initialTitle);
    await bodyInput.fill(initialBody);
    await page.getByRole("button", { name: "Save entry", exact: true }).click();

    const initialRow = page.getByRole("row").filter({ hasText: initialTitle });
    await initialRow.waitFor({ state: "visible", timeout: 45000 });
    assert.match(await initialRow.innerText(), /\bDraft\b/);
    await initialRow.getByRole("button", { name: "Edit entry", exact: true }).click();

    await page.getByLabel("Title", { exact: true }).fill(editedTitle);
    await page.getByLabel("Body", { exact: true }).fill(editedBody);
    await page.getByRole("button", { name: "Save entry", exact: true }).click();

    const editedRow = page.getByRole("row").filter({ hasText: editedTitle });
    await editedRow.waitFor({ state: "visible", timeout: 45000 });
    assert.match(await editedRow.innerText(), /\bDraft\b/);
    assert.equal(await page.getByRole("row").filter({ hasText: initialTitle }).count(), 0);

    await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    const persistedRow = page.getByRole("row").filter({ hasText: editedTitle });
    await persistedRow.waitFor({ state: "visible", timeout: 45000 });
    assert.match(await persistedRow.innerText(), /\bDraft\b/);
    await persistedRow.getByRole("button", { name: "Edit entry", exact: true }).click();
    assert.equal(await page.getByLabel("Title", { exact: true }).inputValue(), editedTitle);
    assert.equal(await page.getByLabel("Body", { exact: true }).inputValue(), editedBody);

    assert.ok(
      diagnostics.entryMutations.some((request) => request.method === "POST"),
      "the built frontend did not create the draft through the API",
    );
    assert.ok(
      diagnostics.entryMutations.some((request) => request.method === "PUT"),
      "the built frontend did not edit the draft through the API",
    );
    assert.deepEqual(diagnostics.apiHttpErrors, [], "the browser received an API error response");
    assert.deepEqual(diagnostics.apiRequestFailures, [], "the browser could not complete an API request");
    assert.deepEqual(diagnostics.wrongApiOrigins, [], "an API request used an unexpected origin");
    assert.deepEqual(diagnostics.pageErrors, [], "the browser reported an uncaught page error");

    const relevantConsoleErrors = diagnostics.consoleErrors.filter((message) =>
      /cors|cross-origin|cookie|samesite|mixed content|err_cert|err_failed|err_connection|access-control|preflight/i.test(
        message,
      ),
    );
    assert.deepEqual(relevantConsoleErrors, [], "the browser reported a CORS, cookie, or origin error");

    console.log(
      "BROWSER_AUTHORING_RESULT " +
        JSON.stringify({
          status: "passed",
          cmsOrigin,
          apiOrigin,
          secureContext: authState.secureContext,
          refreshCookie: {
            name: refreshCookie.name,
            domain: refreshCookie.domain,
            path: refreshCookie.path,
            secure: refreshCookie.secure,
            httpOnly: refreshCookie.httpOnly,
            sameSite: refreshCookie.sameSite,
          },
          cookieRefreshStatus,
          corsPreflightCount: diagnostics.apiRequests.filter((request) => request.method === "OPTIONS").length,
          entryMutations: diagnostics.entryMutations,
          reloadFieldsVerified: true,
          browserConsoleErrors: diagnostics.consoleErrors,
          browserPageErrors: diagnostics.pageErrors,
        }),
    );
  } catch (error) {
    console.error(
      JSON.stringify(
        {
          status: "failed",
          failure: sanitize(error && error.stack ? error.stack : error),
          diagnostics,
        },
        null,
        2,
      ),
    );
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ status: "failed", failure: sanitize(error) }));
  process.exitCode = 1;
});
