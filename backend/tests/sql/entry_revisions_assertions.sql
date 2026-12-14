DO $$
DECLARE
  fixture_records_before BIGINT;
  fixture_records_after BIGINT;
  revision_count BIGINT;
  min_revision_version INTEGER;
  max_revision_version INTEGER;
  saved_payload JSONB;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE oid = 'content_entry_revisions'::regclass
      AND relrowsecurity AND relforcerowsecurity
  ) THEN
    RAISE EXCEPTION 'revision table is missing forced RLS';
  END IF;

  IF (SELECT version FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> 7
     OR (SELECT status::text FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> 'published'
     OR (SELECT data FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> '{"title":"synthetic A"}'::jsonb
     OR (SELECT version FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000002') <> 12
     OR (SELECT status::text FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000002') <> 'draft' THEN
    RAISE EXCEPTION 'upgrade changed the legacy entry state';
  END IF;

  IF (SELECT count(*) FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000001' AND version = 7 AND source = 'baseline') <> 1
     OR (SELECT count(*) FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000002' AND version = 12 AND source = 'baseline') <> 1 THEN
    RAISE EXCEPTION 'upgrade did not create exactly one current-state baseline per old entry';
  END IF;

  SELECT data INTO saved_payload
  FROM content_entry_revisions
  WHERE entry_id = '30000000-0000-4000-8000-000000000001' AND version = 7;
  IF saved_payload <> '{"title":"synthetic A"}'::jsonb THEN
    RAISE EXCEPTION 'baseline payload does not match the pre-upgrade entry';
  END IF;

  IF (SELECT field_schema FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000001' AND version = 7) <> '{"fields":[]}'::jsonb THEN
    RAISE EXCEPTION 'baseline field schema does not match its content type';
  END IF;

  SELECT (SELECT count(*) FROM content_entries) + (SELECT count(*) FROM pages)
  INTO fixture_records_before;

  INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by)
  SELECT '11000000-0000-4000-8000-000000000001',
         '30000000-0000-4000-8000-000000000001',
         version,
         jsonb_build_object('title', 'synthetic revision ' || version),
         '{"fields":[]}'::jsonb,
         'content_change',
         '10000000-0000-4000-8000-000000000001'
  FROM generate_series(8, 62) AS revisions(version);

  INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by, captured_at)
  VALUES ('11000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 63,
          '{"title":"expired synthetic revision"}', '{"fields":[]}', 'content_change',
          '10000000-0000-4000-8000-000000000001', now() - interval '91 days');

  WITH ranked AS (
    SELECT id,
           row_number() OVER (ORDER BY version DESC, captured_at DESC) AS position
    FROM content_entry_revisions
    WHERE organization_id = '11000000-0000-4000-8000-000000000001'
      AND entry_id = '30000000-0000-4000-8000-000000000001'
      AND captured_at >= now() - make_interval(days => 90)
  )
  DELETE FROM content_entry_revisions revision
  WHERE revision.organization_id = '11000000-0000-4000-8000-000000000001'
    AND revision.entry_id = '30000000-0000-4000-8000-000000000001'
    AND (
      revision.captured_at < now() - make_interval(days => 90)
      OR EXISTS (SELECT 1 FROM ranked WHERE ranked.id = revision.id AND ranked.position > 50)
    );

  SELECT count(*), min(version), max(version)
  INTO revision_count, min_revision_version, max_revision_version
  FROM content_entry_revisions
  WHERE entry_id = '30000000-0000-4000-8000-000000000001';
  IF revision_count <> 50 OR min_revision_version <> 13 OR max_revision_version <> 62 THEN
    RAISE EXCEPTION '50-entry retention bound failed: count %, versions %..%',
      revision_count, min_revision_version, max_revision_version;
  END IF;

  IF EXISTS (
    SELECT 1 FROM content_entry_revisions
    WHERE entry_id = '30000000-0000-4000-8000-000000000001'
      AND captured_at < now() - interval '90 days'
  ) THEN
    RAISE EXCEPTION '90-day retention bound failed';
  END IF;

  SELECT (SELECT count(*) FROM content_entries) + (SELECT count(*) FROM pages)
  INTO fixture_records_after;
  IF fixture_records_before <> fixture_records_after THEN
    RAISE EXCEPTION 'revision rows changed existing content-quota source counts';
  END IF;

  UPDATE content_entries
  SET status = 'pending_review', version = version + 1
  WHERE id = '30000000-0000-4000-8000-000000000002';
  IF (SELECT version FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000002') <> 13
     OR (SELECT count(*) FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000002') <> 1 THEN
    RAISE EXCEPTION 'workflow-only version transition changed revision count';
  END IF;

  -- The pre-revision API update remains valid for rollback binaries. It may leave a
  -- history gap while those binaries are active, so reactivation requires reconciliation.
  UPDATE content_entries
  SET data = '{"title":"old binary synthetic update"}', version = version + 1
  WHERE id = '30000000-0000-4000-8000-000000000001';
  IF (SELECT version FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> 8
     OR (SELECT count(*) FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000001') <> 50 THEN
    RAISE EXCEPTION 'legacy entry write failed after additive migration';
  END IF;

  BEGIN
    UPDATE content_entries
    SET data = '{"title":"must roll back"}', version = version + 1
    WHERE id = '30000000-0000-4000-8000-000000000001';
  INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by)
    VALUES ('11000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 62,
            '{"title":"synthetic duplicate"}', '{"fields":[]}', 'content_change',
            '10000000-0000-4000-8000-000000000001');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  IF (SELECT version FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> 8
     OR (SELECT data FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001') <> '{"title":"old binary synthetic update"}'::jsonb THEN
    RAISE EXCEPTION 'failed revision capture did not roll back its entry update';
  END IF;
END $$;

CREATE ROLE zinhar_revision_test_app NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO zinhar_revision_test_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON content_entry_revisions, content_entries, content_types TO zinhar_revision_test_app;

BEGIN;
SET LOCAL ROLE zinhar_revision_test_app;
SELECT set_config('zinhar.organization_id', '11000000-0000-4000-8000-000000000001', true),
       set_config('zinhar.rls_bypass', 'false', true);
DO $$
DECLARE
  own_count BIGINT;
  other_count BIGINT;
BEGIN
  SELECT count(*) INTO own_count
  FROM content_entry_revisions
  WHERE organization_id = '11000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO other_count
  FROM content_entry_revisions
  WHERE organization_id = '11000000-0000-4000-8000-000000000002';
  IF own_count <> 50 OR other_count <> 0 THEN
    RAISE EXCEPTION 'RLS tenant isolation failed: own %, other %', own_count, other_count;
  END IF;
END $$;
ROLLBACK;

SELECT set_config('zinhar.organization_id', '', false),
       set_config('zinhar.rls_bypass', 'true', false);

INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by)
VALUES ('11000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 14,
        '{"title":"synthetic cascade B"}', '{"fields":[]}', 'content_change', '10000000-0000-4000-8000-000000000002');
INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by)
VALUES ('11000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 15,
        '{"title":"synthetic restored B"}', '{"fields":[]}', 'restore', '10000000-0000-4000-8000-000000000002');
DO $$ BEGIN
  IF (SELECT count(*) FROM content_entry_revisions
      WHERE entry_id = '30000000-0000-4000-8000-000000000002' AND version = 15 AND source = 'restore') <> 1 THEN
    RAISE EXCEPTION 'restore revision source was not accepted';
  END IF;
END $$;

DELETE FROM content_entries WHERE id = '30000000-0000-4000-8000-000000000001';
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'entry delete did not cascade to revisions';
  END IF;
END $$;

DELETE FROM content_types WHERE id = '20000000-0000-4000-8000-000000000002';
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'content-type delete did not cascade to revisions';
  END IF;
END $$;

INSERT INTO content_entries (id, organization_id, type_id, data, status, version, author_id)
VALUES ('30000000-0000-4000-8000-000000000003', '11000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', '{"title":"synthetic C"}', 'draft', 2, '10000000-0000-4000-8000-000000000003');
INSERT INTO content_entry_revisions (organization_id, entry_id, version, data, field_schema, source, created_by)
VALUES ('11000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 2, '{"title":"synthetic C"}', '{"fields":[]}', 'baseline', '10000000-0000-4000-8000-000000000003');
DELETE FROM organizations WHERE id = '11000000-0000-4000-8000-000000000003';
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM content_entry_revisions WHERE entry_id = '30000000-0000-4000-8000-000000000003') THEN
    RAISE EXCEPTION 'organization delete did not cascade to revisions';
  END IF;
END $$;
