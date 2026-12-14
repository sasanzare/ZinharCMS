import { Fragment, FormEvent, useEffect, useRef, useState } from "react";
import { Edit3, FilePlus2, Filter, History, Send, Trash2 } from "lucide-react";

import { DynamicForm } from "../components/DynamicForm";
import { StatusBadge } from "../components/StatusBadge";
import { useI18n, workflowActionKey, workflowStatusKey } from "../i18n";
import { ApiError, api } from "../services/api";
import type {
  ContentEntryResponse,
  ContentTypeResponse,
  EntryRevisionSummary,
  JsonRecord,
  JsonValue,
} from "../types/api";
import { compareEntryRevisions } from "./compareEntryRevisions";

function emptyData(contentType: ContentTypeResponse | null): JsonRecord {
  if (!contentType) return {};
  return Object.fromEntries(
    contentType.fields.fields.map((field) => {
      if (field.type === "boolean") return [field.name, false];
      if (field.type === "number") return [field.name, null];
      return [field.name, ""];
    }),
  );
}

function titleForEntry(entry: ContentEntryResponse) {
  const title = entry.data.title ?? entry.data.name ?? entry.data.slug ?? entry.id;
  return typeof title === "string" ? title : entry.id;
}

function statusTone(status: ContentEntryResponse["status"]) {
  if (status === "published") return "success";
  if (status === "pending_review") return "warning";
  if (status === "archived") return "danger";
  return "neutral";
}

export function EntriesPage() {
  const { t } = useI18n();
  const [contentTypes, setContentTypes] = useState<ContentTypeResponse[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [entries, setEntries] = useState<ContentEntryResponse[]>([]);
  const [status, setStatus] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingVersion, setEditingVersion] = useState<number | null>(null);
  const [entryData, setEntryData] = useState<JsonRecord>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reloadingEditedEntry, setReloadingEditedEntry] = useState(false);
  const [staleSave, setStaleSave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyEntry, setHistoryEntry] = useState<ContentEntryResponse | null>(null);
  const [revisions, setRevisions] = useState<EntryRevisionSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const [olderVersion, setOlderVersion] = useState("");
  const [newerVersion, setNewerVersion] = useState("");
  const [restoreVersion, setRestoreVersion] = useState("");
  const [comparison, setComparison] = useState<{
    olderVersion: number;
    newerVersion: number;
    changes: ReturnType<typeof compareEntryRevisions>["changes"];
    truncated: boolean;
  } | null>(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const historyRequestId = useRef(0);
  const comparisonRequestId = useRef(0);
  const restoreRequestId = useRef(0);

  const selectedType = contentTypes.find((type) => type.slug === selectedSlug) ?? null;

  function formatRevisionValue(value: JsonValue | undefined) {
    if (value === undefined) return t("entries.history.absent");
    const serialized = JSON.stringify(value);
    return serialized.length > 500
      ? t("entries.history.shortened", { value: serialized.slice(0, 500) })
      : serialized;
  }

  useEffect(() => {
    async function loadTypes() {
      setError(null);
      try {
        const types = await api.contentTypes.list();
        setContentTypes(types);
        setSelectedSlug((current) => current || types[0]?.slug || "");
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : t("entries.error.loadTypes"));
      }
    }

    void loadTypes();
  }, [t]);

  useEffect(() => {
    if (!selectedSlug) {
      setEntries([]);
      setLoading(false);
      return;
    }

    async function loadEntries() {
      setLoading(true);
      setError(null);
      try {
        const response = await api.entries.list(selectedSlug, { status, sort: "updated_at:desc" });
        setEntries(response.data);
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : t("entries.error.load"));
      } finally {
        setLoading(false);
      }
    }

    void loadEntries();
  }, [selectedSlug, status, t]);

  useEffect(() => {
    setEditingId(null);
    setEditingVersion(null);
    setEntryData(emptyData(selectedType));
  }, [selectedType]);

  useEffect(() => {
    historyRequestId.current += 1;
    comparisonRequestId.current += 1;
    restoreRequestId.current += 1;
    setHistoryEntry(null);
    setRevisions([]);
    setHistoryError(null);
    setHistoryNotice(null);
    setComparison(null);
    setComparisonLoading(false);
    setRestoreLoading(false);
  }, [selectedSlug]);

  async function reloadEntries() {
    if (!selectedSlug) return;
    const response = await api.entries.list(selectedSlug, { status, sort: "updated_at:desc" });
    setEntries(response.data);
  }

  async function loadHistory(entry: ContentEntryResponse) {
    const requestId = ++historyRequestId.current;
    comparisonRequestId.current += 1;
    restoreRequestId.current += 1;
    setComparisonLoading(false);
    setRestoreLoading(false);
    setHistoryEntry(entry);
    setRevisions([]);
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryNotice(null);
    setComparison(null);
    setOlderVersion("");
    setNewerVersion("");
    setRestoreVersion("");

    try {
      const response = await api.entries.revisions(selectedSlug, entry.id, { limit: 50 });
      if (requestId !== historyRequestId.current) return;
      setRevisions(response.data);
      if (response.data.length >= 2) {
        setOlderVersion(String(response.data[1].version));
        setNewerVersion(String(response.data[0].version));
      }
    } catch (caught) {
      if (requestId !== historyRequestId.current) return;
      setHistoryError(caught instanceof ApiError ? caught.message : t("entries.history.error.load"));
    } finally {
      if (requestId === historyRequestId.current) setHistoryLoading(false);
    }
  }

  function toggleHistory(entry: ContentEntryResponse) {
    if (historyEntry?.id === entry.id) {
      historyRequestId.current += 1;
      comparisonRequestId.current += 1;
      restoreRequestId.current += 1;
      setHistoryEntry(null);
      setRevisions([]);
      setHistoryError(null);
      setHistoryNotice(null);
      setComparison(null);
      setComparisonLoading(false);
      setRestoreLoading(false);
      return;
    }
    void loadHistory(entry);
  }

  async function compareSelectedRevisions() {
    if (!historyEntry || !olderVersion || !newerVersion || olderVersion === newerVersion) return;
    const requestId = ++comparisonRequestId.current;
    const older = Number(olderVersion);
    const newer = Number(newerVersion);
    setComparisonLoading(true);
    setHistoryError(null);
    setComparison(null);

    try {
      const [olderRevision, newerRevision] = await Promise.all([
        api.entries.revision(selectedSlug, historyEntry.id, older),
        api.entries.revision(selectedSlug, historyEntry.id, newer),
      ]);
      if (requestId !== comparisonRequestId.current) return;
      const result = compareEntryRevisions(olderRevision.data, newerRevision.data);
      setComparison({ olderVersion: older, newerVersion: newer, ...result });
    } catch (caught) {
      if (requestId !== comparisonRequestId.current) return;
      setHistoryError(caught instanceof ApiError ? caught.message : t("entries.history.error.compare"));
    } finally {
      if (requestId === comparisonRequestId.current) setComparisonLoading(false);
    }
  }

  async function restoreSelectedRevision() {
    if (!historyEntry || !restoreVersion || historyEntry.status !== "draft") return;
    const targetVersion = Number(restoreVersion);
    if (!window.confirm(t("entries.history.confirmRestore", { version: targetVersion }))) return;

    const requestId = ++restoreRequestId.current;
    setRestoreLoading(true);
    setHistoryError(null);
    setHistoryNotice(null);
    try {
      const restored = await api.entries.restoreRevision(
        selectedSlug,
        historyEntry.id,
        targetVersion,
        historyEntry.version,
      );
      if (requestId !== restoreRequestId.current) return;
      setEntries((current) => current.map((entry) => (entry.id === restored.id ? restored : entry)));
      setHistoryEntry(restored);
      setRevisions((current) => [
        {
          version: restored.version,
          source: "restore" as const,
          captured_at: restored.updated_at,
          created_by: restored.author_id,
        },
        ...current.filter((revision) => revision.version !== restored.version),
      ].sort((left, right) => right.version - left.version).slice(0, 50));
      setRestoreVersion("");
      setComparison(null);
      setHistoryNotice(t("entries.history.restored", { version: restored.version }));
      if (editingId === restored.id) {
        setEntryData(restored.data);
        setEditingVersion(restored.version);
      }
    } catch (caught) {
      if (requestId !== restoreRequestId.current) return;
      setHistoryError(
        caught instanceof ApiError && caught.status === 409
          ? t("entries.history.error.stale")
          : caught instanceof ApiError
            ? caught.message
            : t("entries.history.error.restore"),
      );
      if (caught instanceof ApiError && caught.status === 409) void reloadEntries();
    } finally {
      if (requestId === restoreRequestId.current) setRestoreLoading(false);
    }
  }

  async function reloadEditedEntry() {
    if (!editingId || !selectedSlug || !window.confirm(t("entries.confirmReloadLatest"))) return;
    setReloadingEditedEntry(true);
    try {
      const latest = await api.entries.get(selectedSlug, editingId);
      setEntries((current) => current.map((entry) => (entry.id === latest.id ? latest : entry)));
      setEntryData(latest.data);
      setEditingVersion(latest.version);
      setStaleSave(false);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("entries.error.reloadLatest"));
    } finally {
      setReloadingEditedEntry(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSlug) return;
    setSaving(true);
    setError(null);
    setStaleSave(false);

    try {
      if (editingId) {
        await api.entries.update(selectedSlug, editingId, entryData, editingVersion ?? undefined);
      } else {
        await api.entries.create(selectedSlug, entryData);
      }
      setEditingId(null);
      setEditingVersion(null);
      setEntryData(emptyData(selectedType));
      await reloadEntries();
    } catch (caught) {
      setStaleSave(caught instanceof ApiError && caught.status === 409 && Boolean(editingId));
      setError(
        caught instanceof ApiError && caught.status === 409
          ? t("entries.error.staleSave")
          : caught instanceof ApiError
            ? caught.message
            : t("entries.error.save"),
      );
    } finally {
      setSaving(false);
    }
  }

  function editEntry(entry: ContentEntryResponse) {
    setEditingId(entry.id);
    setEditingVersion(entry.version);
    setStaleSave(false);
    setEntryData(entry.data);
  }

  async function transitionEntry(entry: ContentEntryResponse) {
    if (!selectedSlug) return;
    setError(null);
    try {
      if (entry.status === "draft") {
        await api.entries.submitReview(selectedSlug, entry.id);
      } else if (entry.status === "pending_review") {
        await api.entries.publish(selectedSlug, entry.id);
      } else if (entry.status === "published") {
        await api.entries.archive(selectedSlug, entry.id);
      } else {
        await api.entries.restore(selectedSlug, entry.id);
      }
      await reloadEntries();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("entries.error.status"));
    }
  }

  async function deleteEntry(entry: ContentEntryResponse) {
    if (!selectedSlug || !window.confirm(t("entries.confirmDelete", { title: titleForEntry(entry) }))) return;
    setError(null);
    try {
      await api.entries.delete(selectedSlug, entry.id);
      await reloadEntries();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("entries.error.delete"));
    }
  }

  return (
    <div className="page-stack two-column-workspace">
      <section className="panel editor-panel">
        <div className="panel-header">
          <div>
            <h2>{editingId ? t("entries.editor.edit") : t("entries.editor.new")}</h2>
            <span>{selectedType ? selectedType.name : t("entries.createTypeFirst")}</span>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setEditingId(null);
              setEditingVersion(null);
              setStaleSave(false);
              setEntryData(emptyData(selectedType));
            }}
          >
            <FilePlus2 size={16} aria-hidden="true" />
            {t("common.new")}
          </button>
        </div>

        <form className="form-grid padded" onSubmit={handleSubmit}>
          <label>
            {t("entries.contentType")}
            <select value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value)}>
              {contentTypes.map((type) => (
                <option key={type.id} value={type.slug}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>

          <DynamicForm fields={selectedType?.fields.fields ?? []} value={entryData} onChange={setEntryData} />

          {error && (
            <div className="entry-history__message">
              <StatusBadge label={error} tone="danger" />
              {staleSave && editingId && (
                <button
                  className="secondary-button"
                  type="button"
                  disabled={reloadingEditedEntry}
                  onClick={() => void reloadEditedEntry()}
                >
                  {reloadingEditedEntry ? t("common.loading") : t("entries.reloadLatest")}
                </button>
              )}
            </div>
          )}
          <button className="primary-button" type="submit" disabled={saving || !selectedType}>
            <Send size={16} aria-hidden="true" />
            {saving ? t("common.saving") : t("entries.saveEntry")}
          </button>
        </form>
      </section>

      <section className="panel list-panel">
        <div className="panel-header">
          <div>
            <h2>{t("entries.list.title")}</h2>
            <span>{loading ? t("common.loading") : t("entries.recordsCount", { count: entries.length })}</span>
          </div>
          <label className="filter-select">
            <Filter size={16} aria-hidden="true" />
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{t("common.all")}</option>
              <option value="draft">{t("common.draft")}</option>
              <option value="pending_review">{t("common.pending")}</option>
              <option value="published">{t("common.published")}</option>
              <option value="archived">{t("common.archived")}</option>
            </select>
          </label>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>{t("common.title")}</th>
              <th>{t("common.status")}</th>
              <th>{t("common.version")}</th>
              <th>{t("common.updated")}</th>
              <th>{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <Fragment key={entry.id}>
                <tr>
                  <td>{titleForEntry(entry)}</td>
                  <td>
                    <StatusBadge label={t(workflowStatusKey(entry.status))} tone={statusTone(entry.status)} />
                  </td>
                  <td>{entry.version}</td>
                  <td>{new Date(entry.updated_at).toLocaleString()}</td>
                  <td>
                    <div className="table-actions">
                      <button className="icon-button" type="button" onClick={() => editEntry(entry)} aria-label={t("entries.edit")}>
                        <Edit3 size={16} aria-hidden="true" />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => toggleHistory(entry)}
                        aria-label={historyEntry?.id === entry.id ? t("entries.history.hide") : t("entries.history.show")}
                        aria-expanded={historyEntry?.id === entry.id}
                      >
                        <History size={16} aria-hidden="true" />
                      </button>
                      <button className="secondary-button" type="button" onClick={() => void transitionEntry(entry)}>
                        {t(workflowActionKey(entry.status))}
                      </button>
                      <button className="icon-button" type="button" onClick={() => void deleteEntry(entry)} aria-label={t("entries.delete")}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
                {historyEntry?.id === entry.id && (
                  <tr className="entry-history-row">
                    <td colSpan={5}>
                      <section className="entry-history" aria-labelledby={`entry-history-${entry.id}`}>
                        <div className="panel-header">
                          <h3 id={`entry-history-${entry.id}`}>{t("entries.history.title")}: {titleForEntry(entry)}</h3>
                        </div>
                        {historyLoading && <p role="status">{t("entries.history.loading")}</p>}
                        {historyError && (
                          <div className="entry-history__message">
                            <StatusBadge label={historyError} tone="danger" />
                            <button className="secondary-button" type="button" onClick={() => void loadHistory(entry)}>
                              {t("entries.history.retry")}
                            </button>
                          </div>
                        )}
                        {historyNotice && <StatusBadge label={historyNotice} tone="success" />}
                        {!historyLoading && !historyError && revisions.length === 0 && (
                          <p className="empty-copy">{t("entries.history.empty")}</p>
                        )}
                        {revisions.length > 0 && (
                          <>
                            <table className="data-table" aria-label={t("entries.history.title")}>
                              <thead>
                                <tr>
                                  <th>{t("common.version")}</th>
                                  <th>{t("entries.history.sourceHeading")}</th>
                                  <th>{t("common.updated")}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {revisions.map((revision) => (
                                  <tr key={revision.version}>
                                    <td>{revision.version}</td>
                                    <td>{t(`entries.history.source.${revision.source}`)}</td>
                                    <td>{new Date(revision.captured_at).toLocaleString()}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>

                            {revisions.length >= 2 && (
                              <div className="entry-history__controls">
                                <label>
                                  {t("entries.history.older")}
                                  <select value={olderVersion} onChange={(event) => setOlderVersion(event.target.value)}>
                                    {revisions.map((revision) => (
                                      <option key={revision.version} value={revision.version}>
                                        {t("common.version")} {revision.version}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  {t("entries.history.newer")}
                                  <select value={newerVersion} onChange={(event) => setNewerVersion(event.target.value)}>
                                    {revisions.map((revision) => (
                                      <option key={revision.version} value={revision.version}>
                                        {t("common.version")} {revision.version}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <button
                                  className="secondary-button"
                                  type="button"
                                  onClick={() => void compareSelectedRevisions()}
                                  disabled={comparisonLoading || !olderVersion || !newerVersion || olderVersion === newerVersion}
                                >
                                  {comparisonLoading ? t("entries.history.comparing") : t("entries.history.compare")}
                                </button>
                              </div>
                            )}

                            <div className="entry-history__controls">
                              <label>
                                {t("entries.history.restoreVersion")}
                                <select value={restoreVersion} onChange={(event) => setRestoreVersion(event.target.value)}>
                                  <option value="">{t("common.select")}</option>
                                  {revisions.map((revision) => (
                                    <option key={revision.version} value={revision.version}>
                                      {t("common.version")} {revision.version}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() => void restoreSelectedRevision()}
                                disabled={restoreLoading || historyEntry.status !== "draft" || !restoreVersion}
                              >
                                {restoreLoading ? t("common.saving") : t("entries.history.restore")}
                              </button>
                              {historyEntry.status !== "draft" && <p>{t("entries.history.draftOnly")}</p>}
                            </div>

                            {comparisonLoading && <p role="status">{t("entries.history.comparing")}</p>}
                            {comparison && (
                              comparison.changes.length === 0 ? (
                                <p className="empty-copy">{t("entries.history.identical")}</p>
                              ) : (
                                <table
                                  className="data-table entry-history__comparison"
                                  aria-label={t("entries.history.pair", {
                                    older: comparison.olderVersion,
                                    newer: comparison.newerVersion,
                                  })}
                                >
                                  <thead>
                                    <tr>
                                      <th>{t("entries.history.field")}</th>
                                      <th>{t("entries.history.before", { version: comparison.olderVersion })}</th>
                                      <th>{t("entries.history.after", { version: comparison.newerVersion })}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {comparison.changes.map((change) => (
                                      <tr key={change.path}>
                                        <td><code>{change.path}</code></td>
                                        <td><code>{formatRevisionValue(change.before)}</code></td>
                                        <td><code>{formatRevisionValue(change.after)}</code></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                  {comparison.truncated && (
                                    <caption>{t("entries.history.limit", { count: comparison.changes.length })}</caption>
                                  )}
                                </table>
                              )
                            )}
                          </>
                        )}
                      </section>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!loading && entries.length === 0 && (
              <tr>
                <td colSpan={5}>{t("entries.empty")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
