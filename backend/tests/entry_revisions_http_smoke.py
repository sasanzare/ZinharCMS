#!/usr/bin/env python3
"""Disposable, loopback-only authenticated HTTP smoke for entry revisions.

Prerequisites
-------------
* Python 3.10+ and ``psql`` on PATH.
* A fresh disposable PostgreSQL 16 database named
  ``zinhar_revision_http_test`` with the repository migrations applied, then
  started once with this checkout so ``main.rs`` seeds its development owner
  account. Set the owner email and password environment variables below from
  that development seed; do not reuse a real account.
* The running API and this script use the same ``DATABASE_URL`` and local
  ``REDIS_URL``. Redis must be version 7, have no auth in the URL, and listen
  only on loopback. ``/ready`` must report ready.
* The fresh database must contain only the seeded owner and default org, with
  no content types, entries, or webhook subscriptions. This script creates
  synthetic users, an organization, a content type, and entries. It does not
  clean them up; discard the whole test database after reviewing the result.

Run, from the repository root, in an environment configured for both the API
process and this script::

    export ZINHAR_HTTP_TEST_DATABASE_URL='postgres://USER:PASSWORD@127.0.0.1:5432/zinhar_revision_http_test'
    export DATABASE_URL="$ZINHAR_HTTP_TEST_DATABASE_URL"
    export REDIS_URL='redis://127.0.0.1:6379/0'
    export ZINHAR_HTTP_TEST_BASE_URL='http://127.0.0.1:8080'
    export ZINHAR_HTTP_TEST_OWNER_EMAIL='the fresh test owner email'
    export ZINHAR_HTTP_TEST_OWNER_PASSWORD='the fresh test owner password'
    python3 backend/tests/entry_revisions_http_smoke.py

The database, Redis and API URLs are rejected unless they resolve to loopback;
the test disables HTTP proxies and redirects. It never contacts an external
service. The webhook preflight refuses to run when any webhook exists, because
publishing the synthetic entry must not dispatch a callback.
"""

from __future__ import annotations

import concurrent.futures
import ipaddress
import json
import os
import re
import socket
import subprocess
import sys
import threading
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any


TEST_DATABASE_NAME = "zinhar_revision_http_test"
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
       (SELECT count(*)
          FROM organization_members member
          JOIN organizations organization ON organization.id = member.organization_id
          JOIN users ON users.id = member.user_id
         WHERE organization.slug = 'default'
           AND users.email::text = :'owner_email'
           AND member.role::text = 'owner'
           AND member.status::text = 'active')::text,
       CASE WHEN to_regclass('public.content_entry_revisions') IS NOT NULL THEN 'ok' ELSE 'missing' END;
COMMIT;
"""


class SmokeError(RuntimeError):
    """Expected preflight or behavior failure without sensitive details."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        return None


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SmokeError(message)


def loopback_host(host: str | None) -> str:
    require(bool(host), "a local service URL has no host")
    assert host is not None
    try:
        addresses = {
            result[4][0]
            for result in socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
        }
    except OSError as error:
        raise SmokeError("could not resolve a configured loopback host") from error
    require(bool(addresses), "a configured local service host did not resolve")
    try:
        all_loopback = all(ipaddress.ip_address(address).is_loopback for address in addresses)
    except ValueError as error:
        raise SmokeError("a configured local service host resolved unexpectedly") from error
    require(all_loopback, "refusing a service URL that does not resolve only to loopback")
    return host


def database_connection_environment(database_url: str) -> dict[str, str]:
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
    require(
        sslmode in {"disable", "allow", "prefer", "require", "verify-ca", "verify-full"},
        "DATABASE_URL has an unsupported SSL mode",
    )

    environment = os.environ.copy()
    environment.pop("PGSERVICE", None)
    environment.update(
        {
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
            "PGAPPNAME": "zinhar-phaseb-http-smoke",
        }
    )
    return environment


def run_psql(
    database_url: str,
    sql: str,
    *,
    variables: dict[str, str] | None = None,
    timeout: int = 15,
) -> subprocess.CompletedProcess[str]:
    arguments = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]
    for name, value in (variables or {}).items():
        arguments.extend(["-v", f"{name}={value}"])
    try:
        return subprocess.run(
            arguments,
            input=sql,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
            env=database_connection_environment(database_url),
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise SmokeError("the local PostgreSQL check could not complete") from error


def preflight_database(database_url: str, owner_email: str) -> None:
    if not shutil_which("psql"):
        raise SmokeError("psql is unavailable; use a validation runner with PostgreSQL client tools")
    result = run_psql(database_url, PREFLIGHT_SQL, variables={"owner_email": owner_email})
    require(result.returncode == 0, "PostgreSQL preflight failed; verify migrations and the local test database")
    fields = result.stdout.strip().split("|")
    require(len(fields) == 11, "PostgreSQL preflight returned an unexpected result")
    expected = [TEST_DATABASE_NAME, "16", "1", "1", "1", "1", "0", "0", "0", "1", "ok"]
    require(
        fields == expected,
        "database is not fresh and isolated: expected PostgreSQL 16, only the seeded owner/default org, no content, and no webhooks",
    )


def shutil_which(program: str) -> str | None:
    # Keep the dependency surface to the Python standard library.
    for directory in os.environ.get("PATH", "").split(os.pathsep):
        candidate = os.path.join(directory or os.curdir, program)
        if os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    return None


def parse_redis_url(redis_url: str) -> tuple[str, int]:
    parsed = urllib.parse.urlsplit(redis_url)
    require(parsed.scheme == "redis", "REDIS_URL must use local redis:// transport")
    require(parsed.username is None and parsed.password is None, "REDIS_URL must not contain credentials")
    require(not parsed.query and not parsed.fragment, "REDIS_URL must not contain query options")
    database = parsed.path.removeprefix("/")
    require(database in {"", "0"}, "REDIS_URL must target the local default database")
    host = loopback_host(parsed.hostname)
    try:
        port = parsed.port or 6379
    except ValueError as error:
        raise SmokeError("REDIS_URL has an invalid port") from error
    require(1 <= port <= 65535, "REDIS_URL has an invalid port")
    return host, port


def read_exact(connection: socket.socket, count: int) -> bytes:
    pieces: list[bytes] = []
    remaining = count
    while remaining:
        chunk = connection.recv(remaining)
        if not chunk:
            raise SmokeError("local Redis closed during its version preflight")
        pieces.append(chunk)
        remaining -= len(chunk)
    return b"".join(pieces)


def read_line(connection: socket.socket, limit: int = 256) -> bytes:
    pieces = bytearray()
    while len(pieces) <= limit:
        byte = read_exact(connection, 1)
        pieces.extend(byte)
        if pieces.endswith(b"\r\n"):
            return bytes(pieces)
    raise SmokeError("local Redis returned an oversized INFO header")


def preflight_redis(redis_url: str) -> None:
    host, port = parse_redis_url(redis_url)
    try:
        with socket.create_connection((host, port), timeout=5) as connection:
            connection.settimeout(5)
            connection.sendall(b"*2\r\n$4\r\nINFO\r\n$6\r\nserver\r\n")
            marker = read_exact(connection, 1)
            length_line = read_line(connection)
            require(marker == b"$" and length_line.endswith(b"\r\n"), "local Redis returned an unexpected INFO response")
            length = int(length_line[:-2])
            require(0 <= length <= 1_000_000, "local Redis INFO response size was unexpected")
            payload = read_exact(connection, length)
            require(read_exact(connection, 2) == b"\r\n", "local Redis returned an incomplete INFO response")
    except (OSError, ValueError) as error:
        raise SmokeError("local Redis 7 preflight could not complete") from error
    match = re.search(rb"(?m)^redis_version:(\d+)\.", payload)
    require(match is not None and match.group(1) == b"7", "the configured local Redis service is not version 7")


def validate_api_base(base_url: str) -> str:
    parsed = urllib.parse.urlsplit(base_url)
    require(parsed.scheme == "http", "ZINHAR_HTTP_TEST_BASE_URL must use local HTTP")
    require(not parsed.username and not parsed.password, "API base URL must not contain credentials")
    require(parsed.path in {"", "/"} and not parsed.query and not parsed.fragment, "API base URL must be an origin only")
    loopback_host(parsed.hostname)
    try:
        port = parsed.port or 80
    except ValueError as error:
        raise SmokeError("ZINHAR_HTTP_TEST_BASE_URL has an invalid port") from error
    require(1 <= port <= 65535, "ZINHAR_HTTP_TEST_BASE_URL has an invalid port")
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
    request = urllib.request.Request(
        base_url + path,
        data=data,
        headers=headers,
        method=method,
    )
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
        base_url,
        method,
        path,
        body=body,
        token=token,
        organization_id=organization_id,
    )
    require(
        status == expected_status,
        f"{method} {path} returned HTTP {status}; expected {expected_status}",
    )
    if expected_status < 400:
        require(response is not None, f"{method} {path} returned no JSON response")
    return response


def membership_for(response: dict[str, Any], slug: str) -> dict[str, Any]:
    organizations = response.get("organizations")
    require(isinstance(organizations, list), "authentication response omitted organization memberships")
    membership = next((item for item in organizations if item.get("slug") == slug), None)
    require(membership is not None, f"authenticated user is not a member of {slug}")
    return membership


def register_user(base_url: str, name: str, nonce: str) -> dict[str, Any]:
    response = request_json(
        base_url,
        "POST",
        "/api/auth/register",
        body={
            "email": f"{name}-{nonce}@example.invalid",
            "password": "Synthetic-" + uuid.uuid4().hex + "-Pass9",
            "name": f"Synthetic {name.title()} {nonce[:8]}",
        },
    )
    require(isinstance(response, dict) and response.get("access_token"), "registration did not return an access token")
    require(response.get("user", {}).get("role") == "author", "new test account did not receive the expected author role")
    return response


def assert_revision_history(
    base_url: str,
    token: str,
    organization_id: str,
    type_slug: str,
    entry_id: str,
    expected_versions: list[int],
    expected_sources: dict[int, str] | None = None,
) -> list[dict[str, Any]]:
    encoded_type = urllib.parse.quote(type_slug, safe="")
    list_path = f"/api/entries/{encoded_type}/{entry_id}/revisions"
    history = request_json(
        base_url,
        "GET",
        list_path,
        token=token,
        organization_id=organization_id,
    )
    versions = [item["version"] for item in history.get("data", [])]
    require(versions == expected_versions, "revision list did not match expected committed content versions")
    require(history.get("next_cursor") is None, "unexpected cursor in the small synthetic revision history")
    for item in history["data"]:
        expected_source = (expected_sources or {}).get(item.get("version"), "content_change")
        require(item.get("source") == expected_source, "revision list included an unexpected source")
    return history["data"]


def assert_revision_cursor_pagination(
    base_url: str,
    token: str,
    organization_id: str,
    type_slug: str,
    entry_id: str,
    expected_versions: list[int],
) -> None:
    encoded_type = urllib.parse.quote(type_slug, safe="")
    revision_path = f"/api/entries/{encoded_type}/{entry_id}/revisions"
    first_page = request_json(
        base_url,
        "GET",
        f"{revision_path}?limit=2",
        token=token,
        organization_id=organization_id,
    )
    first_versions = [item["version"] for item in first_page.get("data", [])]
    require(first_versions == expected_versions[:2], "first revision page did not honor its bounded limit/order")
    cursor = first_page.get("next_cursor")
    require(cursor == expected_versions[1], "first revision page returned the wrong cursor")

    second_page = request_json(
        base_url,
        "GET",
        f"{revision_path}?limit=2&before_version={cursor}",
        token=token,
        organization_id=organization_id,
    )
    second_versions = [item["version"] for item in second_page.get("data", [])]
    require(second_versions == expected_versions[2:], "cursor page skipped, repeated, or reordered revisions")
    require(second_page.get("next_cursor") is None, "final revision page returned an unnecessary cursor")
    require(first_versions + second_versions == expected_versions, "revision cursor pages did not cover the expected history")


def install_revision_conflict_fixture(
    database_url: str,
    organization_id: str,
    entry_id: str,
    actor_id: str,
    marker: str,
    source: str = "content_change",
) -> int:
    require(source in {"content_change", "restore"}, "invalid synthetic revision fixture source")
    sql = """
BEGIN;
SET LOCAL zinhar.organization_id = :'organization_id';
SET LOCAL zinhar.user_id = :'actor_id';
SET LOCAL zinhar.rls_bypass = 'false';
INSERT INTO content_entry_revisions (
  organization_id, entry_id, version, data, field_schema, source, created_by
)
SELECT entry.organization_id,
       entry.id,
       entry.version + 1,
       jsonb_build_object('_smoke_rollback_fixture', :'marker'),
       content_type.fields,
       :'source',
       :'actor_id'::uuid
FROM content_entries entry
JOIN content_types content_type
  ON content_type.id = entry.type_id
 AND content_type.organization_id = entry.organization_id
WHERE entry.organization_id = :'organization_id'::uuid
  AND entry.id = :'entry_id'::uuid
RETURNING version;
COMMIT;
"""
    result = run_psql(
        database_url,
        sql,
        variables={
            "organization_id": organization_id,
            "entry_id": entry_id,
            "actor_id": actor_id,
            "marker": marker,
            "source": source,
        },
    )
    require(result.returncode == 0, "could not prepare the synthetic revision-conflict fixture")
    try:
        return int(result.stdout.strip())
    except ValueError as error:
        raise SmokeError("revision-conflict fixture did not insert exactly one row") from error


def remove_revision_conflict_fixture(
    database_url: str,
    organization_id: str,
    entry_id: str,
    version: int,
    marker: str,
    source: str = "content_change",
) -> None:
    require(source in {"content_change", "restore"}, "invalid synthetic revision fixture source")
    sql = """
BEGIN;
SET LOCAL zinhar.organization_id = :'organization_id';
SET LOCAL zinhar.rls_bypass = 'false';
DELETE FROM content_entry_revisions
WHERE organization_id = :'organization_id'::uuid
  AND entry_id = :'entry_id'::uuid
  AND version = :version
  AND source = :'source'
  AND data = jsonb_build_object('_smoke_rollback_fixture', :'marker')
RETURNING version;
COMMIT;
"""
    result = run_psql(
        database_url,
        sql,
        variables={
            "organization_id": organization_id,
            "entry_id": entry_id,
            "version": str(version),
            "marker": marker,
            "source": source,
        },
    )
    require(result.returncode == 0 and result.stdout.strip() == str(version), "could not remove the synthetic revision-conflict fixture")


def assert_no_history_metadata(value: Any) -> None:
    forbidden_fragments = ("revision", "field_schema", "captured_at", "created_by", "source")
    if isinstance(value, dict):
        for key, nested in value.items():
            require(
                not any(fragment in key.lower() for fragment in forbidden_fragments),
                "public content delivery exposed revision-only metadata",
            )
            assert_no_history_metadata(nested)
    elif isinstance(value, list):
        for nested in value:
            assert_no_history_metadata(nested)


def run_smoke(base_url: str, default_org_id: str, owner_email: str, owner_password: str) -> None:
    nonce = uuid.uuid4().hex[:12]

    owner = request_json(
        base_url,
        "POST",
        "/api/auth/login",
        body={"email": owner_email, "password": owner_password},
    )
    require(owner.get("user", {}).get("role") == "super_admin", "seeded disposable owner could not authenticate")
    require(owner.get("default_organization_id") == default_org_id, "owner default organization did not match the test database")
    require(membership_for(owner, "default").get("role") == "owner", "seeded account is not the default organization owner")
    owner_token = owner["access_token"]

    editor = register_user(base_url, "editor", nonce)
    editor_id = editor["user"]["id"]
    editor_token = editor["access_token"]
    require(membership_for(editor, "default").get("role") == "author", "new editor candidate did not start as an author")
    request_json(
        base_url,
        "PATCH",
        f"/api/organizations/current/members/{editor_id}",
        body={"role": "editor"},
        token=owner_token,
        organization_id=default_org_id,
    )

    viewer = register_user(base_url, "viewer", nonce)
    viewer_id = viewer["user"]["id"]
    viewer_token = viewer["access_token"]
    request_json(
        base_url,
        "PATCH",
        f"/api/organizations/current/members/{viewer_id}",
        body={"role": "viewer"},
        token=owner_token,
        organization_id=default_org_id,
    )

    author = register_user(base_url, "author", nonce)
    author_token = author["access_token"]

    content_type = request_json(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": f"Revision Smoke {nonce}",
            "slug": f"v4-smoke-{nonce}",
            "fields": {
                "fields": [
                    {"name": "title", "label": "Title", "type": "text", "required": True},
                    {"name": "slug", "label": "Slug", "type": "slug", "required": True},
                ]
            },
        },
        token=editor_token,
        organization_id=default_org_id,
    )
    type_slug = content_type["slug"]

    second_org = request_json(
        base_url,
        "POST",
        "/api/organizations",
        body={"name": f"Synthetic Switch {nonce}", "slug": f"v4-switch-{nonce}"},
        token=editor_token,
    )
    second_org_id = second_org["organization"]["id"]
    current_second = request_json(
        base_url,
        "GET",
        "/api/organizations/current",
        token=editor_token,
        organization_id=second_org_id,
    )
    require(current_second.get("organization", {}).get("id") == second_org_id, "organization switch did not select the synthetic second organization")
    require(
        request_json(
            base_url,
            "GET",
            "/api/content-types",
            token=editor_token,
            organization_id=second_org_id,
        )
        == [],
        "content types from the default organization leaked after switching organizations",
    )
    current_default = request_json(
        base_url,
        "GET",
        "/api/organizations/current",
        token=editor_token,
        organization_id=default_org_id,
    )
    require(current_default.get("organization", {}).get("id") == default_org_id, "switching back did not restore the default organization")
    require(
        any(item.get("slug") == type_slug for item in request_json(
            base_url,
            "GET",
            "/api/content-types",
            token=editor_token,
            organization_id=default_org_id,
        )),
        "default organization content type was not visible after switching back",
    )
    print("PASS: editor-managed content type and ordinary organization switch with tenant isolation")

    initial_data = {"title": f"Synthetic initial {nonce}", "slug": f"revision-entry-{nonce}"}
    entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(type_slug, safe='')}",
        body={"data": initial_data},
        token=editor_token,
        organization_id=default_org_id,
    )
    entry_id = entry["id"]
    require(entry.get("version") == 1 and entry.get("status") == "draft", "new entry did not start at draft version 1")

    encoded_type = urllib.parse.quote(type_slug, safe="")
    entry_path = f"/api/entries/{encoded_type}/{entry_id}"
    list_path = f"/api/entries/{encoded_type}"
    revision_path = f"{entry_path}/revisions"

    foreign_type = request_json(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": f"Revision Smoke {nonce}",
            "slug": type_slug,
            "fields": content_type["fields"],
        },
        token=editor_token,
        organization_id=second_org_id,
    )
    foreign_entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(foreign_type['slug'], safe='')}",
        body={"data": {"title": f"Synthetic foreign {nonce}", "slug": f"foreign-{nonce}"}},
        token=editor_token,
        organization_id=second_org_id,
    )
    foreign_entry_path = f"/api/entries/{urllib.parse.quote(type_slug, safe='')}/{foreign_entry['id']}"

    editor_list = request_json(base_url, "GET", list_path, token=editor_token, organization_id=default_org_id)
    require(any(item.get("id") == entry_id for item in editor_list.get("data", [])), "editor entry list omitted the synthetic entry")
    editor_detail = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(editor_detail.get("data") == initial_data, "editor entry detail did not match the created payload")

    version_one = request_json(
        base_url,
        "GET",
        f"{revision_path}/1",
        token=editor_token,
        organization_id=default_org_id,
    )
    require(version_one.get("data") == initial_data and version_one.get("source") == "content_change", "creation did not capture the initial payload revision")

    viewer_list = request_json(base_url, "GET", list_path, token=viewer_token, organization_id=default_org_id)
    require(any(item.get("id") == entry_id for item in viewer_list.get("data", [])), "viewer could not read the entry list")
    viewer_detail = request_json(base_url, "GET", entry_path, token=viewer_token, organization_id=default_org_id)
    require(viewer_detail.get("id") == entry_id, "viewer could not read entry detail")
    request_json(base_url, "GET", revision_path, token=viewer_token, organization_id=default_org_id, expected_status=403)
    request_json(base_url, "GET", f"{revision_path}/1", token=viewer_token, organization_id=default_org_id, expected_status=403)
    request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": initial_data},
        token=viewer_token,
        organization_id=default_org_id,
        expected_status=403,
    )
    request_json(
        base_url,
        "POST",
        f"{entry_path}/publish",
        token=viewer_token,
        organization_id=default_org_id,
        expected_status=403,
    )
    request_json(
        base_url,
        "POST",
        f"{revision_path}/1/restore",
        body={"expected_version": 1},
        token=viewer_token,
        organization_id=default_org_id,
        expected_status=403,
    )
    request_json(base_url, "GET", revision_path, organization_id=default_org_id, expected_status=401)
    request_json(
        base_url,
        "POST",
        f"{entry_path}/publish",
        token=author_token,
        organization_id=default_org_id,
        expected_status=403,
    )
    author_history = request_json(base_url, "GET", revision_path, token=author_token, organization_id=default_org_id)
    require([item.get("version") for item in author_history.get("data", [])] == [1], "author could not read writer-scoped revision metadata")
    print("PASS: editor and author history access; viewer read-only restrictions; anonymous history denial; author publish denial")

    version_two_data = {"title": f"Synthetic sequential update {nonce}", "slug": initial_data["slug"]}
    version_two = request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": version_two_data, "expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
    )
    require(version_two.get("version") == 2 and version_two.get("data") == version_two_data, "sequential content update did not save version 2")

    stale_put_data = {"title": f"Synthetic stale write {nonce}", "slug": initial_data["slug"]}
    request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": stale_put_data, "expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=409,
    )
    after_stale_put = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(
        after_stale_put.get("version") == 2 and after_stale_put.get("data") == version_two_data,
        "stale expected_version PUT changed the entry",
    )
    print("PASS: optional PUT expected_version rejects stale writes and preserves the entry")

    payloads = [
        {"title": f"Synthetic concurrent A {nonce}", "slug": initial_data["slug"]},
        {"title": f"Synthetic concurrent B {nonce}", "slug": initial_data["slug"]},
    ]
    barrier = threading.Barrier(2)

    def concurrent_update(data: dict[str, str]) -> dict[str, Any]:
        barrier.wait(timeout=10)
        return request_json(
            base_url,
            "PUT",
            entry_path,
            body={"data": data},
            token=editor_token,
            organization_id=default_org_id,
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(concurrent_update, payload) for payload in payloads]
        concurrent_results = [future.result(timeout=45) for future in futures]

    require(sorted(item.get("version", -1) for item in concurrent_results) == [3, 4], "concurrent edits were not assigned distinct ordered versions")
    for result in concurrent_results:
        require(result.get("data") in payloads, "concurrent edit response did not contain one submitted payload")

    expected_data_by_version = {
        1: initial_data,
        2: version_two_data,
        **{item["version"]: item["data"] for item in concurrent_results},
    }
    history = assert_revision_history(base_url, editor_token, default_org_id, type_slug, entry_id, [4, 3, 2, 1])
    for version in (1, 2, 3, 4):
        revision = request_json(
            base_url,
            "GET",
            f"{revision_path}/{version}",
            token=editor_token,
            organization_id=default_org_id,
        )
        require(revision.get("version") == version, "revision detail returned the wrong version")
        require(revision.get("data") == expected_data_by_version[version], "revision payload did not match the ordered write response")
        require(revision.get("source") == "content_change", "revision detail had an unexpected source")
    require([item["version"] for item in history] == [4, 3, 2, 1], "revision metadata ordering changed during detail reads")
    assert_revision_cursor_pagination(base_url, editor_token, default_org_id, type_slug, entry_id, [4, 3, 2, 1])
    print("PASS: content update revisions preserve the payloads and versions of two concurrent serialized writes")

    latest_payload = max(concurrent_results, key=lambda item: item["version"])["data"]
    before_failed_write = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    failure_marker = f"rollback-{nonce}"
    poison_version = install_revision_conflict_fixture(
        os.environ["ZINHAR_HTTP_TEST_DATABASE_URL"],
        default_org_id,
        entry_id,
        editor_id,
        failure_marker,
    )
    try:
        require(poison_version == before_failed_write["version"] + 1, "revision-conflict fixture targeted the wrong next version")
        failed_data = {"title": f"Synthetic should roll back {nonce}", "slug": initial_data["slug"]}
        request_json(
            base_url,
            "PUT",
            entry_path,
            body={"data": failed_data},
            token=editor_token,
            organization_id=default_org_id,
            expected_status=409,
        )
        after_failed_write = request_json(
            base_url,
            "GET",
            entry_path,
            token=editor_token,
            organization_id=default_org_id,
        )
        require(
            after_failed_write.get("version") == before_failed_write.get("version")
            and after_failed_write.get("data") == before_failed_write.get("data"),
            "failed revision capture did not roll back the entry payload and version",
        )
        failed_history = request_json(
            base_url,
            "GET",
            f"{revision_path}?limit=10",
            token=editor_token,
            organization_id=default_org_id,
        )
        failed_revision = request_json(
            base_url,
            "GET",
            f"{revision_path}/{poison_version}",
            token=editor_token,
            organization_id=default_org_id,
        )
        require(
            [item.get("version") for item in failed_history.get("data", [])]
            == [poison_version, 4, 3, 2, 1]
            and failed_revision.get("data") == {"_smoke_rollback_fixture": failure_marker},
            "failed content write changed the preexisting revision history",
        )
    finally:
        remove_revision_conflict_fixture(
            os.environ["ZINHAR_HTTP_TEST_DATABASE_URL"],
            default_org_id,
            entry_id,
            poison_version,
            failure_marker,
        )
    after_fixture_removal = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(
        after_fixture_removal.get("version") == before_failed_write.get("version")
        and after_fixture_removal.get("data") == before_failed_write.get("data"),
        "entry changed after failed-write fixture cleanup",
    )
    assert_revision_history(base_url, editor_token, default_org_id, type_slug, entry_id, [4, 3, 2, 1])
    print("PASS: API failed revision capture rolls back the content write and version")

    no_op = request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": latest_payload},
        token=editor_token,
        organization_id=default_org_id,
    )
    require(no_op.get("version") == 5 and no_op.get("data") == latest_payload, "no-op PUT did not preserve content while advancing the entry counter")
    versions_after_no_op = assert_revision_history(base_url, editor_token, default_org_id, type_slug, entry_id, [4, 3, 2, 1])
    require(len(versions_after_no_op) == 4, "no-op PUT created a payload revision")

    request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": 5},
        token=editor_token,
        organization_id=second_org_id,
        expected_status=404,
    )
    after_cross_tenant_restore = request_json(
        base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id
    )
    require(
        after_cross_tenant_restore.get("version") == 5
        and after_cross_tenant_restore.get("data") == latest_payload,
        "an organization switch exposed or changed another organization's entry",
    )
    after_foreign_entry = request_json(
        base_url, "GET", foreign_entry_path, token=editor_token, organization_id=second_org_id
    )
    require(
        after_foreign_entry.get("id") == foreign_entry["id"]
        and after_foreign_entry.get("version") == 1
        and after_foreign_entry.get("data") == foreign_entry["data"],
        "a cross-tenant restore attempt changed the second organization's entry",
    )

    restore_failure_marker = f"restore-rollback-{nonce}"
    restore_poison_version = install_revision_conflict_fixture(
        os.environ["ZINHAR_HTTP_TEST_DATABASE_URL"],
        default_org_id,
        entry_id,
        editor_id,
        restore_failure_marker,
        "restore",
    )
    try:
        require(
            restore_poison_version == after_cross_tenant_restore["version"] + 1,
            "restore-conflict fixture targeted the wrong next version",
        )
        request_json(
            base_url,
            "POST",
            f"{revision_path}/2/restore",
            body={"expected_version": 5},
            token=editor_token,
            organization_id=default_org_id,
            expected_status=409,
        )
        after_failed_restore = request_json(
            base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id
        )
        require(
            after_failed_restore.get("version") == 5
            and after_failed_restore.get("data") == latest_payload,
            "failed restore revision capture did not roll back the entry payload and version",
        )
        failed_restore_history = request_json(
            base_url, "GET", revision_path, token=editor_token, organization_id=default_org_id
        )
        require(
            [item.get("version") for item in failed_restore_history.get("data", [])]
            == [restore_poison_version, 4, 3, 2, 1],
            "failed restore changed its preexisting revision history",
        )
        failed_restore_audit = request_json(
            base_url,
            "GET",
            "/api/organizations/current/audit-logs?limit=100",
            token=owner_token,
            organization_id=default_org_id,
        )
        require(
            not any(
                item.get("action") == "content.entry.revision.restore"
                and item.get("entity_id") == entry_id
                for item in failed_restore_audit
            ),
            "failed restore left an audit event behind",
        )
    finally:
        remove_revision_conflict_fixture(
            os.environ["ZINHAR_HTTP_TEST_DATABASE_URL"],
            default_org_id,
            entry_id,
            restore_poison_version,
            restore_failure_marker,
            "restore",
        )
    assert_revision_history(base_url, editor_token, default_org_id, type_slug, entry_id, [4, 3, 2, 1])
    print("PASS: viewer and switched-organization restores are denied, and failed restore capture rolls back cleanly")

    restored = request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": 5},
        token=editor_token,
        organization_id=default_org_id,
    )
    require(
        restored.get("version") == 6
        and restored.get("status") == "draft"
        and restored.get("data") == version_two_data,
        "revision restore did not create a new draft version from the selected payload",
    )
    request_json(
        base_url,
        "POST",
        f"{revision_path}/999999/restore",
        body={"expected_version": 6},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=404,
    )
    after_missing_revision_restore = request_json(
        base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id
    )
    require(
        after_missing_revision_restore.get("version") == 6
        and after_missing_revision_restore.get("data") == version_two_data,
        "missing revision restore changed the entry",
    )
    restore_revision = request_json(
        base_url,
        "GET",
        f"{revision_path}/6",
        token=editor_token,
        organization_id=default_org_id,
    )
    require(
        restore_revision.get("source") == "restore" and restore_revision.get("data") == version_two_data,
        "restored payload was not captured as a fresh restore revision",
    )
    restored_history = assert_revision_history(
        base_url,
        editor_token,
        default_org_id,
        type_slug,
        entry_id,
        [6, 4, 3, 2, 1],
        {6: "restore"},
    )
    require(restored_history[0].get("source") == "restore", "restore source was absent from revision metadata")

    request_json(
        base_url,
        "POST",
        f"{revision_path}/1/restore",
        body={"expected_version": 5},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=409,
    )
    request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": stale_put_data, "expected_version": 5},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=409,
    )
    after_stale_restore = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(
        after_stale_restore.get("version") == 6 and after_stale_restore.get("data") == version_two_data,
        "stale restore or stale save changed the current entry",
    )

    current_fields = content_type["fields"]
    request_json(
        base_url,
        "PUT",
        f"/api/content-types/{content_type['id']}",
        body={
            "name": content_type["name"],
            "slug": content_type["slug"],
            "fields": {"fields": [{"name": "slug", "label": "Slug", "type": "slug", "required": True}]},
        },
        token=editor_token,
        organization_id=default_org_id,
    )
    request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": 6},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=422,
    )
    after_incompatible_restore = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(
        after_incompatible_restore.get("version") == 6 and after_incompatible_restore.get("data") == version_two_data,
        "incompatible historical fields changed the current entry",
    )
    request_json(
        base_url,
        "PUT",
        f"/api/content-types/{content_type['id']}",
        body={"name": content_type["name"], "slug": content_type["slug"], "fields": current_fields},
        token=editor_token,
        organization_id=default_org_id,
    )
    version_seven_data = {"title": f"Synthetic current after restore {nonce}", "slug": initial_data["slug"]}
    version_seven = request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": version_seven_data, "expected_version": 6},
        token=editor_token,
        organization_id=default_org_id,
    )
    require(version_seven.get("version") == 7 and version_seven.get("data") == version_seven_data, "current expected_version PUT failed after restore")
    assert_revision_history(
        base_url,
        editor_token,
        default_org_id,
        type_slug,
        entry_id,
        [7, 6, 4, 3, 2, 1],
        {6: "restore"},
    )

    media_type = request_json(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": f"Synthetic Media Reference {nonce}",
            "slug": f"v4-media-ref-{nonce}",
            "fields": {"fields": [{"name": "asset", "type": "media", "allowed_types": ["image/*"]}]},
        },
        token=editor_token,
        organization_id=default_org_id,
    )
    media_type_slug = media_type["slug"]
    missing_media_data = {"asset": str(uuid.uuid4())}
    media_entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(media_type_slug, safe='')}",
        body={"data": missing_media_data},
        token=editor_token,
        organization_id=default_org_id,
    )
    media_entry_path = f"/api/entries/{urllib.parse.quote(media_type_slug, safe='')}/{media_entry['id']}"
    request_json(
        base_url,
        "POST",
        f"{media_entry_path}/revisions/1/restore",
        body={"expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=422,
    )
    after_missing_media = request_json(base_url, "GET", media_entry_path, token=editor_token, organization_id=default_org_id)
    require(after_missing_media.get("version") == 1 and after_missing_media.get("data") == missing_media_data, "missing media reference changed the entry during restore")

    relation_type = request_json(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": f"Synthetic Relation Reference {nonce}",
            "slug": f"v4-relation-ref-{nonce}",
            "fields": {"fields": [{"name": "related", "type": "relation", "target_type": type_slug}]},
        },
        token=editor_token,
        organization_id=default_org_id,
    )
    relation_type_slug = relation_type["slug"]
    valid_relation_data = {"related": entry_id}
    valid_relation_entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}",
        body={"data": valid_relation_data},
        token=editor_token,
        organization_id=default_org_id,
    )
    valid_relation_path = f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}/{valid_relation_entry['id']}"
    valid_relation_restore = request_json(
        base_url,
        "POST",
        f"{valid_relation_path}/revisions/1/restore",
        body={"expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
    )
    require(
        valid_relation_restore.get("version") == 2
        and valid_relation_restore.get("data") == valid_relation_data,
        "restore rejected a valid same-organization relation reference",
    )

    missing_relation_data = {"related": str(uuid.uuid4())}
    relation_entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}",
        body={"data": missing_relation_data},
        token=editor_token,
        organization_id=default_org_id,
    )
    relation_entry_path = f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}/{relation_entry['id']}"
    request_json(
        base_url,
        "POST",
        f"{relation_entry_path}/revisions/1/restore",
        body={"expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=422,
    )
    after_missing_relation = request_json(base_url, "GET", relation_entry_path, token=editor_token, organization_id=default_org_id)
    require(after_missing_relation.get("version") == 1 and after_missing_relation.get("data") == missing_relation_data, "missing relation reference changed the entry during restore")

    cross_tenant_relation_data = {"related": foreign_entry["id"]}
    cross_tenant_relation = request_json(
        base_url,
        "POST",
        f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}",
        body={"data": cross_tenant_relation_data},
        token=editor_token,
        organization_id=default_org_id,
    )
    cross_tenant_relation_path = f"/api/entries/{urllib.parse.quote(relation_type_slug, safe='')}/{cross_tenant_relation['id']}"
    request_json(
        base_url,
        "POST",
        f"{cross_tenant_relation_path}/revisions/1/restore",
        body={"expected_version": 1},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=422,
    )
    after_cross_tenant_reference_restore = request_json(
        base_url,
        "GET",
        cross_tenant_relation_path,
        token=editor_token,
        organization_id=default_org_id,
    )
    require(
        after_cross_tenant_reference_restore.get("version") == 1
        and after_cross_tenant_reference_restore.get("data") == cross_tenant_relation_data,
        "cross-tenant relation reference changed the entry during restore",
    )
    print("PASS: draft restore validates the current schema and same-organization media/relation references")

    audit_logs = request_json(
        base_url,
        "GET",
        "/api/organizations/current/audit-logs?limit=100",
        token=owner_token,
        organization_id=default_org_id,
    )
    restore_audit = next(
        (
            item
            for item in audit_logs
            if item.get("action") == "content.entry.revision.restore" and item.get("entity_id") == entry_id
        ),
        None,
    )
    require(
        restore_audit is not None
        and restore_audit.get("metadata", {}).get("source_version") == 2
        and restore_audit.get("metadata", {}).get("restored_version") == 6
        and "data" not in restore_audit.get("metadata", {}),
        "restore audit event was absent or contained payload data",
    )
    print("PASS: restore records an atomic metadata-only audit event")

    review = request_json(
        base_url,
        "POST",
        f"{entry_path}/submit-review",
        token=editor_token,
        organization_id=default_org_id,
    )
    require(review.get("version") == 8 and review.get("status") == "pending_review", "workflow transition to review did not advance the entry counter")
    request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": 8},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=409,
    )
    after_pending_review_restore = request_json(
        base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id
    )
    require(
        after_pending_review_restore.get("status") == "pending_review"
        and after_pending_review_restore.get("version") == 8
        and after_pending_review_restore.get("data") == version_seven_data,
        "revision restore changed an entry pending review",
    )
    published = request_json(
        base_url,
        "POST",
        f"{entry_path}/publish",
        token=editor_token,
        organization_id=default_org_id,
    )
    require(published.get("version") == 9 and published.get("status") == "published", "editor could not publish the synthetic review entry")
    revisions_after_workflow = assert_revision_history(
        base_url,
        editor_token,
        default_org_id,
        type_slug,
        entry_id,
        [7, 6, 4, 3, 2, 1],
        {6: "restore"},
    )
    require(len(revisions_after_workflow) == 6, "no-op or workflow-only transitions created a payload revision")
    print("PASS: unchanged PUT, review and publish advance the entry counter without adding payload revisions")

    public_list = request_json(base_url, "GET", f"/api/v1/content/{encoded_type}")
    public_item = next((item for item in public_list.get("data", []) if item.get("id") == entry_id), None)
    require(public_item is not None, "public delivery list omitted the published synthetic entry")
    require(public_item.get("data") == version_seven_data, "public delivery list did not return the published content")
    public_detail = request_json(base_url, "GET", f"/api/v1/content/{encoded_type}/{entry_id}")
    require(public_detail.get("id") == entry_id and public_detail.get("data") == version_seven_data, "public delivery detail did not return the published content")
    assert_no_history_metadata(public_list)
    assert_no_history_metadata(public_detail)
    request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": 9},
        token=editor_token,
        organization_id=default_org_id,
        expected_status=409,
    )
    after_published_restore = request_json(base_url, "GET", entry_path, token=editor_token, organization_id=default_org_id)
    require(
        after_published_restore.get("status") == "published"
        and after_published_restore.get("version") == 9
        and after_published_restore.get("data") == version_seven_data,
        "revision restore changed a published entry",
    )
    public_after_rejected_restore = request_json(base_url, "GET", f"/api/v1/content/{encoded_type}/{entry_id}")
    require(public_after_rejected_restore.get("data") == version_seven_data, "rejected published restore changed public delivery")
    print("PASS: public list/detail expose published content without revision history metadata")

    assert_system_slug_restore(base_url, editor_token, default_org_id, nonce)


def assert_system_slug_restore(
    base_url: str,
    editor_token: str,
    organization_id: str,
    nonce: str,
) -> None:
    type_slug = f"portable-restore-{nonce}"
    content_type = request_json(
        base_url,
        "POST",
        "/api/content-types",
        body={
            "name": f"Synthetic Portable Restore {nonce}",
            "slug": type_slug,
            "fields": {
                "fields": [
                    {"name": "title", "label": "Title", "type": "text", "required": True},
                    {"name": "checks", "label": "Checks", "type": "number"},
                    {"name": "enabled", "label": "Enabled", "type": "boolean"},
                ]
            },
        },
        token=editor_token,
        organization_id=organization_id,
    )
    require(content_type.get("slug") == type_slug, "portable model with no declared slug was not created")
    model_fields_document = content_type.get("fields")
    model_fields = (
        model_fields_document.get("fields")
        if isinstance(model_fields_document, dict)
        else None
    )
    require(
        isinstance(model_fields, list)
        and all(isinstance(field, dict) for field in model_fields)
        and {field.get("name") for field in model_fields} == {"title", "checks", "enabled"},
        "portable regression model must contain only title/checks/enabled fields",
    )

    original_input = {
        "title": f"Synthetic portable restore original {nonce}",
        "checks": 3,
        "enabled": True,
    }
    original_data = {
        **original_input,
        "slug": f"synthetic-portable-restore-original-{nonce}",
    }
    entry = request_json(
        base_url,
        "POST",
        f"/api/entries/{type_slug}",
        body={"data": original_input},
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        entry.get("status") == "draft"
        and entry.get("version") == 1
        and entry.get("data") == original_data,
        "normal create did not persist the SEO plugin's generated slug on the portable model",
    )
    entry_id = entry["id"]
    entry_path = f"/api/entries/{type_slug}/{entry_id}"
    revision_path = f"{entry_path}/revisions"
    original_revision = request_json(
        base_url,
        "GET",
        f"{revision_path}/1",
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        original_revision.get("source") == "content_change"
        and original_revision.get("data") == original_data,
        "initial portable-model revision did not retain its generated slug",
    )

    changed_input = {
        "title": f"Synthetic portable restore changed {nonce}",
        "checks": 9,
        "enabled": False,
    }
    changed_data = {
        **changed_input,
        "slug": f"synthetic-portable-restore-changed-{nonce}",
    }
    changed = request_json(
        base_url,
        "PUT",
        entry_path,
        body={"data": changed_input, "expected_version": 1},
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        changed.get("version") == 2 and changed.get("data") == changed_data,
        "normal portable-model edit did not persist its generated slug",
    )

    restored = request_json(
        base_url,
        "POST",
        f"{revision_path}/1/restore",
        body={"expected_version": 2},
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        restored.get("status") == "draft"
        and restored.get("version") == 3
        and restored.get("data") == original_data,
        "draft restore did not exactly recover the unmodeled system-generated slug",
    )
    readback = request_json(
        base_url,
        "GET",
        entry_path,
        token=editor_token,
        organization_id=organization_id,
    )
    restore_revision = request_json(
        base_url,
        "GET",
        f"{revision_path}/3",
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        readback.get("data") == original_data
        and restore_revision.get("source") == "restore"
        and restore_revision.get("data") == original_data,
        "entry or fresh restore revision did not read back the exact original slug and payload",
    )
    assert_revision_history(
        base_url,
        editor_token,
        organization_id,
        type_slug,
        entry_id,
        [3, 2, 1],
        {3: "restore"},
    )

    published = request_json(
        base_url,
        "POST",
        f"{entry_path}/publish",
        token=editor_token,
        organization_id=organization_id,
    )
    require(
        published.get("status") == "published" and published.get("data") == original_data,
        "publishing the restored draft changed its generated slug",
    )
    public_by_slug = request_json(
        base_url,
        "GET",
        f"/api/v1/content/{type_slug}/{original_data['slug']}",
    )
    require(
        public_by_slug.get("id") == entry_id and public_by_slug.get("data") == original_data,
        "public slug URL did not resolve the restored content exactly",
    )
    request_json(
        base_url,
        "POST",
        f"{revision_path}/2/restore",
        body={"expected_version": published["version"]},
        token=editor_token,
        organization_id=organization_id,
        expected_status=409,
    )
    after_published_restore = request_json(
        base_url,
        "GET",
        entry_path,
        token=editor_token,
        organization_id=organization_id,
    )
    assert_revision_history(
        base_url,
        editor_token,
        organization_id,
        type_slug,
        entry_id,
        [3, 2, 1],
        {3: "restore"},
    )
    public_after_published_restore = request_json(
        base_url,
        "GET",
        f"/api/v1/content/{type_slug}/{original_data['slug']}",
    )
    require(
        after_published_restore.get("status") == "published"
        and after_published_restore.get("data") == original_data
        and public_after_published_restore.get("id") == entry_id
        and public_after_published_restore.get("data") == original_data,
        "rejected restore changed the published content or its public slug URL",
    )
    print("PASS: portable model without a slug field restores exact system slug; published slug URL remains stable")


def print_help() -> None:
    print(
        "Usage: python3 backend/tests/entry_revisions_http_smoke.py\n"
        "Requires local PostgreSQL 16 (psql), Redis 7, and a ready API using the same test URLs.\n"
        "Required environment: DATABASE_URL, ZINHAR_HTTP_TEST_DATABASE_URL, REDIS_URL.\n"
        "Owner credentials: ZINHAR_HTTP_TEST_OWNER_EMAIL and ZINHAR_HTTP_TEST_OWNER_PASSWORD.\n"
        "Optional environment: ZINHAR_HTTP_TEST_BASE_URL (default http://127.0.0.1:8080).\n"
        "Only loopback services and an empty zinhar_revision_http_test database are accepted."
    )


def main(arguments: list[str]) -> int:
    if arguments in (["--help"], ["-h"]):
        print_help()
        return 0
    if arguments:
        print_help()
        return 2

    database_url = os.environ.get("ZINHAR_HTTP_TEST_DATABASE_URL", "")
    backend_database_url = os.environ.get("DATABASE_URL", "")
    redis_url = os.environ.get("REDIS_URL", "")
    api_base = os.environ.get("ZINHAR_HTTP_TEST_BASE_URL", "http://127.0.0.1:8080")
    owner_email = os.environ.get("ZINHAR_HTTP_TEST_OWNER_EMAIL", "")
    owner_password = os.environ.get("ZINHAR_HTTP_TEST_OWNER_PASSWORD", "")
    require(bool(database_url), "set ZINHAR_HTTP_TEST_DATABASE_URL to the disposable PostgreSQL 16 test database")
    require(bool(backend_database_url), "set DATABASE_URL to the API's database URL")
    require(database_url == backend_database_url, "DATABASE_URL and ZINHAR_HTTP_TEST_DATABASE_URL must match exactly")
    require(bool(redis_url), "set REDIS_URL to the API's local Redis 7 service")
    require(bool(owner_email) and bool(owner_password), "set the fresh disposable test owner's email and password")

    base_url = validate_api_base(api_base)
    preflight_database(database_url, owner_email)
    preflight_redis(redis_url)

    ready = request_json(base_url, "GET", "/ready")
    require(isinstance(ready, dict), "the local API readiness response was not an object")
    require(ready.get("status") == "ready", "the local API readiness check did not report ready")
    default_org_id = str(uuid.UUID(str(_default_organization_from_seed(database_url))))
    run_smoke(base_url, default_org_id, owner_email, owner_password)
    print("PASS: all authenticated Phase B/C HTTP smoke checks completed against disposable synthetic data")
    print("NOTE: retain or discard this entire disposable test database; no API-created data was deleted.")
    return 0


def _default_organization_from_seed(database_url: str) -> str:
    # Use the database only for the already-verified default organization ID;
    # all feature actions, identities and content are exercised through HTTP.
    sql = "SELECT id::text FROM organizations WHERE slug = 'default';"
    result = run_psql(database_url, sql, timeout=10)
    require(result.returncode == 0, "could not read the synthetic default organization id")
    value = result.stdout.strip()
    try:
        uuid.UUID(value)
    except ValueError as error:
        raise SmokeError("default organization id was not a UUID") from error
    return value


if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except SmokeError as error:
        print(f"BLOCKED: {error}", file=sys.stderr)
        raise SystemExit(2)
