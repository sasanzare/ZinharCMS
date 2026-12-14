#!/usr/bin/env python3
"""Loopback-only authenticated API smoke for portable content-model create.

This harness requires a fresh disposable PostgreSQL 16 database containing
only the seeded development owner and default organization, plus a local
PostgreSQL-backed API and Redis 7. It creates synthetic organizations, users,
models, a race fixture, and one synthetic entry. Discard the whole test
database after reviewing the results; this script does not delete fixtures.

The HTTP API, database URL, and owner credentials must belong to this test
instance. All network destinations are checked as loopback before use.

Example environment for a local runner::

    export ZINHAR_MODEL_TEST_DATABASE_URL='postgres://cms_user:PASSWORD@127.0.0.1:5432/zinhar_model_http_test'
    export ZINHAR_MODEL_TEST_BASE_URL='http://127.0.0.1:8080'
    export ZINHAR_MODEL_TEST_OWNER_EMAIL='synthetic-owner@example.invalid'
    export ZINHAR_MODEL_TEST_OWNER_PASSWORD='synthetic-only-password'
    python3 backend/tests/portable_model_http_smoke.py
"""

from __future__ import annotations

import concurrent.futures
import ipaddress
import json
import os
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any


TEST_DATABASE_NAME = "zinhar_model_http_test"
REQUEST_TIMEOUT_SECONDS = 20

PREFLIGHT_SQL = """
BEGIN;
SET LOCAL zinhar.organization_id = '';
SET LOCAL zinhar.user_id = '';
SET LOCAL zinhar.rls_bypass = 'true';
SELECT current_database(),
       (current_setting('server_version_num')::int / 10000)::text,
       (SELECT count(*) FROM users)::text,
       (SELECT count(*) FROM users WHERE email::text = :'owner_email')::text,
       (SELECT count(*) FROM organizations)::text,
       (SELECT count(*) FROM organizations WHERE slug = 'default')::text,
       (SELECT count(*) FROM content_types)::text,
       (SELECT count(*) FROM content_entries)::text,
       (SELECT count(*) FROM webhooks)::text,
       (SELECT role::text FROM organization_members member
         JOIN organizations organization ON organization.id = member.organization_id
         JOIN users ON users.id = member.user_id
        WHERE organization.slug = 'default'
          AND users.email::text = :'owner_email'
          AND member.status::text = 'active'),
       (SELECT rolsuper::text FROM pg_roles WHERE rolname = current_user),
       (SELECT rolbypassrls::text FROM pg_roles WHERE rolname = current_user),
       CASE WHEN EXISTS (SELECT 1 FROM _sqlx_migrations WHERE version = 28)
            THEN 'true' ELSE 'false' END,
       (SELECT id::text FROM users WHERE email::text = :'owner_email'),
       (SELECT id::text FROM organizations WHERE slug = 'default');
COMMIT;
"""


class SmokeError(RuntimeError):
    """An expected safety preflight or API behavior failure."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        return None


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SmokeError(message)


def loopback_host(host: str | None) -> str:
    require(bool(host), "a configured local service URL has no host")
    assert host is not None
    try:
        addresses = {
            result[4][0]
            for result in socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
        }
    except OSError as error:
        raise SmokeError("a configured local service host did not resolve") from error
    require(bool(addresses), "a configured local service host did not resolve")
    try:
        only_loopback = all(ipaddress.ip_address(address).is_loopback for address in addresses)
    except ValueError as error:
        raise SmokeError("a configured local service host resolved unexpectedly") from error
    require(only_loopback, "refusing a service URL that does not resolve only to loopback")
    return host


def database_environment(database_url: str) -> dict[str, str]:
    parsed = urllib.parse.urlsplit(database_url)
    require(parsed.scheme in {"postgres", "postgresql"}, "DATABASE_URL must use PostgreSQL")
    host = loopback_host(parsed.hostname)
    try:
        port = parsed.port or 5432
    except ValueError as error:
        raise SmokeError("DATABASE_URL has an invalid port") from error
    require(1 <= port <= 65535, "DATABASE_URL has an invalid port")
    database_name = urllib.parse.unquote(parsed.path.removeprefix("/"))
    require(database_name == TEST_DATABASE_NAME, "refusing a database outside the disposable test database")
    require(not parsed.fragment, "DATABASE_URL must not contain a fragment")
    query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
    require(set(query).issubset({"sslmode"}), "DATABASE_URL contains unsupported connection options")
    sslmode = query.get("sslmode", ["disable"])[0]
    require(sslmode in {"disable", "allow", "prefer", "require", "verify-ca", "verify-full"}, "DATABASE_URL has an unsupported SSL mode")

    environment = os.environ.copy()
    environment.pop("PGSERVICE", None)
    environment.update({
        "PGHOST": host,
        "PGPORT": str(port),
        "PGDATABASE": database_name,
        "PGUSER": urllib.parse.unquote(parsed.username or ""),
        "PGPASSWORD": urllib.parse.unquote(parsed.password or ""),
        "PGSSLMODE": sslmode,
        "PGPASSFILE": os.devnull,
        "PGSERVICEFILE": os.devnull,
        "PGHOSTADDR": "",
        "PGOPTIONS": "",
        "PGCONNECT_TIMEOUT": "5",
        "PGAPPNAME": "zinhar-v4-portable-model-smoke",
    })
    return environment


def redis_endpoint(redis_url: str) -> tuple[str, int]:
    parsed = urllib.parse.urlsplit(redis_url)
    require(parsed.scheme == "redis", "REDIS_URL must use local redis:// transport")
    require(parsed.username is None and parsed.password is None, "REDIS_URL must not contain credentials")
    require(not parsed.query and not parsed.fragment, "REDIS_URL must not contain query options")
    require(parsed.path.removeprefix("/") in {"", "0"}, "REDIS_URL must target the local default database")
    host = loopback_host(parsed.hostname)
    try:
        port = parsed.port or 6379
    except ValueError as error:
        raise SmokeError("REDIS_URL has an invalid port") from error
    require(1 <= port <= 65535, "REDIS_URL has an invalid port")
    return host, port


def preflight_redis(redis_url: str) -> None:
    host, port = redis_endpoint(redis_url)
    try:
        with socket.create_connection((host, port), timeout=5) as connection:
            connection.settimeout(5)
            connection.sendall(b"*2\r\n$4\r\nINFO\r\n$6\r\nserver\r\n")
            marker = connection.recv(1)
            line = bytearray()
            while not line.endswith(b"\r\n") and len(line) < 256:
                part = connection.recv(1)
                if not part:
                    break
                line.extend(part)
            require(marker == b"$" and line.endswith(b"\r\n"), "local Redis returned an unexpected INFO response")
            length = int(line[:-2])
            require(0 <= length <= 1_000_000, "local Redis INFO response size was unexpected")
            payload = bytearray()
            while len(payload) < length + 2:
                part = connection.recv(length + 2 - len(payload))
                if not part:
                    break
                payload.extend(part)
    except (OSError, ValueError) as error:
        raise SmokeError("local Redis 7 preflight could not complete") from error
    require(len(payload) == length + 2 and payload.endswith(b"\r\n"), "local Redis returned an incomplete INFO response")
    require(b"\r\nredis_version:7." in bytes(payload), "the configured local Redis service is not version 7")


def preflight_database(database_url: str, owner_email: str) -> tuple[str, str]:
    psql = next(
        (os.path.join(directory or os.curdir, "psql") for directory in os.environ.get("PATH", "").split(os.pathsep)
         if os.path.isfile(os.path.join(directory or os.curdir, "psql")) and os.access(os.path.join(directory or os.curdir, "psql"), os.X_OK)),
        None,
    )
    require(psql is not None, "psql is unavailable; use a runner with PostgreSQL client tools")
    try:
        result = subprocess.run(
            [psql, "-X", "-qAt", "-F", "|", "-v", "ON_ERROR_STOP=1", "-v", f"owner_email={owner_email}"],
            input=PREFLIGHT_SQL,
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
            env=database_environment(database_url),
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise SmokeError("the disposable PostgreSQL preflight could not complete") from error
    require(result.returncode == 0, "PostgreSQL preflight failed; verify migrations and the local test database")
    fields = result.stdout.strip().split("|")
    expected = [TEST_DATABASE_NAME, "16", "1", "1", "1", "1", "0", "0", "0", "owner", "false", "false", "true"]
    require(len(fields) == len(expected) + 2 and fields[:len(expected)] == expected,
            "database is not fresh, migrated, isolated, and connected as a non-superuser/non-BYPASSRLS owner")
    return fields[-2], fields[-1]


def validate_api_base(base_url: str) -> str:
    parsed = urllib.parse.urlsplit(base_url)
    require(parsed.scheme == "http", "the test API must use local HTTP")
    require(not parsed.username and not parsed.password, "the API URL must not contain credentials")
    require(parsed.path in {"", "/"} and not parsed.query and not parsed.fragment, "the API URL must be an origin only")
    loopback_host(parsed.hostname)
    try:
        port = parsed.port or 80
    except ValueError as error:
        raise SmokeError("the API URL has an invalid port") from error
    require(1 <= port <= 65535, "the API URL has an invalid port")
    return f"http://{parsed.netloc}"


def request_raw(
    base_url: str,
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    token: str | None = None,
    organization_id: str | None = None,
) -> tuple[int, Any]:
    headers = {"Accept": "application/json"}
    data = None
    if body is not None:
        data = json.dumps(body, separators=(",", ":")).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if organization_id:
        headers["X-Organization-Id"] = organization_id
    request = urllib.request.Request(base_url + path, data=data, headers=headers, method=method)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            status = response.status
            content = response.read()
    except urllib.error.HTTPError as error:
        status = error.code
        content = error.read()
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise SmokeError("the loopback API request could not complete") from error
    if not content:
        return status, None
    try:
        return status, json.loads(content.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return status, None


def request_json(
    base_url: str,
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    token: str | None = None,
    organization_id: str | None = None,
    expected_status: int = 200,
) -> Any:
    status, response = request_raw(
        base_url, method, path, body=body, token=token, organization_id=organization_id,
    )
    require(status == expected_status, f"{method} {path} returned HTTP {status}; expected {expected_status}")
    if expected_status < 400:
        require(response is not None, f"{method} {path} returned no JSON response")
    return response


def register_viewer(base_url: str, token: str, organization_id: str, nonce: str) -> None:
    response = request_json(
        base_url,
        "POST",
        "/api/auth/register",
        body={
            "email": f"portable-viewer-{nonce}@example.invalid",
            "password": f"Synthetic-{uuid.uuid4().hex}-Pass9",
            "name": f"Synthetic portable viewer {nonce[:8]}",
        },
    )
    user = response.get("user", {})
    require(user.get("role") == "author", "synthetic registration did not receive the normal test role")
    request_json(
        base_url,
        "PATCH",
        f"/api/organizations/current/members/{user.get('id')}",
        body={"role": "viewer"},
        token=token,
        organization_id=organization_id,
    )
    denied_body = {
        "name": "Denied synthetic model",
        "slug": f"denied-{nonce}",
        "fields": {"fields": [{"id": "title", "name": "title", "label": "Title", "type": "text", "required": True}]},
    }
    request_json(
        base_url,
        "POST",
        "/api/content-types",
        body=denied_body,
        token=response["access_token"],
        organization_id=organization_id,
        expected_status=403,
    )


def create_content_type(base_url: str, token: str, organization_id: str, slug: str, name: str) -> tuple[int, Any]:
    return request_raw(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": name,
            "slug": slug,
            "fields": {"fields": [
                {"id": "title", "name": "title", "label": "Title", "type": "text", "required": True},
                {"id": "checks", "name": "checks", "label": "Check count", "type": "number", "required": False},
                {"id": "enabled", "name": "enabled", "label": "Enabled", "type": "boolean", "required": True},
            ]},
        },
        token=token,
        organization_id=organization_id,
    )


def run_smoke(base_url: str, default_org_id: str, expected_owner_id: str, owner_email: str, owner_password: str) -> None:
    nonce = uuid.uuid4().hex[:10]
    owner = request_json(base_url, "POST", "/api/auth/login", body={"email": owner_email, "password": owner_password})
    require(owner.get("user", {}).get("role") == "super_admin", "seeded disposable owner could not authenticate")
    require(owner.get("user", {}).get("id") == expected_owner_id, "API and preflight are not using the same disposable database")
    require(owner.get("default_organization_id") == default_org_id, "owner default organization does not match the disposable database")
    default_membership = next(
        (item for item in owner.get("organizations", []) if item.get("id") == default_org_id),
        None,
    )
    require(default_membership is not None and default_membership.get("role") == "owner", "seeded account is not the default organization owner")
    require(owner.get("default_organization_id") == default_org_id, "owner default organization does not match the test database")
    owner_token = owner["access_token"]

    ready = request_json(base_url, "GET", "/ready")
    require(ready.get("status") == "ready", "the local API dependencies are not ready")

    register_viewer(base_url, owner_token, default_org_id, nonce)
    source_model_status, source_model = create_content_type(
        base_url, owner_token, default_org_id, "portable-checklist", "Source checklist",
    )
    require(source_model_status == 200 and isinstance(source_model, dict), "source model creation failed")

    target = request_json(
        base_url,
        "POST",
        "/api/organizations",
        body={"name": f"Synthetic portable target {nonce}", "slug": f"portable-target-{nonce}"},
        token=owner_token,
    )
    target_org = target.get("organization", {})
    target_id = target_org.get("id")
    require(bool(target_id) and target.get("membership", {}).get("role") == "owner", "target organization was not created for the authorized owner")

    target_model_status, target_model = create_content_type(
        base_url, owner_token, target_id, "portable-checklist", "Imported checklist",
    )
    require(target_model_status == 200 and isinstance(target_model, dict), "target model create did not succeed")
    require(target_model.get("id") != source_model.get("id"), "target model reused the source model instead of creating a new one")

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        race_results = list(pool.map(
            lambda _index: create_content_type(base_url, owner_token, target_id, f"portable-race-{nonce}", "Race checklist"),
            (1, 2),
        ))
    race_statuses = sorted(status for status, _response in race_results)
    require(race_statuses == [200, 409], "same-organization concurrent saves did not produce one create and one conflict")

    entry = request_json(
        base_url,
        "POST",
        "/api/entries/portable-checklist",
        body={"data": {"title": "Synthetic imported-model draft", "checks": 3, "enabled": True}},
        token=owner_token,
        organization_id=target_id,
    )
    require(entry.get("status") == "draft", "the synthetic entry was not created as a draft")
    require(entry.get("data") == {"title": "Synthetic imported-model draft", "checks": 3, "enabled": True, "slug": "synthetic-imported-model-draft"}, "the valid synthetic entry payload changed")
    fetched_entry = request_json(
        base_url,
        "GET",
        f"/api/entries/portable-checklist/{entry.get('id')}",
        token=owner_token,
        organization_id=target_id,
    )
    require(fetched_entry.get("data") == entry.get("data"), "the target organization could not read its synthetic entry")

    source_rows = request_json(base_url, "GET", "/api/content-types", token=owner_token, organization_id=default_org_id)
    target_rows = request_json(base_url, "GET", "/api/content-types", token=owner_token, organization_id=target_id)
    source_matches = [row for row in source_rows if row.get("slug") == "portable-checklist"]
    target_matches = [row for row in target_rows if row.get("slug") == "portable-checklist"]
    require(len(source_matches) == 1 and source_matches[0].get("id") == source_model.get("id"), "source organization model changed")
    require(len(target_matches) == 1 and target_matches[0].get("id") == target_model.get("id"), "target organization model was overwritten or duplicated")
    require(len([row for row in target_rows if row.get("slug") == f"portable-race-{nonce}"]) == 1, "race slug has an unexpected number of models")

    print("PASS: authorized target organization, viewer denied, organization-local slug uniqueness, concurrent 409 race, and synthetic quota-checked entry")


def main() -> int:
    try:
        database_url = os.environ.get("ZINHAR_MODEL_TEST_DATABASE_URL", "")
        backend_database_url = os.environ.get("DATABASE_URL", "")
        redis_url = os.environ.get("REDIS_URL", "")
        base_url = validate_api_base(os.environ.get("ZINHAR_MODEL_TEST_BASE_URL", ""))
        owner_email = os.environ.get("ZINHAR_MODEL_TEST_OWNER_EMAIL", "")
        owner_password = os.environ.get("ZINHAR_MODEL_TEST_OWNER_PASSWORD", "")
        require(bool(database_url), "set ZINHAR_MODEL_TEST_DATABASE_URL to the disposable PostgreSQL 16 database")
        require(bool(backend_database_url) and database_url == backend_database_url, "DATABASE_URL and ZINHAR_MODEL_TEST_DATABASE_URL must match exactly")
        require(bool(redis_url), "set REDIS_URL to the local Redis 7 service")
        require(bool(owner_email and owner_password), "configure the seeded test owner credentials")
        owner_id, default_org_id = preflight_database(database_url, owner_email)
        preflight_redis(redis_url)
        run_smoke(base_url, default_org_id, owner_id, owner_email, owner_password)
        return 0
    except SmokeError as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
