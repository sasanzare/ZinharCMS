SELECT set_config('zinhar.organization_id', '', false),
       set_config('zinhar.user_id', '', false),
       set_config('zinhar.rls_bypass', 'true', false);

INSERT INTO users (id, email, password_hash, name) VALUES
  ('10000000-0000-4000-8000-000000000001', 'revision-owner-a@example.test', 'synthetic-only', 'Revision Test A'),
  ('10000000-0000-4000-8000-000000000002', 'revision-owner-b@example.test', 'synthetic-only', 'Revision Test B'),
  ('10000000-0000-4000-8000-000000000003', 'revision-owner-c@example.test', 'synthetic-only', 'Revision Test C');

INSERT INTO organizations (id, name, slug, owner_id) VALUES
  ('11000000-0000-4000-8000-000000000001', 'Revision Test A', 'revision-test-a', '10000000-0000-4000-8000-000000000001'),
  ('11000000-0000-4000-8000-000000000002', 'Revision Test B', 'revision-test-b', '10000000-0000-4000-8000-000000000002'),
  ('11000000-0000-4000-8000-000000000003', 'Revision Test C', 'revision-test-c', '10000000-0000-4000-8000-000000000003');

INSERT INTO content_types (id, organization_id, name, slug, fields, created_by) VALUES
  ('20000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'Revision A', 'revision-a', '{"fields":[]}', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', 'Revision B', 'revision-b', '{"fields":[]}', '10000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000003', '11000000-0000-4000-8000-000000000003', 'Revision C', 'revision-c', '{"fields":[]}', '10000000-0000-4000-8000-000000000003');

INSERT INTO content_entries (id, organization_id, type_id, data, status, version, author_id) VALUES
  ('30000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '{"title":"synthetic A"}', 'published', 7, '10000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '{"title":"synthetic B"}', 'draft', 12, '10000000-0000-4000-8000-000000000002');
