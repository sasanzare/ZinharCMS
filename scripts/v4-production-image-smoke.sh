#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
: "${GITHUB_SHA:?The workflow commit SHA is required}"
: "${V3_BASE_SHA:?The verified V3 baseline SHA is required}"
: "${V3_SOURCE_DIR:?The V3 checkout path is required}"

V4_BACKEND_IMAGE="zinhar-v4-backend:${GITHUB_SHA}"
V4_FRONTEND_IMAGE="zinhar-v4-frontend:${GITHUB_SHA}"
V3_BACKEND_IMAGE="zinhar-v3-backend:${V3_BASE_SHA}"
DB_USER="cms_user"
DB_PASSWORD="synthetic-local-only-password"
JWT_SECRET="synthetic-local-only-jwt-secret-at-least-32-characters"
RUN_SUFFIX="${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-${RANDOM}"
RUN_PREFIX="zinhar-v4-${RUN_SUFFIX}"
NETWORK="${RUN_PREFIX}-internal"
POSTGRES_CONTAINER="${RUN_PREFIX}-postgres"
REDIS_CONTAINER="${RUN_PREFIX}-redis"
FRESH_API_CONTAINER="${RUN_PREFIX}-fresh-api"
V3_API_CONTAINER="${RUN_PREFIX}-v3-api"
V4_API_CONTAINER="${RUN_PREFIX}-v4-api"
RESTORED_V3_API_CONTAINER="${RUN_PREFIX}-restored-v3-api"
FRONTEND_CONTAINER="${RUN_PREFIX}-frontend"
HTTP_CLIENT_CONTAINER="${RUN_PREFIX}-http-client"
WORK_DIR="$(mktemp -d)"
BACKUP_FILE="${WORK_DIR}/v3-upgrade.dump"
BACKUP_IN_CONTAINER="/tmp/${RUN_PREFIX}-v3-upgrade.dump"

cleanup() {
  local status="$1"
  if (( status != 0 )); then
    for container in "$FRONTEND_CONTAINER" "$RESTORED_V3_API_CONTAINER" "$V4_API_CONTAINER" \
      "$V3_API_CONTAINER" "$FRESH_API_CONTAINER" "$HTTP_CLIENT_CONTAINER" \
      "$REDIS_CONTAINER" "$POSTGRES_CONTAINER"; do
      if docker inspect "$container" >/dev/null 2>&1; then
        echo "--- logs: $container ---" >&2
        docker logs "$container" >&2 || true
      fi
    done
  fi
  for container in "$FRONTEND_CONTAINER" "$RESTORED_V3_API_CONTAINER" "$V4_API_CONTAINER" \
    "$V3_API_CONTAINER" "$FRESH_API_CONTAINER" "$HTTP_CLIENT_CONTAINER" \
    "$REDIS_CONTAINER" "$POSTGRES_CONTAINER"; do
    docker rm -f "$container" >/dev/null 2>&1 || true
  done
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  rm -rf "$WORK_DIR"
}
trap 'status=$?; trap - EXIT; cleanup "$status"; exit "$status"' EXIT

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

echo "Candidate commit: ${GITHUB_SHA}"
echo "Supported V3 baseline: ${V3_BASE_SHA}"
echo "Runner architecture: $(uname -m)"
docker version --format 'Docker server: {{.Server.Version}}'
docker compose version

V3_SOURCE_DIR="$(cd "$V3_SOURCE_DIR" && pwd)"
test "$(git -C "$V3_SOURCE_DIR" rev-parse HEAD)" = "$V3_BASE_SHA" \
  || fail "V3 checkout does not match its pinned baseline"

ENV_FILE="${WORK_DIR}/compose.env"
cat > "$ENV_FILE" <<'ENV'
POSTGRES_DB=cms_prod
POSTGRES_USER=cms_user
POSTGRES_PASSWORD=synthetic-local-only-password
DATABASE_URL=postgres://cms_user:synthetic-local-only-password@postgres:5432/cms_prod?sslmode=disable
REDIS_URL=redis://redis:6379
JWT_SECRET=synthetic-local-only-jwt-secret-at-least-32-characters
CORS_ORIGIN=http://localhost:5173
VITE_API_URL=http://localhost:8080
ENV
chmod 600 "$ENV_FILE"

echo "Validating production Compose configuration"
docker compose --project-name zinhar-v4-staging --env-file "$ENV_FILE" \
  -f docker-compose.prod.yml config --quiet

echo "Building V4 production backend and frontend images from Dockerfile.prod"
docker build --pull --file backend/Dockerfile.prod --tag "$V4_BACKEND_IMAGE" backend
docker build --pull --file frontend/Dockerfile.prod \
  --build-arg VITE_API_URL=http://localhost:8080 --tag "$V4_FRONTEND_IMAGE" frontend

echo "Building the supported V3 production backend image from its pinned source"
docker build --pull --file "$V3_SOURCE_DIR/backend/Dockerfile.prod" \
  --tag "$V3_BACKEND_IMAGE" "$V3_SOURCE_DIR/backend"

echo "Pulling disposable PostgreSQL 16 and Redis 7 runtime images"
docker pull postgres:16-alpine
docker pull redis:7-alpine
docker pull python:3.13-alpine

for image in "$V4_BACKEND_IMAGE" "$V4_FRONTEND_IMAGE" "$V3_BACKEND_IMAGE" \
  postgres:16-alpine redis:7-alpine python:3.13-alpine; do
  docker image inspect "$image" \
    --format='image={{.RepoTags}} id={{.Id}} platform={{.Os}}/{{.Architecture}} size_bytes={{.Size}}'
done

echo "Starting disposable PostgreSQL 16 and Redis 7 on an internal-only Docker network"
docker network create --internal "$NETWORK" >/dev/null
cat > "${WORK_DIR}/http_smoke.py" <<'PY'
import json
import sys
from urllib.request import urlopen

operation, host = sys.argv[1:3]

def get(path, port=8080):
    with urlopen(f"http://{host}:{port}{path}", timeout=8) as response:
        return response.read()

if operation == "ready":
    result = json.loads(get("/ready"))
    checks = result.get("checks", [])
    assert result.get("status") == "ready" and checks and all(c.get("ok") is True for c in checks), result
elif operation == "v4-delivery":
    result = json.loads(get("/api/v1/content/rehearsal-article/synthetic-v3-entry"))
    expected = {"title": "Synthetic V3 entry", "body": "v3-to-v4 rehearsal payload", "slug": "synthetic-v3-entry"}
    assert result["type_slug"] == "rehearsal-article"
    assert result["version"] == 7
    assert result["data"] == expected
    assert not any("revision" in key.lower() for key in result)
    print("Published synthetic entry delivered unchanged; no revision metadata")
elif operation == "v3-delivery":
    result = json.loads(get("/api/v1/content/rehearsal-article/synthetic-v3-entry"))
    assert result["data"]["title"] == "Synthetic V3 entry"
    assert result["data"]["body"] == "v3-to-v4 rehearsal payload"
    print("Restored V3 application served the preserved synthetic entry")
elif operation == "frontend":
    body = get("/", 80).decode("utf-8")
    assert "<title>ZinharCMS Admin</title>" in body
    print("Frontend production image served its built application")
else:
    raise SystemExit(f"unknown HTTP smoke operation: {operation}")
PY
docker run --detach --name "$HTTP_CLIENT_CONTAINER" --network "$NETWORK" \
  --volume "${WORK_DIR}:/test:ro" python:3.13-alpine \
  python -c 'import time; time.sleep(86400)' >/dev/null
docker run --detach --name "$POSTGRES_CONTAINER" --network "$NETWORK" --network-alias postgres \
  --env "POSTGRES_DB=cms_fresh" --env "POSTGRES_USER=$DB_USER" \
  --env "POSTGRES_PASSWORD=$DB_PASSWORD" postgres:16-alpine >/dev/null
docker run --detach --name "$REDIS_CONTAINER" --network "$NETWORK" --network-alias redis \
  redis:7-alpine redis-server --appendonly no >/dev/null

for _ in $(seq 1 90); do
  if docker exec "$POSTGRES_CONTAINER" pg_isready -U "$DB_USER" -d cms_fresh >/dev/null 2>&1; then break; fi
  sleep 2
done
docker exec "$POSTGRES_CONTAINER" pg_isready -U "$DB_USER" -d cms_fresh >/dev/null \
  || fail "disposable PostgreSQL did not become ready"
for _ in $(seq 1 60); do
  if docker exec "$REDIS_CONTAINER" redis-cli ping 2>/dev/null | grep -qx PONG; then break; fi
  sleep 1
done
docker exec "$REDIS_CONTAINER" redis-cli ping 2>/dev/null | grep -qx PONG \
  || fail "disposable Redis did not become ready"

http_smoke() {
  docker exec "$HTTP_CLIENT_CONTAINER" python /test/http_smoke.py "$@"
}
start_api() {
  local name="$1" image="$2" database="$3"
  docker run --detach --name "$name" --network "$NETWORK" \
    --network-alias "$name" \
    --env "DATABASE_URL=postgres://${DB_USER}:${DB_PASSWORD}@postgres:5432/${database}?sslmode=disable" \
    --env "REDIS_URL=redis://redis:6379" --env "JWT_SECRET=${JWT_SECRET}" \
    --env "CORS_ORIGIN=http://localhost:5173" --env "UPLOAD_DIR=/app/uploads" \
    --env "PORT=8080" "$image" >/dev/null
}
wait_for_api() {
  local name="$1"
  for _ in $(seq 1 120); do
    if http_smoke ready "$name" >/dev/null 2>&1; then
      echo "Ready: ${name} on the isolated Docker network"
      return 0
    fi
    if ! docker inspect --format '{{.State.Running}}' "$name" 2>/dev/null | grep -qx true; then
      echo "Container stopped before readiness: ${name}" >&2
      docker logs "$name" >&2 || true
      return 1
    fi
    sleep 2
  done
  echo "Timed out waiting for ${name} readiness" >&2
  docker logs "$name" >&2 || true
  return 1
}
db_query() {
  local database="$1" sql="$2"
  docker exec "$POSTGRES_CONTAINER" env "PGPASSWORD=${DB_PASSWORD}" \
    psql -X -q -A -t -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$database" -c "$sql"
}
create_database() {
  local database="$1"
  docker exec "$POSTGRES_CONTAINER" env "PGPASSWORD=${DB_PASSWORD}" \
    psql -X -q -v ON_ERROR_STOP=1 -U "$DB_USER" -d postgres \
    -c "CREATE DATABASE ${database} OWNER ${DB_USER}" >/dev/null
}
assert_migration_version() {
  local database="$1" expected="$2" actual
  actual="$(db_query "$database" 'SELECT max(version) FROM _sqlx_migrations WHERE success')"
  test "$actual" = "$expected" || fail "${database} migration version was ${actual}; expected ${expected}"
  echo "Migration version ${actual}: ${database}"
}

echo "Fresh install: starting V4 image against an empty database"
start_api "$FRESH_API_CONTAINER" "$V4_BACKEND_IMAGE" cms_fresh
wait_for_api "$FRESH_API_CONTAINER"
assert_migration_version cms_fresh 28
test "$(db_query cms_fresh "SELECT count(*) FROM users WHERE email = 'admin@example.com'")" = 1 \
  || fail "fresh install did not seed its default administrator"
test "$(db_query cms_fresh "SELECT count(*) FROM organizations WHERE slug = 'default'")" = 1 \
  || fail "fresh install did not seed its default organization"
echo "Fresh V4 installation passed (migrations, readiness, default user and organization)"
docker rm -f "$FRESH_API_CONTAINER" >/dev/null

echo "Starting V3 production image against a fresh database"
create_database cms_upgrade
start_api "$V3_API_CONTAINER" "$V3_BACKEND_IMAGE" cms_upgrade
wait_for_api "$V3_API_CONTAINER"
assert_migration_version cms_upgrade 26

echo "Seeding one deterministic synthetic published V3 entry"
docker exec -i "$POSTGRES_CONTAINER" env "PGPASSWORD=${DB_PASSWORD}" \
  psql -X -q -v ON_ERROR_STOP=1 -U "$DB_USER" -d cms_upgrade <<'SQL'
INSERT INTO content_types (id, name, slug, fields, created_by, organization_id)
SELECT 'a1000000-0000-4000-8000-000000000001',
       'V3 Rehearsal Article',
       'rehearsal-article',
       '{"fields":[{"name":"title","type":"text","required":true}]}'::jsonb,
       u.id,
       o.id
FROM users u CROSS JOIN organizations o
WHERE u.email = 'admin@example.com' AND o.slug = 'default';

INSERT INTO content_entries (id, type_id, organization_id, data, status, version, author_id, published_at)
SELECT 'a2000000-0000-4000-8000-000000000001', ct.id, ct.organization_id,
       '{"title":"Synthetic V3 entry","body":"v3-to-v4 rehearsal payload","slug":"synthetic-v3-entry"}'::jsonb,
       'published'::content_status, 7, u.id, now()
FROM content_types ct CROSS JOIN users u
WHERE ct.id = 'a1000000-0000-4000-8000-000000000001' AND u.email = 'admin@example.com';
SQL

EXPECTED_DATA='{"title":"Synthetic V3 entry","body":"v3-to-v4 rehearsal payload","slug":"synthetic-v3-entry"}'
ENTRY_ID='a2000000-0000-4000-8000-000000000001'
test "$(db_query cms_upgrade "SELECT count(*) FROM content_entries WHERE id = '${ENTRY_ID}' AND data = '${EXPECTED_DATA}'::jsonb")" = 1 \
  || fail "V3 synthetic content fixture was not created as expected"

echo "Taking a custom-format V3 database backup before migration"
docker exec "$POSTGRES_CONTAINER" env "PGPASSWORD=${DB_PASSWORD}" \
  pg_dump --format=custom --no-owner -U "$DB_USER" -d cms_upgrade > "$BACKUP_FILE"
test -s "$BACKUP_FILE" || fail "pre-upgrade backup is empty"
docker cp "$BACKUP_FILE" "${POSTGRES_CONTAINER}:${BACKUP_IN_CONTAINER}" >/dev/null
docker exec "$POSTGRES_CONTAINER" pg_restore --list "$BACKUP_IN_CONTAINER" >/dev/null
docker rm -f "$V3_API_CONTAINER" >/dev/null

echo "Upgrade: starting V4 image against the populated V3 database"
start_api "$V4_API_CONTAINER" "$V4_BACKEND_IMAGE" cms_upgrade
wait_for_api "$V4_API_CONTAINER"
assert_migration_version cms_upgrade 28
test "$(db_query cms_upgrade "SELECT count(*) FROM content_entries WHERE id = '${ENTRY_ID}' AND status = 'published' AND version = 7 AND data = '${EXPECTED_DATA}'::jsonb")" = 1 \
  || fail "V3 entry payload, status, version, or ID changed during migration"
test "$(db_query cms_upgrade "SELECT count(*) FROM content_entry_revisions WHERE entry_id = '${ENTRY_ID}' AND version = 7 AND source = 'baseline' AND data = '${EXPECTED_DATA}'::jsonb")" = 1 \
  || fail "V4 baseline revision did not preserve the V3 entry payload and version"
echo "V3-to-V4 migration passed (migrations 26 to 28, exact entry preservation, baseline revision)"

echo "Checking published entry through V4 public delivery"
http_smoke v4-delivery "$V4_API_CONTAINER"

echo "Starting and checking the V4 frontend production image"
docker run --detach --name "$FRONTEND_CONTAINER" --network "$NETWORK" \
  --network-alias "$FRONTEND_CONTAINER" "$V4_FRONTEND_IMAGE" >/dev/null
for _ in $(seq 1 30); do
  if http_smoke frontend "$FRONTEND_CONTAINER" >/dev/null 2>&1; then break; fi
  sleep 1
done
http_smoke frontend "$FRONTEND_CONTAINER"

echo "Restoring the pre-upgrade backup to a separate database"
create_database cms_restored
docker exec "$POSTGRES_CONTAINER" env "PGPASSWORD=${DB_PASSWORD}" \
  pg_restore --exit-on-error --clean --if-exists --no-owner \
  -U "$DB_USER" --role="$DB_USER" \
  --dbname=cms_restored "$BACKUP_IN_CONTAINER"
assert_migration_version cms_restored 26
test "$(db_query cms_restored "SELECT count(*) FROM content_entries WHERE id = '${ENTRY_ID}' AND data = '${EXPECTED_DATA}'::jsonb")" = 1 \
  || fail "restored V3 backup did not preserve the synthetic entry"

echo "Rollback rehearsal: starting the pinned V3 image on the restored pre-upgrade database"
docker rm -f "$V4_API_CONTAINER" >/dev/null
start_api "$RESTORED_V3_API_CONTAINER" "$V3_BACKEND_IMAGE" cms_restored
wait_for_api "$RESTORED_V3_API_CONTAINER"
assert_migration_version cms_restored 26
http_smoke v3-delivery "$RESTORED_V3_API_CONTAINER"
echo "Backup/rollback rehearsal passed using the isolated pre-upgrade database restore"
echo "All production image and synthetic staging checks passed"
