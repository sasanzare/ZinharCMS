import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../services/api";
import { makeContentTypeStarter } from "../content-models/starters";
import { ContentTypesPage } from "./ContentTypesPage";

vi.mock("../services/api", () => ({
  ApiError: class ApiError extends Error {},
  api: {
    contentTypes: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
}));

const existing = {
  id: "existing", name: "Existing model", slug: "existing",
  fields: { fields: [{ id: "title", name: "title", type: "text" as const, required: true }] },
  created_by: null, created_at: "", updated_at: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.contentTypes.list).mockResolvedValue([existing]);
  vi.mocked(api.contentTypes.create).mockResolvedValue(existing);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Content model starters", () => {
  it("fills an editable draft and calls create only after Save", async () => {
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    fireEvent.click(screen.getByRole("button", { name: "FAQ" }));
    expect(screen.getByLabelText("Slug")).toHaveValue("faq");
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    const questionLabel = screen.getAllByLabelText("Field label")[0];
    fireEvent.change(questionLabel, { target: { value: "Common question" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schema" }));
    const expected = makeContentTypeStarter("faq");
    expected.fields[0].label = "Common question";
    await waitFor(() => expect(api.contentTypes.create).toHaveBeenCalledWith({
      name: expected.name, slug: expected.slug, fields: { fields: expected.fields },
    }));
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("keeps an edited draft when replacement is declined", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    fireEvent.change(screen.getByLabelText("Slug"), { target: { value: "my-draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Documentation" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByLabelText("Slug")).toHaveValue("my-draft");
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Documentation" }));
    expect(screen.getByLabelText("Slug")).toHaveValue("documentation");
    expect(api.contentTypes.create).not.toHaveBeenCalled();
  });

  it("does not offer starters while editing a saved model", async () => {
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    fireEvent.click(screen.getByRole("button", { name: "Edit Existing model" }));
    expect(screen.getByLabelText("Slug")).toHaveValue("existing");
    expect(screen.queryByRole("group", { name: "Start from a template" })).not.toBeInTheDocument();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("returns independent drafts with unique, valid field identifiers", () => {
    for (const key of ["article", "documentation", "faq"] as const) {
      const first = makeContentTypeStarter(key);
      const second = makeContentTypeStarter(key);
      expect(first).toEqual(second);
      expect(first.fields[0]).not.toBe(second.fields[0]);
      const names = first.fields.map((field) => field.name);
      expect(new Set(names).size).toBe(names.length);
      expect(names.every((name) => /^[a-z][a-z0-9_]*$/.test(name))).toBe(true);
    }
  });
});
