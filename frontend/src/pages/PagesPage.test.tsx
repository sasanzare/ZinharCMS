import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../services/api";
import type { PageResponse, PageVersionResponse } from "../types/api";
import { PagesPage } from "./PagesPage";

vi.mock("../services/api", () => ({
  ApiError: class ApiError extends Error {
    status = 500;
  },
  setApiAccessToken: vi.fn(),
  setApiOrganizationId: vi.fn(),
  setApiRefreshToken: vi.fn(),
  api: {
    baseUrl: "http://localhost:8080",
    pages: {
      list: vi.fn().mockResolvedValue({ data: [], page: 1, per_page: 20 }),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      publish: vi.fn(),
      unpublish: vi.fn(),
      versions: vi.fn().mockResolvedValue([]),
      restore: vi.fn(),
    },
    components: {
      list: vi.fn().mockResolvedValue([
        {
          id: "component-1",
          component_key: "hero-banner",
          name: "Hero Banner",
          category: "sections",
          props_schema: {
            title: { type: "text", label: "Title", required: true, default: "Welcome" },
            alignment: { type: "select", label: "Alignment", options: ["left", "center", "right"] },
          },
          is_system: true,
          created_at: "2026-06-19T00:00:00Z",
          updated_at: "2026-06-19T00:00:00Z",
        },
      ]),
    },
    marketplaceAdapters: {
      components: vi.fn().mockResolvedValue([
        {
          id: "marketplace-component-1",
          installation_id: "installation-1",
          component_key: "mp-pack-hero",
          name: "Marketplace Hero",
          category: "sections",
          props_schema: {},
          is_system: false,
          listing_title: "Pack",
          version: "1.0.0",
          enabled: true,
          created_at: "2026-07-10T00:00:00Z",
          updated_at: "2026-07-10T00:00:00Z",
        },
      ]),
    },
    marketplace: {
      installations: vi.fn().mockResolvedValue([]),
    },
  },
}));

const page: PageResponse = {
  id: "page-a", title: "Sample page", slug: "sample", status: "draft",
  page_json: { layout: { id: "root", type: "root" } },
  author_id: null, published_at: null, created_at: "", updated_at: "",
};

function snapshot(version: number, title: string): PageVersionResponse {
  return {
    id: `snapshot-${version}`, page_id: page.id, version, snapshot_at: "", created_by: null,
    page_json: { layout: page.page_json.layout, metadata: { title } },
  };
}

function showHistory(title: string) {
  const row = screen.getByRole("row", { name: new RegExp(title) });
  fireEvent.click(within(row).getByRole("button", { name: "Show versions" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.pages.list).mockResolvedValue({ data: [page], page: 1, per_page: 20 });
  vi.mocked(api.pages.versions).mockResolvedValue([]);
});
afterEach(cleanup);

describe("PagesPage", () => {
  it("renders the phase four page builder shell", async () => {
    render(<PagesPage />);

    expect(await screen.findByText("New page builder")).toBeInTheDocument();
    expect(await screen.findByText("Hero Banner")).toBeInTheDocument();
    expect(await screen.findByText("Marketplace Hero")).toBeInTheDocument();
    expect(screen.getByText("Drop components here")).toBeInTheDocument();
    expect(screen.getByText("Props editor")).toBeInTheDocument();
  });

  it("compares only the chosen pair and preserves unsaved editor input", async () => {
    const older = snapshot(2, "First title");
    const newer = snapshot(5, "<b>New title</b>");
    vi.mocked(api.pages.versions).mockResolvedValue([snapshot(6, "<b>New title</b>"), newer, older]);
    render(<PagesPage />);
    await screen.findByText(page.title);
    const title = screen.getByLabelText("Title");
    fireEvent.change(title, { target: { value: "Unsaved title" } });
    showHistory(page.title);
    const select = await screen.findByLabelText("Compare saved layouts");
    fireEvent.change(select, { target: { value: newer.id } });
    expect(screen.getByRole("table", { name: "Saved layout changes from version 2 to 5" })).toBeInTheDocument();
    expect(screen.getByText("/metadata/title")).toBeVisible();
    expect(screen.getByText('"First title"')).toBeVisible();
    expect(screen.getByText('"<b>New title</b>"')).toBeVisible();
    fireEvent.change(select, { target: { value: "snapshot-6" } });
    expect(screen.getByText("These versions have identical saved layouts.")).toBeVisible();
    expect(title).toHaveValue("Unsaved title");
    expect(api.pages.versions).toHaveBeenCalledExactlyOnceWith(page.id);
    expect(api.pages.create).not.toHaveBeenCalled();
    expect(api.pages.update).not.toHaveBeenCalled();
    expect(api.pages.restore).not.toHaveBeenCalled();
    expect(api.pages.publish).not.toHaveBeenCalled();
  });

  it("keeps the selected page when an earlier history request finishes late", async () => {
    const second = { ...page, id: "page-b", title: "Second page" };
    vi.mocked(api.pages.list).mockResolvedValue({ data: [page, second], page: 1, per_page: 20 });
    let resolveFirst!: (versions: PageVersionResponse[]) => void;
    vi.mocked(api.pages.versions).mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }));
    render(<PagesPage />);
    await screen.findByText(second.title);
    showHistory(page.title);
    showHistory(second.title);
    await screen.findByText("No snapshots found.");
    await act(async () => resolveFirst([snapshot(2, "Old page"), snapshot(1, "Older")]));
    expect(screen.getByRole("heading", { name: "Second page versions" })).toBeVisible();
    expect(screen.queryByLabelText("Compare saved layouts")).toBeNull();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("allows a failed read to be retried and keeps restore available for a single snapshot", async () => {
    const only = snapshot(1, "Only layout");
    vi.mocked(api.pages.versions).mockRejectedValueOnce(new Error()).mockResolvedValue([only]);
    vi.mocked(api.pages.restore).mockResolvedValue(page);
    render(<PagesPage />);
    await screen.findByText(page.title);
    showHistory(page.title);
    expect(await screen.findByRole("alert")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retry loading versions" }));
    const restore = await screen.findByRole("button", { name: "Restore" });
    expect(screen.queryByLabelText("Compare saved layouts")).toBeNull();
    fireEvent.click(restore);
    await screen.findByRole("heading", { name: "Page Builder Editor" });
    expect(api.pages.restore).toHaveBeenCalledExactlyOnceWith(page.id, 1);
  });
});
