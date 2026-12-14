#!/bin/sh
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
test_db_url=${ZINHAR_TEST_DATABASE_URL:?Set ZINHAR_TEST_DATABASE_URL to a fresh disposable database named zinhar_revision_test}
test_db_name=$(psql "$test_db_url" -X -qAt -c 'SELECT current_database()')
if [ "$test_db_name" != 'zinhar_revision_test' ]; then
  printf '%s\n' 'Refusing to run revision smoke outside the isolated zinhar_revision_test database.' >&2
  exit 2
fi

existing_schema=$(psql "$test_db_url" -X -qAt -c "SELECT to_regclass('public.content_entries') IS NOT NULL OR to_regclass('public._sqlx_migrations') IS NOT NULL")
if [ "$existing_schema" = 't' ]; then
  printf '%s\n' 'Refusing to run: target database already contains a ZinharCMS schema.' >&2
  exit 2
fi

for migration in "$repo_root"/backend/migrations/0*.sql; do
  case "$migration" in
    */0027_v4_entry_revisions.sql) break ;;
  esac
  psql "$test_db_url" -X -q --set ON_ERROR_STOP=1 --single-transaction --file "$migration"
done

psql "$test_db_url" -X -q --set ON_ERROR_STOP=1 --file "$repo_root/backend/tests/sql/entry_revisions_upgrade_fixture.sql"
psql "$test_db_url" -X -q --set ON_ERROR_STOP=1 --single-transaction --file "$repo_root/backend/migrations/0027_v4_entry_revisions.sql"
psql "$test_db_url" -X -q --set ON_ERROR_STOP=1 --single-transaction --file "$repo_root/backend/migrations/0028_v4_entry_revision_restore_source.sql"
psql "$test_db_url" -X -q --set ON_ERROR_STOP=1 --file "$repo_root/backend/tests/sql/entry_revisions_assertions.sql"

printf '%s\n' 'PASS: revision migration upgrade, restore source, retention bounds, tenant RLS, unchanged quota counts, rollback-compatible legacy write, and entry/content-type/organization cascades.'
