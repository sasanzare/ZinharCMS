import type { ContentTypeResponse, FieldSchema } from "../types/api";

export const PORTABLE_MODEL_FORMAT = "zinharcms.content-model" as const;
export const PORTABLE_MODEL_VERSION = 1 as const;
export const PORTABLE_MODEL_MAX_BYTES = 64 * 1024;

export const PORTABLE_FIELD_TYPES = ["text", "number", "boolean", "datetime"] as const;
export type PortableFieldType = (typeof PORTABLE_FIELD_TYPES)[number];

export type PortableModelDraft = {
  name: string;
  slug: string;
  fields: FieldSchema[];
};

type PortableField = {
  name: string;
  label?: string;
  type: PortableFieldType;
  required: boolean;
};

type PortableEnvelope = {
  format: typeof PORTABLE_MODEL_FORMAT;
  version: typeof PORTABLE_MODEL_VERSION;
  model: {
    name: string;
    slug: string;
    fields: PortableField[];
  };
};

export type PortableModelErrorCode =
  | "too_large"
  | "invalid_json"
  | "duplicate_json_key"
  | "wrong_format"
  | "unsupported_version"
  | "unknown_property"
  | "invalid_model"
  | "invalid_slug"
  | "no_fields"
  | "duplicate_field"
  | "invalid_field"
  | "unsupported_type"
  | "unsupported_field_property";

export class PortableModelError extends Error {
  constructor(
    readonly code: PortableModelErrorCode,
    readonly details: Record<string, string | number> = {},
  ) {
    super(code);
    this.name = "PortableModelError";
  }
}

const modelMetadataProperties = new Set([
  "id",
  "organization_id",
  "created_by",
  "created_at",
  "updated_at",
]);
const sourceFieldProperties = new Set(["id", "name", "label", "type", "required"]);
const envelopeProperties = new Set(["format", "version", "model"]);
const modelProperties = new Set(["name", "slug", "fields"]);
const portableFieldProperties = new Set(["name", "label", "type", "required"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unknownProperty(
  value: Record<string, unknown>,
  allowed: Set<string>,
  context: "model" | "field",
  fieldName?: string,
) {
  const unexpected = Object.keys(value).find((property) => !allowed.has(property));
  if (unexpected) {
    if (context === "field") {
      throw new PortableModelError("unsupported_field_property", {
        field: fieldName ?? "?",
        property: unexpected,
      });
    }
    throw new PortableModelError("unknown_property", { property: unexpected });
  }
}

function isPortableFieldType(value: unknown): value is PortableFieldType {
  return typeof value === "string" && (PORTABLE_FIELD_TYPES as readonly string[]).includes(value);
}

function isValidFieldName(value: string) {
  return /^[a-z_][a-z0-9_]*$/.test(value);
}

export function isValidContentTypeSlug(value: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function assertValidModelNameAndSlug(name: unknown, slug: unknown): { name: string; slug: string } {
  if (typeof name !== "string" || !name.trim()) {
    throw new PortableModelError("invalid_model");
  }
  if (typeof slug !== "string" || !isValidContentTypeSlug(slug)) {
    throw new PortableModelError("invalid_slug");
  }
  return { name, slug };
}

function assertNoDuplicateObjectKeys(json: string) {
  const scopes: Array<Set<string> | null> = [];
  let index = 0;

  while (index < json.length) {
    const character = json[index];
    if (character === '"') {
      const start = index;
      index += 1;
      while (index < json.length) {
        if (json[index] === "\\") {
          index += 2;
        } else if (json[index] === '"') {
          break;
        } else {
          index += 1;
        }
      }

      const end = Math.min(index + 1, json.length);
      const rawString = json.slice(start, end);
      let next = end;
      while (/\s/.test(json[next] ?? "")) next += 1;
      if (json[next] === ":") {
        const scope = scopes.at(-1);
        if (scope) {
          let key: string;
          try {
            key = JSON.parse(rawString) as string;
          } catch {
            throw new PortableModelError("invalid_json");
          }
          if (scope.has(key)) {
            throw new PortableModelError("duplicate_json_key", { property: key });
          }
          scope.add(key);
        }
      }
      index = end;
      continue;
    }

    if (character === "{") scopes.push(new Set<string>());
    else if (character === "[") scopes.push(null);
    else if (character === "}" || character === "]") scopes.pop();
    index += 1;
  }
}

function validatePortableFields(fields: unknown): PortableField[] {
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new PortableModelError("no_fields");
  }

  const names = new Set<string>();
  return fields.map((value) => {
    if (!isRecord(value)) throw new PortableModelError("invalid_field");
    unknownProperty(value, portableFieldProperties, "field", typeof value.name === "string" ? value.name : "?");

    const { name, label, type, required } = value;
    if (typeof name !== "string" || !isValidFieldName(name)) {
      throw new PortableModelError("invalid_field", {
        field: typeof name === "string" ? name : "?",
      });
    }
    if (names.has(name)) throw new PortableModelError("duplicate_field", { field: name });
    names.add(name);
    if (label !== undefined && typeof label !== "string") {
      throw new PortableModelError("invalid_field", { field: name });
    }
    if (!isPortableFieldType(type)) {
      throw new PortableModelError("unsupported_type", {
        field: name,
        type: typeof type === "string" ? type : "?",
      });
    }
    if (typeof required !== "boolean") throw new PortableModelError("invalid_field", { field: name });

    return {
      name,
      ...(label === undefined ? {} : { label }),
      type,
      required,
    };
  });
}

function envelopeToDraft(value: unknown): PortableModelDraft {
  if (!isRecord(value)) throw new PortableModelError("invalid_model");
  unknownProperty(value, envelopeProperties, "model");
  if (value.format !== PORTABLE_MODEL_FORMAT) throw new PortableModelError("wrong_format");
  if (value.version !== PORTABLE_MODEL_VERSION) {
    throw new PortableModelError("unsupported_version", {
      version: typeof value.version === "number" || typeof value.version === "string" ? value.version : "?",
    });
  }

  const model = value.model;
  if (!isRecord(model)) throw new PortableModelError("invalid_model");
  unknownProperty(model, modelProperties, "model");
  const identity = assertValidModelNameAndSlug(model.name, model.slug);
  const portableFields = validatePortableFields(model.fields);

  return {
    ...identity,
    fields: portableFields.map((field): FieldSchema => ({ ...field, id: field.name })),
  };
}

export function validatePortableModelDraft(draft: {
  name: unknown;
  slug: unknown;
  fields: unknown;
}): PortableModelDraft {
  const identity = assertValidModelNameAndSlug(draft.name, draft.slug);
  const portableFields = validatePortableFields(draft.fields);
  return {
    ...identity,
    fields: portableFields.map((field): FieldSchema => ({ ...field, id: field.name })),
  };
}

export function importPortableModel(json: string): PortableModelDraft {
  if (new TextEncoder().encode(json).byteLength > PORTABLE_MODEL_MAX_BYTES) {
    throw new PortableModelError("too_large", { maxBytes: PORTABLE_MODEL_MAX_BYTES });
  }

  try {
    assertNoDuplicateObjectKeys(json);
    return envelopeToDraft(JSON.parse(json) as unknown);
  } catch (error) {
    if (error instanceof PortableModelError) throw error;
    throw new PortableModelError("invalid_json");
  }
}

export function exportPortableModel(contentType: ContentTypeResponse): string {
  const model = contentType as ContentTypeResponse & Record<string, unknown>;
  unknownProperty(model, new Set([...modelMetadataProperties, "name", "slug", "fields"]), "model");
  const identity = assertValidModelNameAndSlug(model.name, model.slug);

  const schema = model.fields as unknown;
  if (!isRecord(schema)) throw new PortableModelError("invalid_model");
  unknownProperty(schema, new Set(["fields"]), "model");
  const sourceFields = schema.fields;
  if (!Array.isArray(sourceFields) || sourceFields.length === 0) {
    throw new PortableModelError("no_fields");
  }

  const fields = sourceFields.map((value): PortableField => {
    if (!isRecord(value)) throw new PortableModelError("invalid_field");
    const fieldName = typeof value.name === "string" ? value.name : "?";
    unknownProperty(value, sourceFieldProperties, "field", fieldName);
    if (value.id !== undefined && value.id !== null && typeof value.id !== "string") {
      throw new PortableModelError("unsupported_field_property", { field: fieldName, property: "id" });
    }
    if (value.label !== undefined && value.label !== null && typeof value.label !== "string") {
      throw new PortableModelError("invalid_field", { field: fieldName });
    }
    if (!isPortableFieldType(value.type)) {
      throw new PortableModelError("unsupported_type", {
        field: fieldName,
        type: typeof value.type === "string" ? value.type : "?",
      });
    }
    return {
      name: value.name as string,
      ...(typeof value.label === "string" ? { label: value.label } : {}),
      type: value.type,
      required: value.required === undefined ? false : (value.required as boolean),
    };
  });

  const envelope: PortableEnvelope = {
    format: PORTABLE_MODEL_FORMAT,
    version: PORTABLE_MODEL_VERSION,
    model: {
      ...identity,
      fields: validatePortableFields(fields),
    },
  };
  const json = `${JSON.stringify(envelope, null, 2)}\n`;
  if (new TextEncoder().encode(json).byteLength > PORTABLE_MODEL_MAX_BYTES) {
    throw new PortableModelError("too_large", { maxBytes: PORTABLE_MODEL_MAX_BYTES });
  }
  return json;
}

export function portableModelFilename(slug: string) {
  return `${slug}.zinhar-model.json`;
}
