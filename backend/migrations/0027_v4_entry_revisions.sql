ALTER TABLE content_entries
  ADD CONSTRAINT content_entries_id_organization_unique UNIQUE (id, organization_id);

CREATE TABLE content_entry_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  entry_id UUID NOT NULL,
  version INTEGER NOT NULL,
  data JSONB NOT NULL,
  field_schema JSONB NOT NULL,
  source TEXT NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT content_entry_revisions_version_positive CHECK (version > 0),
  CONSTRAINT content_entry_revisions_data_object CHECK (jsonb_typeof(data) = 'object'),
  CONSTRAINT content_entry_revisions_schema_object CHECK (jsonb_typeof(field_schema) = 'object'),
  CONSTRAINT content_entry_revisions_source CHECK (source IN ('baseline', 'content_change')),
  CONSTRAINT content_entry_revisions_entry_version_unique UNIQUE (entry_id, version),
  CONSTRAINT content_entry_revisions_entry_organization_fkey
    FOREIGN KEY (entry_id, organization_id)
    REFERENCES content_entries (id, organization_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_content_entry_revisions_org_entry_version
  ON content_entry_revisions (organization_id, entry_id, version DESC);

CREATE INDEX idx_content_entry_revisions_captured_at
  ON content_entry_revisions (captured_at);

ALTER TABLE content_entry_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_entry_revisions FORCE ROW LEVEL SECURITY;

CREATE POLICY content_entry_revisions_tenant_select
  ON content_entry_revisions FOR SELECT
  USING (app_rls_tenant_matches(organization_id));

CREATE POLICY content_entry_revisions_tenant_insert
  ON content_entry_revisions FOR INSERT
  WITH CHECK (app_rls_tenant_matches(organization_id));

CREATE POLICY content_entry_revisions_tenant_update
  ON content_entry_revisions FOR UPDATE
  USING (app_rls_tenant_matches(organization_id))
  WITH CHECK (app_rls_tenant_matches(organization_id));

CREATE POLICY content_entry_revisions_tenant_delete
  ON content_entry_revisions FOR DELETE
  USING (app_rls_tenant_matches(organization_id));

LOCK TABLE content_entries IN SHARE ROW EXCLUSIVE MODE;

SELECT set_config('zinhar.organization_id', '', true),
       set_config('zinhar.user_id', '', true),
       set_config('zinhar.rls_bypass', 'true', true);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM content_entries entry
    LEFT JOIN content_types content_type
      ON content_type.id = entry.type_id
     AND content_type.organization_id = entry.organization_id
    WHERE content_type.id IS NULL
  ) THEN
    RAISE EXCEPTION 'entry revision baseline found an entry with a missing or cross-organization content type';
  END IF;
END $$;

INSERT INTO content_entry_revisions (
  organization_id,
  entry_id,
  version,
  data,
  field_schema,
  source,
  created_by
)
SELECT entry.organization_id,
       entry.id,
       entry.version,
       entry.data,
       content_type.fields,
       'baseline',
       entry.author_id
FROM content_entries entry
JOIN content_types content_type
  ON content_type.id = entry.type_id
 AND content_type.organization_id = entry.organization_id;
