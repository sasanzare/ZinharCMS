ALTER TABLE content_entry_revisions
  DROP CONSTRAINT content_entry_revisions_source;

ALTER TABLE content_entry_revisions
  ADD CONSTRAINT content_entry_revisions_source
  CHECK (source IN ('baseline', 'content_change', 'restore'));
