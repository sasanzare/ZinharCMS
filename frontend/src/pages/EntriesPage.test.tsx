import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "../services/api";
import { importPortableModel } from "../content-models/portableModel";
import type {
  ContentEntryResponse,
  ContentTypeResponse,
  EntryRevisionListResponse,
  EntryRevisionResponse,
} from "../types/api";
import { EntriesPage } from "./EntriesPage";

vi.mock("../services/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  setApiAccessToken: vi.fn(),
  setApiOrganizationId: vi.fn(),
  setApiRefreshToken: vi.fn(),
  api: {
    contentTypes: { list: vi.fn() },
    entries: {
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      submitReview: vi.fn(),
      publish: vi.fn(),
      unpublish: vi.fn(),
      reject: vi.fn(),
      archive: vi.fn(),
      restore: vi.fn(),
      revisions: vi.fn(),
      revision: vi.fn(),
      restoreRevision: vi.fn(),
    },
  },
}));

const contentType: ContentTypeResponse = {
  id: "type-1",
  name: "Articles",
  slug: "articles",
  fields: { fields: [{ name: "title", label: "Title", type: "text", required: true }] },
  created_by: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const entry: ContentEntryResponse = {
  id: "entry-1",
  type_id: contentType.id,
  data: { title: "Current title", nested: { enabled: true } },
  status: "draft",
  version: 3,
  author_id: "author-1",
  published_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-03T00:00:00Z",
};

const revisions: EntryRevisionListResponse = {
  data: [
    { version: 3, source: "content_change", captured_at: "2026-01-03T00:00:00Z", created_by: "author-1" },
    { version: 2, source: "content_change", captured_at: "2026-01-02T00:00:00Z", created_by: "author-1" },
    { version: 1, source: "baseline", captured_at: "2026-01-01T00:00:00Z", created_by: "author-1" },
  ],
  next_cursor: null,
};

const olderRevision: EntryRevisionResponse = {
  ...revisions.data[1],
  data: { title: "Older title", nested: { enabled: true } },
  field_schema: contentType.fields,
};

const newerRevision: EntryRevisionResponse = {
  ...revisions.data[0],
  data: { title: "<b>New title</b>" },
  field_schema: contentType.fields,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.contentTypes.list).mockResolvedValue([contentType]);
  vi.mocked(api.entries.list).mockResolvedValue({ data: [entry], page: 1, per_page: 20 });
  vi.mocked(api.entries.get).mockResolvedValue({ ...entry, version: 4, data: { title: "Latest title" } });
  vi.mocked(api.entries.revisions).mockResolvedValue(revisions);
  vi.mocked(api.entries.revision).mockImplementation(async (_slug, _id, version) =>
    version === 2 ? olderRevision : newerRevision,
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openHistory() {
  await screen.findByText("Current title");
  fireEvent.click(screen.getByRole("button", { name: "Show revision history" }));
  return screen.findByRole("table", { name: "Revision history" });
}

describe("EntriesPage revision history", () => {
  it("compares saved payloads and restores the selected revision as a new draft version", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    const restored: ContentEntryResponse = {
      ...entry,
      version: 4,
      data: olderRevision.data,
      updated_at: "2026-01-04T00:00:00Z",
    };
    vi.mocked(api.entries.restoreRevision).mockResolvedValue(restored);
    render(<EntriesPage />);

    await openHistory();
    fireEvent.click(screen.getByRole("button", { name: "Compare revisions" }));
    const comparison = await screen.findByRole("table", { name: "Revision 2 compared with 3" });
    expect(within(comparison).getByText("/title")).toBeVisible();
    expect(within(comparison).getByText('"Older title"')).toBeVisible();
    expect(within(comparison).getByText('"<b>New title</b>"')).toBeVisible();
    expect(within(comparison).getByText("/nested")).toBeVisible();
    expect(within(comparison).getByText("Absent")).toBeVisible();
    expect(screen.queryByRole("bold")).not.toBeInTheDocument();
    expect(api.entries.update).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Revision to restore"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Restore as draft" }));
    expect(api.entries.restoreRevision).toHaveBeenCalledWith("articles", "entry-1", 2, 3);
    expect(await screen.findByText("Revision restored as version 4.")).toBeVisible();
    expect(screen.getAllByText("Restored revision").length).toBeGreaterThan(0);
  });

  it("disables recovery for a published entry", async () => {
    vi.mocked(api.entries.list).mockResolvedValue({
      data: [{ ...entry, status: "published", version: 7 }],
      page: 1,
      per_page: 20,
    });
    render(<EntriesPage />);

    await screen.findByText("Current title");
    fireEvent.click(screen.getByRole("button", { name: "Show revision history" }));
    await screen.findByRole("table", { name: "Revision history" });

    expect(screen.getByText("Revision recovery is available only while this entry is a draft.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Restore as draft" })).toBeDisabled();
    expect(api.entries.restoreRevision).not.toHaveBeenCalled();
  });

  it("sends the loaded version and warns when an editor save is stale", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    vi.mocked(api.entries.update).mockRejectedValue(new ApiError(409, "conflict: stale"));
    render(<EntriesPage />);

    await screen.findByText("Current title");
    fireEvent.click(screen.getByRole("button", { name: "Edit entry" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Unsaved edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

    expect(api.entries.update).toHaveBeenCalledWith("articles", "entry-1", expect.objectContaining({ title: "Unsaved edit", nested: { enabled: true } }), 3);
    expect(await screen.findByText("This entry changed after you opened it. Reload the entry before saving again.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Reload latest version" }));
    expect(api.entries.get).toHaveBeenCalledWith("articles", "entry-1");
    expect(await screen.findByLabelText("Title")).toHaveValue("Latest title");
  });

  it("shows loading, empty and retryable error states", async () => {
    let resolveHistory: ((value: EntryRevisionListResponse) => void) | undefined;
    vi.mocked(api.entries.revisions).mockImplementationOnce(
      () => new Promise((resolve) => { resolveHistory = resolve; }),
    ).mockRejectedValueOnce(new ApiError(503, "history temporarily unavailable"))
      .mockResolvedValueOnce({ data: [], next_cursor: null });
    render(<EntriesPage />);

    await screen.findByText("Current title");
    fireEvent.click(screen.getByRole("button", { name: "Show revision history" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading revision history…");
    await act(async () => resolveHistory?.({ data: [], next_cursor: null }));
    expect(await screen.findByText("No saved revisions are available.")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Hide revision history" }));
    fireEvent.click(screen.getByRole("button", { name: "Show revision history" }));
    expect(await screen.findByText("history temporarily unavailable")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retry loading history" }));
    expect(await screen.findByText("No saved revisions are available.")).toBeVisible();
  });
});

describe("EntriesPage imported model workflow", () => {
  it("creates a valid synthetic entry using a portable model schema", async () => {
    const imported = importPortableModel(JSON.stringify({
      format: "zinharcms.content-model",
      version: 1,
      model: {
        name: "Imported checklist",
        slug: "imported-checklist",
        fields: [
          { name: "title", label: "Title", type: "text", required: true },
          { name: "checks", label: "Check count", type: "number", required: false },
          { name: "enabled", label: "Enabled", type: "boolean", required: true },
        ],
      },
    }));
    const importedType: ContentTypeResponse = {
      ...contentType,
      id: "imported-type",
      name: imported.name,
      slug: imported.slug,
      fields: { fields: imported.fields },
    };
    vi.mocked(api.contentTypes.list).mockResolvedValue([importedType]);
    vi.mocked(api.entries.list).mockResolvedValue({ data: [], page: 1, per_page: 20 });
    vi.mocked(api.entries.create).mockResolvedValue({
      ...entry,
      id: "synthetic-entry",
      type_id: importedType.id,
      data: { title: "Synthetic draft", checks: 3, enabled: true },
    });
    render(<EntriesPage />);

    await screen.findByLabelText("Title");
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Synthetic draft" } });
    fireEvent.change(screen.getByLabelText("Check count"), { target: { value: "3" } });
    fireEvent.click(screen.getByLabelText("Enabled"));
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

    await waitFor(() => expect(api.entries.create).toHaveBeenCalledWith("imported-checklist", {
      title: "Synthetic draft",
      checks: 3,
      enabled: true,
    }));
    expect(api.entries.update).not.toHaveBeenCalled();
  });
});
