import { describe, expect, it } from "vitest";

import type { ContentTypeResponse } from "../types/api";
import {
  PORTABLE_MODEL_FORMAT,
  PORTABLE_MODEL_MAX_BYTES,
  PORTABLE_MODEL_VERSION,
  PortableModelError,
  exportPortableModel,
  importPortableModel,
  portableModelFilename,
} from "./portableModel";

const supportedModel = {
  id: "source-type-id",
  organization_id: "source-organization-id",
  name: "Release Checklist",
  slug: "release-checklist",
  created_by: "source-user-id",
  created_at: "2026-12-14T00:00:00Z",
  updated_at: "2026-12-14T00:00:00Z",
  fields: {
    fields: [
      { id: "source-title-id", name: "title", label: "Title", type: "text", required: true },
      { id: "source-count-id", name: "checks", label: "Check count", type: "number", required: false },
      { id: "source-enabled-id", name: "enabled", label: "Enabled", type: "boolean", required: true },
      { id: "source-review-id", name: "review_at", label: "Review at", type: "datetime", required: false },
    ],
  },
} as unknown as ContentTypeResponse;

function envelope(fields: unknown[] = [
  { name: "title", label: "Title", type: "text", required: true },
]) {
  return JSON.stringify({
    format: PORTABLE_MODEL_FORMAT,
    version: PORTABLE_MODEL_VERSION,
    model: { name: "Release Checklist", slug: "release-checklist", fields },
  });
}

describe("portable content models", () => {
  it("round trips only the supported scalar schema and regenerates local field ids", () => {
    const exported = exportPortableModel(supportedModel);
    const parsed = JSON.parse(exported) as Record<string, unknown>;
    const imported = importPortableModel(exported);

    expect(parsed).toEqual({
      format: "zinharcms.content-model",
      version: 1,
      model: {
        name: "Release Checklist",
        slug: "release-checklist",
        fields: [
          { name: "title", label: "Title", type: "text", required: true },
          { name: "checks", label: "Check count", type: "number", required: false },
          { name: "enabled", label: "Enabled", type: "boolean", required: true },
          { name: "review_at", label: "Review at", type: "datetime", required: false },
        ],
      },
    });
    expect(exported).not.toContain("source-organization-id");
    expect(exported).not.toContain("source-type-id");
    expect(exported).not.toContain("source-user-id");
    expect(exported).not.toContain("source-title-id");
    expect(imported.fields.map((field) => field.id)).toEqual([
      "title", "checks", "enabled", "review_at",
    ]);
  });

  it("rejects unsupported legacy field types with the field name", () => {
    const legacy = {
      ...supportedModel,
      fields: { fields: [{ name: "body", type: "richtext", required: true }] },
    } as unknown as ContentTypeResponse;

    expect(() => exportPortableModel(legacy)).toThrowError(
      expect.objectContaining({ code: "unsupported_type", details: { field: "body", type: "richtext" } }),
    );
  });

  it("rejects validation properties the format cannot preserve", () => {
    const legacy = {
      ...supportedModel,
      fields: { fields: [{ name: "title", type: "text", required: true, min_length: 2 }] },
    } as unknown as ContentTypeResponse;

    expect(() => exportPortableModel(legacy)).toThrowError(
      expect.objectContaining({
        code: "unsupported_field_property",
        details: { field: "title", property: "min_length" },
      }),
    );
  });

  it("rejects unknown envelope properties and unsupported versions", () => {
    const withTenant = JSON.stringify({
      format: PORTABLE_MODEL_FORMAT,
      version: PORTABLE_MODEL_VERSION,
      organization_id: "must-not-be-imported",
      model: { name: "Model", slug: "model", fields: [{ name: "title", type: "text", required: true }] },
    });
    expect(() => importPortableModel(withTenant)).toThrowError(
      expect.objectContaining({ code: "unknown_property", details: { property: "organization_id" } }),
    );

    const futureVersion = JSON.parse(envelope()) as Record<string, unknown>;
    futureVersion.version = 2;
    expect(() => importPortableModel(JSON.stringify(futureVersion))).toThrowError(
      expect.objectContaining({ code: "unsupported_version", details: { version: 2 } }),
    );
  });

  it("rejects duplicate JSON keys and duplicate field names", () => {
    const duplicateJsonProperty = `{"format":"zinharcms.content-model","format":"zinharcms.content-model","version":1,"model":{"name":"Model","slug":"model","fields":[{"name":"title","type":"text","required":true}]}}`;
    expect(() => importPortableModel(duplicateJsonProperty)).toThrowError(
      expect.objectContaining({ code: "duplicate_json_key", details: { property: "format" } }),
    );

    const duplicateFields = envelope([
      { name: "title", type: "text", required: true },
      { name: "title", type: "number", required: false },
    ]);
    expect(() => importPortableModel(duplicateFields)).toThrowError(
      expect.objectContaining({ code: "duplicate_field", details: { field: "title" } }),
    );
  });

  it("rejects oversized and empty schemas before import", () => {
    expect(() => importPortableModel(" ".repeat(PORTABLE_MODEL_MAX_BYTES + 1))).toThrowError(
      expect.objectContaining({ code: "too_large" }),
    );
    expect(() => importPortableModel(envelope([]))).toThrowError(
      expect.objectContaining({ code: "no_fields" }),
    );
  });

  it("validates model slugs and exports deterministic local filenames", () => {
    const invalid = JSON.parse(envelope()) as Record<string, unknown>;
    const model = invalid.model as Record<string, unknown>;
    model.slug = "UPPER CASE";
    expect(() => importPortableModel(JSON.stringify(invalid))).toThrowError(
      expect.objectContaining({ code: "invalid_slug" }),
    );
    expect(portableModelFilename("release-checklist")).toBe("release-checklist.zinhar-model.json");
  });

  it("uses a typed, localizable error for invalid JSON", () => {
    try {
      importPortableModel("{not json}");
      throw new Error("expected invalid JSON to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(PortableModelError);
      expect((error as PortableModelError).code).toBe("invalid_json");
    }
  });
});
