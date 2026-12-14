import { useEffect, useMemo, useState } from "react";

import { useI18n } from "../i18n";
import { ApiError, api } from "../services/api";
import type { JsonValue, PageResponse, PageVersionResponse } from "../types/api";
import { comparePageLayouts, maxLayoutChanges } from "./comparePageLayouts";

function ValuePreview({ value }: { value: JsonValue | undefined }) {
  const { t } = useI18n();
  if (value === undefined) return <em>{t("pages.compare.absent")}</em>;
  const text = JSON.stringify(value);
  const preview = text.length > 240 ? `${text.slice(0, 119)}…${text.slice(-120)}` : text;
  return <code dir="auto">{text.length > 240 ? t("pages.compare.shortened", { text: preview }) : text}</code>;
}

function LayoutChanges({ older, newer }: { older: PageVersionResponse; newer: PageVersionResponse }) {
  const { t } = useI18n();
  const { changes, truncated } = useMemo(
    () => comparePageLayouts(older.page_json, newer.page_json),
    [older, newer],
  );
  if (!changes.length) return <p role="status">{t("pages.compare.identical")}</p>;
  return (
    <>
      <table className="data-table layout-comparison">
        <caption>{t("pages.compare.caption", { older: older.version, newer: newer.version })}</caption>
        <thead>
          <tr>
            <th scope="col">{t("pages.compare.field")}</th>
            <th scope="col">{t("pages.compare.before", { version: older.version })}</th>
            <th scope="col">{t("pages.compare.after", { version: newer.version })}</th>
          </tr>
        </thead>
        <tbody>
          {changes.map(({ path, before, after }) => (
            <tr key={path}>
              <th scope="row"><code dir="ltr">{path}</code></th>
              <td><ValuePreview value={before} /></td>
              <td><ValuePreview value={after} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {truncated && <p role="status">{t("pages.compare.limit", { count: maxLayoutChanges })}</p>}
    </>
  );
}

function SnapshotComparison({ versions }: { versions: PageVersionResponse[] }) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState("");
  const index = versions.findIndex((version) => version.id === selectedId);
  const older = versions[index + 1];
  const newer = versions[index];
  return (
    <div>
      <label>
        {t("pages.compare.label")}
        <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
          <option value="">{t("common.select")}</option>
          {versions.slice(0, -1).map((version, i) => (
            <option key={version.id} value={version.id}>
              {t("pages.compare.pair", { older: versions[i + 1].version, newer: version.version })}
            </option>
          ))}
        </select>
      </label>
      {older && newer && <LayoutChanges older={older} newer={newer} />}
    </div>
  );
}

type HistoryResult = { versions: PageVersionResponse[] } | { error: string };

export function PageHistory({ page, onRestore }: {
  page: PageResponse;
  onRestore: (version: PageVersionResponse) => void;
}) {
  const { t } = useI18n();
  const [loaded, setLoaded] = useState<{ page: PageResponse; result: HistoryResult } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  useEffect(() => {
    let active = true;
    api.pages.versions(page.id).then(
      (versions) => { if (active) setLoaded({ page, result: { versions } }); },
      (caught: unknown) => {
        if (active) setLoaded({ page, result: { error: caught instanceof ApiError ? caught.message : t("pages.error.loadVersions") } });
      },
    );
    return () => { active = false; };
  }, [page, retryCount, t]);

  const result = loaded?.page === page ? loaded.result : null;
  return (
    <section className="panel full-width-panel">
      <div className="panel-header">
        <div>
          <h2>{t("pages.versionsTitle", { title: page.title })}</h2>
          {result && "versions" in result && <span>{t("pages.snapshotsCount", { count: result.versions.length })}</span>}
        </div>
      </div>
      {!result && <p role="status">{t("common.loading")}</p>}
      {result && "error" in result && (
        <div role="alert">
          <p>{result.error}</p>
          <button className="secondary-button" type="button" onClick={() => setRetryCount((count) => count + 1)}>
            {t("pages.compare.retry")}
          </button>
        </div>
      )}
      {result && "versions" in result && (
        <>
          {result.versions.length >= 2 && <SnapshotComparison versions={result.versions} />}
          <table className="data-table">
            <thead><tr>
              <th>{t("common.version")}</th>
              <th>{t("pages.snapshot")}</th>
              <th>{t("common.actions")}</th>
            </tr></thead>
            <tbody>
              {result.versions.map((version) => (
                <tr key={version.id}>
                  <td>{version.version}</td>
                  <td>{new Date(version.snapshot_at).toLocaleString()}</td>
                  <td>
                    <button className="secondary-button" type="button" onClick={() => onRestore(version)}>
                      {t("common.restore")}
                    </button>
                  </td>
                </tr>
              ))}
              {result.versions.length === 0 && <tr><td colSpan={3}>{t("pages.noSnapshots")}</td></tr>}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
