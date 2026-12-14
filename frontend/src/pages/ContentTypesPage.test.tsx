import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "../services/api";
import { makeContentTypeStarter } from "../content-models/starters";
import { useAppStore } from "../stores/useAppStore";
import { ContentTypesPage } from "./ContentTypesPage";

vi.mock("../services/api", () => {
  class MockApiError extends Error {
    constructor(readonly status: number, message: string) {
      super(message);
    }
  }
  return {
    ApiError: MockApiError,
    setApiOrganizationId: vi.fn(),
    api: {
      contentTypes: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    },
  };
});

const existing = {
  id: "existing", name: "Existing model", slug: "existing",
  fields: { fields: [{ id: "title", name: "title", type: "text" as const, required: true }] },
  created_by: null, created_at: "", updated_at: "",
};

const portableModel = {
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
};

function chooseModelFile(json: unknown) {
  const contents = JSON.stringify(json);
  const file = new File([contents], "synthetic-model.json", { type: "application/json" });
  Object.defineProperty(file, "text", { configurable: true, value: async () => contents });
  fireEvent.change(screen.getByLabelText("Model JSON file"), { target: { files: [file] } });
}

beforeEach(() => {
  vi.clearAllMocks();
  useAppStore.setState({
    organizations: [{ id: "target-org", name: "Target organization", slug: "target-org", role: "owner", status: "active" }],
    activeOrganizationId: "target-org",
  });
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

describe("portable content models", () => {
  it("downloads a versioned model envelope without local or tenant identifiers", async () => {
    const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
    const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
    const blobs: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        blobs.push(blob);
        return "blob:synthetic-model";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const downloads: HTMLAnchorElement[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function clickAnchor(this: HTMLAnchorElement) {
      downloads.push(this);
    });

    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    fireEvent.click(screen.getByRole("button", { name: "Export model Existing model" }));

    expect(downloads[0]?.download).toBe("existing.zinhar-model.json");
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(blobs[0]).toBeInstanceOf(Blob);
    expect(blobs[0].type).toBe("application/json;charset=utf-8");
    expect(blobs[0].size).toBeGreaterThan(0);

    click.mockRestore();
    if (originalCreate) Object.defineProperty(URL, "createObjectURL", originalCreate);
    else Reflect.deleteProperty(URL, "createObjectURL");
    if (originalRevoke) Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
    else Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("fails export of an unrepresentable legacy model with a field-specific error", async () => {
    vi.mocked(api.contentTypes.list).mockResolvedValueOnce([{
      ...existing,
      fields: { fields: [{ id: "body", name: "body", type: "richtext" as const, required: true }] },
    }]);
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");

    fireEvent.click(screen.getByRole("button", { name: "Export model Existing model" }));

    expect(await screen.findByText("Field 'body' uses unsupported type 'richtext'.")).toBeInTheDocument();
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("shows a local editable preview and creates only after explicit confirmation in the active organization", async () => {
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile(portableModel);
    const preview = await screen.findByRole("region", { name: "Review imported model" });

    expect(within(preview).getByText("Target organization: Target organization")).toBeInTheDocument();
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
    fireEvent.change(within(preview).getByLabelText("Slug"), { target: { value: "portable-checklist" } });
    fireEvent.change(within(preview).getAllByLabelText("Field label")[0], { target: { value: "Checklist title" } });
    fireEvent.click(within(preview).getByRole("button", { name: "Create model" }));

    await waitFor(() => expect(api.contentTypes.create).toHaveBeenCalledWith({
      name: "Imported checklist",
      slug: "portable-checklist",
      fields: { fields: [
        { id: "title", name: "title", label: "Checklist title", type: "text", required: true },
        { id: "checks", name: "checks", label: "Check count", type: "number", required: false },
        { id: "enabled", name: "enabled", label: "Enabled", type: "boolean", required: true },
      ] },
    }));
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("cancels preview without sending a mutation", async () => {
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile(portableModel);
    const preview = await screen.findByRole("region", { name: "Review imported model" });

    fireEvent.click(within(preview).getAllByRole("button", { name: "Cancel" }).at(-1)!);

    expect(screen.queryByRole("region", { name: "Review imported model" })).not.toBeInTheDocument();
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("rejects invalid format and duplicate fields before any API mutation", async () => {
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile({ ...portableModel, version: 2 });
    expect(await screen.findByRole("alert")).toHaveTextContent("Model format version 2 is not supported.");
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    expect(api.contentTypes.update).not.toHaveBeenCalled();

    chooseModelFile({
      ...portableModel,
      model: { ...portableModel.model, fields: [portableModel.model.fields[0], portableModel.model.fields[0]] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Field 'title' appears more than once.");
    expect(api.contentTypes.create).not.toHaveBeenCalled();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("blocks a current slug collision, allows rename, and never calls update", async () => {
    const colliding = { ...portableModel, model: { ...portableModel.model, slug: "existing" } };
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile(colliding);
    const preview = await screen.findByRole("region", { name: "Review imported model" });

    expect(within(preview).getByRole("alert")).toHaveTextContent("Slug 'existing' already exists");
    expect(within(preview).getByRole("button", { name: "Create model" })).toBeDisabled();
    fireEvent.change(within(preview).getByLabelText("Slug"), { target: { value: "existing-copy" } });
    fireEvent.click(within(preview).getByRole("button", { name: "Create model" }));

    await waitFor(() => expect(api.contentTypes.create).toHaveBeenCalledOnce());
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("keeps the preview after a simultaneous save wins the slug race", async () => {
    const concurrentModel = { ...existing, id: "concurrent", slug: "raced-model" };
    vi.mocked(api.contentTypes.list).mockReset();
    vi.mocked(api.contentTypes.list).mockResolvedValueOnce([existing]).mockResolvedValue([existing, concurrentModel]);
    vi.mocked(api.contentTypes.create).mockRejectedValueOnce(new ApiError(409, "slug conflict"));
    const raced = { ...portableModel, model: { ...portableModel.model, slug: "raced-model" } };
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile(raced);
    const preview = await screen.findByRole("region", { name: "Review imported model" });
    fireEvent.click(within(preview).getByRole("button", { name: "Create model" }));

    expect(await within(preview).findByRole("alert")).toHaveTextContent("Slug 'raced-model' was created by another save.");
    await waitFor(() => expect(within(preview).getByRole("button", { name: "Create model" })).toBeDisabled());
    expect(screen.getByRole("region", { name: "Review imported model" })).toBeInTheDocument();
    expect(api.contentTypes.update).not.toHaveBeenCalled();
  });

  it("allows preview for a viewer but denies creation in the target organization", async () => {
    useAppStore.setState({
      organizations: [{ id: "target-org", name: "Target organization", slug: "target-org", role: "viewer", status: "active" }],
      activeOrganizationId: "target-org",
    });
    render(<ContentTypesPage />);
    await screen.findByText("Existing model");
    chooseModelFile(portableModel);
    const preview = await screen.findByRole("region", { name: "Review imported model" });

    expect(within(preview).getByRole("alert")).toHaveTextContent("This organization role cannot create content models.");
    expect(within(preview).getByRole("button", { name: "Create model" })).toBeDisabled();
    expect(api.contentTypes.create).not.toHaveBeenCalled();
  });
});
