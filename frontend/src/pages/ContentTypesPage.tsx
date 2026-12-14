import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Download, Edit3, Plus, Save, Search, Trash2, Upload, X } from "lucide-react";

import { StatusBadge } from "../components/StatusBadge";
import { makeContentTypeStarter, type ContentTypeStarter } from "../content-models/starters";
import {
  PORTABLE_MODEL_MAX_BYTES,
  PortableModelError,
  exportPortableModel,
  importPortableModel,
  portableModelFilename,
  validatePortableModelDraft,
} from "../content-models/portableModel";
import { fieldTypeKey, useI18n } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { ApiError, api } from "../services/api";
import { useAppStore } from "../stores/useAppStore";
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

function portableModelErrorMessage(error: unknown, t: (key: MessageKey, params?: Record<string, string | number>) => string) {
  if (error instanceof PortableModelError) {
    return t(`contentTypes.portable.error.${error.code}` as MessageKey, error.details);
  }
  if (error instanceof Error) return error.message;
  return t("contentTypes.portable.error.import");
}

export function ContentTypesPage() {
  const { t } = useI18n();
  const organizations = useAppStore((state) => state.organizations);
  const activeOrganizationId = useAppStore((state) => state.activeOrganizationId);
  const activeOrganization = organizations.find((organization) => organization.id === activeOrganizationId) ?? null;
  const canManageContentTypes = ["owner", "admin", "editor"].includes(activeOrganization?.role ?? "");
  const [rows, setRows] = useState<ContentTypeResponse[]>([]);
  const [draft, setDraft] = useState(createEmptyDraft);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<{ name: string; slug: string; fields: FieldSchema[] } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [readingImport, setReadingImport] = useState(false);
  const [savingImport, setSavingImport] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);
  const importRequestId = useRef(0);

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
  const importSlugCollision = importPreview ? rows.some((row) => row.slug === importPreview.slug) : false;
  let importValidationMessage: string | null = null;
  if (importPreview) {
    try {
      validatePortableModelDraft({
        name: importPreview.name,
        slug: importPreview.slug,
        fields: importPreview.fields.map(({ name, label, type, required }) => ({ name, label, type, required })),
      });
    } catch (caught) {
      importValidationMessage = portableModelErrorMessage(caught, t);
    }
  }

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

  function downloadModel(row: ContentTypeResponse) {
    try {
      const contents = exportPortableModel(row);
      const objectUrl = URL.createObjectURL(new Blob([contents], { type: "application/json;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = portableModelFilename(row.slug);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setError(null);
    } catch (caught) {
      setError(portableModelErrorMessage(caught, t));
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const requestId = ++importRequestId.current;
    setImportPreview(null);
    setImportError(null);
    if (file.size > PORTABLE_MODEL_MAX_BYTES) {
      setImportError(t("contentTypes.portable.error.too_large", { maxBytes: PORTABLE_MODEL_MAX_BYTES }));
      setReadingImport(false);
      return;
    }

    setReadingImport(true);
    try {
      const text = await file.text();
      if (requestId !== importRequestId.current) return;
      const normalizedText = text.startsWith("\uFEFF") ? text.slice(1) : text;
      setImportPreview(importPortableModel(normalizedText));
    } catch (caught) {
      if (requestId === importRequestId.current) {
        setImportError(portableModelErrorMessage(caught, t));
      }
    } finally {
      if (requestId === importRequestId.current) setReadingImport(false);
    }
  }

  function updateImportField(index: number, patch: Partial<FieldSchema>) {
    setImportError(null);
    setImportPreview((current) => {
      if (!current) return current;
      return {
        ...current,
        fields: current.fields.map((field, fieldIndex) => {
          if (fieldIndex !== index) return field;
          const next = { ...field, ...patch };
          return { ...next, id: next.name };
        }),
      };
    });
  }

  function addImportField() {
    setImportError(null);
    setImportPreview((current) => {
      if (!current) return current;
      let suffix = current.fields.length + 1;
      let name = `field_${suffix}`;
      while (current.fields.some((field) => field.name === name)) {
        suffix += 1;
        name = `field_${suffix}`;
      }
      return {
        ...current,
        fields: [...current.fields, { id: name, name, label: "", type: "text", required: false }],
      };
    });
  }

  function cancelImportPreview() {
    importRequestId.current += 1;
    setImportPreview(null);
    setImportError(null);
    setReadingImport(false);
  }

  async function createImportedModel() {
    if (!importPreview || !canManageContentTypes || savingImport) return;
    if (rows.some((row) => row.slug === importPreview.slug)) {
      setImportError(t("contentTypes.portable.slugCollision", {
        slug: importPreview.slug,
        organization: activeOrganization?.name ?? t("contentTypes.portable.unknownOrganization"),
      }));
      return;
    }

    setSavingImport(true);
    setImportError(null);
    try {
      const validated = validatePortableModelDraft({
        name: importPreview.name,
        slug: importPreview.slug,
        fields: importPreview.fields.map(({ name, label, type, required }) => ({ name, label, type, required })),
      });
      await api.contentTypes.create({
        name: validated.name,
        slug: validated.slug,
        fields: { fields: validated.fields },
      });
      setImportPreview(null);
      await load();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        await load();
        setImportError(t("contentTypes.portable.slugRace", { slug: importPreview.slug }));
      } else if (caught instanceof ApiError && caught.status === 403) {
        setImportError(t("contentTypes.portable.createDenied"));
      } else {
        setImportError(portableModelErrorMessage(caught, t));
      }
    } finally {
      setSavingImport(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="two-column-workspace content-types-workspace">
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
            <>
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
              <div className="field-builder portable-model-tools" role="group" aria-labelledby="portable-model-tools-title">
                <strong id="portable-model-tools-title">{t("contentTypes.portable.title")}</strong>
                <p>{t("contentTypes.portable.description")}</p>
                <div className="section-title-row">
                  <input
                    ref={importFileRef}
                    className="portable-model-file-input"
                    type="file"
                    accept=".json,application/json"
                    aria-label={t("contentTypes.portable.file")}
                    disabled={readingImport || savingImport}
                    onChange={(event) => void handleImportFile(event)}
                  />
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={readingImport || savingImport}
                    onClick={() => importFileRef.current?.click()}
                  >
                    <Upload size={16} aria-hidden="true" />
                    {readingImport ? t("contentTypes.portable.reading") : t("contentTypes.portable.import")}
                  </button>
                </div>
                {importError && !importPreview && <p role="alert" className="portable-model-error">{importError}</p>}
              </div>
            </>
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
                    <button className="icon-button" type="button" onClick={() => downloadModel(row)} aria-label={`${t("contentTypes.portable.export")} ${row.name}`}>
                      <Download size={16} aria-hidden="true" />
                    </button>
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

      {importPreview && (
        <section className="panel portable-model-preview" aria-labelledby="portable-model-preview-title">
          <div className="panel-header">
            <div>
              <h2 id="portable-model-preview-title">{t("contentTypes.portable.previewTitle")}</h2>
              <span>{t("contentTypes.portable.previewDescription")}</span>
            </div>
            <button className="icon-button" type="button" onClick={cancelImportPreview} aria-label={t("common.cancel")}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="form-grid padded">
            <p className="portable-model-target">
              {t("contentTypes.portable.targetOrganization", {
                organization: activeOrganization?.name ?? t("contentTypes.portable.unknownOrganization"),
              })}
            </p>
            {!canManageContentTypes && (
              <p role="alert" className="portable-model-error">{t("contentTypes.portable.createDenied")}</p>
            )}
            <label>
              {t("common.name")}
              <input
                value={importPreview.name}
                onChange={(event) => {
                  setImportError(null);
                  setImportPreview((current) => current ? { ...current, name: event.target.value } : current);
                }}
                required
              />
            </label>
            <label>
              {t("common.slug")}
              <input
                value={importPreview.slug}
                onChange={(event) => {
                  setImportError(null);
                  setImportPreview((current) => current ? { ...current, slug: event.target.value } : current);
                }}
                required
              />
            </label>
            {importSlugCollision && !importError && (
              <p role="alert" className="portable-model-error">
                {t("contentTypes.portable.slugCollision", {
                  slug: importPreview.slug,
                  organization: activeOrganization?.name ?? t("contentTypes.portable.unknownOrganization"),
                })}
              </p>
            )}
            {importValidationMessage && <p role="alert" className="portable-model-error">{importValidationMessage}</p>}
            {importError && <p role="alert" className="portable-model-error">{importError}</p>}
            <div className="field-builder">
              <div className="section-title-row">
                <strong>{t("contentTypes.fields")}</strong>
                <button className="secondary-button" type="button" onClick={addImportField}>
                  <Plus size={16} aria-hidden="true" />
                  {t("contentTypes.addField")}
                </button>
              </div>
              <div className="portable-model-preview__fields">
                {importPreview.fields.map((field, index) => (
                  <div className="field-row" key={`${index}-${field.id ?? field.name}`}>
                    <input
                      aria-label={t("contentTypes.fieldName")}
                      value={field.name}
                      onChange={(event) => updateImportField(index, { name: event.target.value, id: event.target.value })}
                    />
                    <input
                      aria-label={t("contentTypes.fieldLabel")}
                      value={field.label ?? ""}
                      onChange={(event) => updateImportField(index, { label: event.target.value })}
                    />
                    <select
                      aria-label={t("contentTypes.fieldType")}
                      value={field.type}
                      onChange={(event) => updateImportField(index, { type: event.target.value as typeof field.type })}
                    >
                      {["text", "number", "boolean", "datetime"].map((type) => (
                        <option key={type} value={type}>{t(fieldTypeKey(type as FieldType))}</option>
                      ))}
                    </select>
                    <label className="checkbox-row compact-checkbox">
                      <input
                        type="checkbox"
                        checked={Boolean(field.required)}
                        onChange={(event) => updateImportField(index, { required: event.target.checked })}
                      />
                      <span>{t("common.required")}</span>
                    </label>
                    <button
                      className="icon-button"
                      type="button"
                      onClick={() => {
                        setImportError(null);
                        setImportPreview((current) => current
                          ? { ...current, fields: current.fields.filter((_, fieldIndex) => fieldIndex !== index) }
                          : current);
                      }}
                      aria-label={t("contentTypes.removeField")}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel-actions">
              <button className="secondary-button" type="button" onClick={cancelImportPreview} disabled={savingImport}>
                {t("common.cancel")}
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={savingImport || readingImport || !canManageContentTypes || importSlugCollision || Boolean(importValidationMessage)}
                onClick={() => void createImportedModel()}
              >
                <Save size={16} aria-hidden="true" />
                {savingImport ? t("common.saving") : t("contentTypes.portable.create")}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
