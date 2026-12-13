import { FormEvent, useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Save, Search, Trash2, X } from "lucide-react";

import { StatusBadge } from "../components/StatusBadge";
import { makeContentTypeStarter, type ContentTypeStarter } from "../content-models/starters";
import { fieldTypeKey, useI18n } from "../i18n";
import { ApiError, api } from "../services/api";
import type { ContentTypeResponse, FieldSchema, FieldType } from "../types/api";

const fieldTypes: FieldType[] = ["text", "longtext", "richtext", "number", "boolean", "datetime", "media"];

const emptyField: FieldSchema = {
  id: "title",
  name: "title",
  label: "Title",
  type: "text",
  required: true,
};

function createEmptyDraft() {
  return {
    id: null as string | null,
    name: "Article",
    slug: "article",
    fields: [emptyField],
  };
}

export function ContentTypesPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ContentTypeResponse[]>([]);
  const [draft, setDraft] = useState(createEmptyDraft);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async function load() {
    setLoading(true);
    setError(null);
    try {
      setRows(await api.contentTypes.list());
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("contentTypes.error.load"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((row) => `${row.name} ${row.slug}`.toLowerCase().includes(query.toLowerCase()));

  function applyStarter(starter: ContentTypeStarter) {
    if (draft.id || saving) return;
    if (JSON.stringify(draft) !== JSON.stringify(createEmptyDraft()) &&
        !window.confirm(t("contentTypes.starters.replaceDraft"))) return;
    setError(null);
    setDraft(makeContentTypeStarter(starter));
  }

  function updateField(index: number, patch: Partial<FieldSchema>) {
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field, fieldIndex) => {
        if (fieldIndex !== index) return field;
        const next = { ...field, ...patch };
        return { ...next, id: next.id || next.name };
      }),
    }));
  }

  function editRow(row: ContentTypeResponse) {
    setDraft({
      id: row.id,
      name: row.name,
      slug: row.slug,
      fields: row.fields.fields.length ? row.fields.fields : [emptyField],
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const fields = draft.fields.map((field) => ({ ...field, id: field.id || field.name }));
    try {
      if (draft.id) {
        await api.contentTypes.update(draft.id, { name: draft.name, slug: draft.slug, fields: { fields } });
      } else {
        await api.contentTypes.create({ name: draft.name, slug: draft.slug, fields: { fields } });
      }
      setDraft(createEmptyDraft());
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("contentTypes.error.save"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row: ContentTypeResponse) {
    if (!window.confirm(t("contentTypes.confirmDelete", { name: row.name }))) return;
    setError(null);
    try {
      await api.contentTypes.delete(row.id);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("contentTypes.error.delete"));
    }
  }

  return (
    <div className="page-stack two-column-workspace content-types-workspace">
      <section className="panel editor-panel">
        <div className="panel-header">
          <div>
            <h2>{draft.id ? t("contentTypes.editor.edit") : t("contentTypes.editor.new")}</h2>
            <span>{t("contentTypes.editor.description")}</span>
          </div>
          {draft.id && (
            <button className="icon-button" type="button" onClick={() => setDraft(createEmptyDraft())} aria-label={t("common.cancel")}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <form className="form-grid padded" onSubmit={handleSubmit}>
          {!draft.id && (
            <div className="field-builder" role="group" aria-labelledby="content-type-starters-title">
              <strong id="content-type-starters-title">{t("contentTypes.starters.title")}</strong>
              <p>{t("contentTypes.starters.description")}</p>
              <div className="section-title-row">
                {(["article", "documentation", "faq"] as const).map((starter) => (
                  <button
                    key={starter}
                    className="secondary-button"
                    type="button"
                    disabled={saving}
                    onClick={() => applyStarter(starter)}
                  >
                    {t(`contentTypes.starters.${starter}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label>
            {t("common.name")}
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required />
          </label>
          <label>
            {t("common.slug")}
            <input value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} required />
          </label>

          <div className="field-builder">
            <div className="section-title-row">
              <strong>{t("contentTypes.fields")}</strong>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setDraft((current) => ({ ...current, fields: [...current.fields, { ...emptyField, name: "field" }] }))}
              >
                <Plus size={16} aria-hidden="true" />
                {t("contentTypes.addField")}
              </button>
            </div>

            {draft.fields.map((field, index) => (
              <div className="field-row" key={`${field.name}-${index}`}>
                <input
                  aria-label={t("contentTypes.fieldName")}
                  value={field.name}
                  onChange={(event) => updateField(index, { name: event.target.value, id: event.target.value })}
                  placeholder={t("common.name")}
                />
                <input
                  aria-label={t("contentTypes.fieldLabel")}
                  value={field.label ?? ""}
                  onChange={(event) => updateField(index, { label: event.target.value })}
                  placeholder={t("common.label")}
                />
                <select
                  aria-label={t("contentTypes.fieldType")}
                  value={field.type}
                  onChange={(event) => updateField(index, { type: event.target.value as FieldType })}
                >
                  {fieldTypes.map((type) => (
                    <option key={type} value={type}>
                      {t(fieldTypeKey(type))}
                    </option>
                  ))}
                </select>
                <label className="checkbox-row compact-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(event) => updateField(index, { required: event.target.checked })}
                  />
                  <span>{t("common.required")}</span>
                </label>
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => setDraft((current) => ({ ...current, fields: current.fields.filter((_, fieldIndex) => fieldIndex !== index) }))}
                  aria-label={t("contentTypes.removeField")}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          {error && <StatusBadge label={error} tone="danger" />}
          <button className="primary-button" type="submit" disabled={saving}>
            <Save size={16} aria-hidden="true" />
            {saving ? t("common.saving") : t("contentTypes.saveSchema")}
          </button>
        </form>
      </section>

      <section className="panel list-panel">
        <div className="panel-header">
          <div>
            <h2>{t("contentTypes.list.title")}</h2>
            <span>{loading ? t("common.loading") : t("contentTypes.modelsCount", { count: filtered.length })}</span>
          </div>
          <label className="search-field compact-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" placeholder={t("common.search")} value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>{t("common.name")}</th>
              <th>{t("common.slug")}</th>
              <th>{t("contentTypes.fields")}</th>
              <th>{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.slug}</td>
                <td>{row.fields.fields.length}</td>
                <td>
                  <div className="table-actions">
                    <button className="icon-button" type="button" onClick={() => editRow(row)} aria-label={`${t("common.edit")} ${row.name}`}>
                      <Edit3 size={16} aria-hidden="true" />
                    </button>
                    <button className="icon-button" type="button" onClick={() => void handleDelete(row)} aria-label={`${t("common.delete")} ${row.name}`}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={4}>{t("contentTypes.empty")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}