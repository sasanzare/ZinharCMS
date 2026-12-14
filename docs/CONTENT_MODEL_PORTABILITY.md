# Portable content-model JSON

The Content Types page can export a supported model as a local JSON file and preview that file before creating a new model in the active organization. This is schema-only portability. It does not add an API route or migration.

## Version 1 envelope

```json
{
  "format": "zinharcms.content-model",
  "version": 1,
  "model": {
    "name": "Release Checklist",
    "slug": "release-checklist",
    "fields": [
      { "name": "title", "label": "Title", "type": "text", "required": true },
      { "name": "checks", "label": "Check count", "type": "number", "required": false },
      { "name": "enabled", "label": "Enabled", "type": "boolean", "required": true },
      { "name": "review_at", "label": "Review at", "type": "datetime", "required": false }
    ]
  }
}
```

The root object contains exactly `format`, `version`, and `model`. The model contains exactly `name`, `slug`, and `fields`. Each field contains `name`, optional `label`, `type`, and `required`. Version 1 field types are `text`, `number`, `boolean`, and the existing ZinharCMS `datetime` type. The current application has no `date` field type, so the envelope uses `datetime` rather than inventing one.

Field names use the existing lowercase identifier form (`[a-z_][a-z0-9_]*`) and must be unique. Slugs use the existing lowercase hyphen form. A portable model must have at least one field. The JSON file is limited to 64 KiB.

## Export behavior

The exporter preserves the model name, slug, ordered field list, labels, field types, and required flags. It excludes model IDs, organization IDs, creator IDs, timestamps, entries, files, relation targets, account details, external references, and secrets. Local field IDs are intentionally omitted and regenerated from each field name when imported.

Export rejects unsupported field types such as `longtext`, `richtext`, `media`, `relation`, `json`, and `slug`. It also rejects extra field options such as length/range constraints, and unknown model/field properties. The exporter does not silently drop schema semantics that this version cannot preserve.

## Import behavior

The file is read and validated in the browser. It is not uploaded or fetched from a URL. The importer rejects duplicate JSON object keys, duplicate field names, malformed JSON, unknown properties, unsupported format versions, invalid identifiers/slugs, unrepresentable field types/options, and files larger than 64 KiB.

After validation, the proposed name, slug, and fields appear in an editable local preview. The preview identifies the active organization as the destination. Cancel closes the preview without a mutation. Creating is a separate action that uses the existing authenticated `POST /api/content-types` request. There is no import update or overwrite path.

The existing endpoint remains authoritative for active-organization scoping, content-type-manager roles, field validation, and organization-local slug uniqueness. The UI checks for an already listed slug and asks the user to rename it. If two saves race, the database uniqueness constraint makes one request fail with HTTP 409; the UI keeps the preview open, refreshes the list, and asks for a new slug. Model definitions are not counted as content entries by the current API. Any follow-up entry creation continues through the existing Entries page and its content-quota check.

`backend/tests/portable_model_http_smoke.py` is the disposable authenticated API gate. It checks the non-superuser/non-BYPASSRLS PostgreSQL connection, local PostgreSQL 16 and Redis 7, and that the API points at the same fresh test database before it creates synthetic organizations/users. It verifies a viewer denial, same-slug creation in two organizations, one winner plus one HTTP 409 under concurrent saves, and a valid draft entry through the existing quota-checked endpoint. It refuses non-loopback service URLs and leaves synthetic rows only in the disposable database, which should be discarded after the run.

## Compatibility and rollback

Version 1 is a deliberately small exchange contract. Add new properties or field types only through an explicitly versioned, validated contract. Older/newer unknown properties and versions must fail clearly until the client supports them.

An imported model is stored as an ordinary content type. There is no data migration. Returning to a previous admin bundle leaves the created model and its schema in the database and retains the existing Content Types and Entries behavior.
