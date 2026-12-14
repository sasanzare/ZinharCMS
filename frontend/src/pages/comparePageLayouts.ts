import type { JsonRecord, JsonValue, PageJson } from "../types/api";

export const maxLayoutChanges = 50;

type Change = { path: string; before?: JsonValue; after?: JsonValue };

function isRecord(value: JsonValue | undefined): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function comparePageLayouts(older: PageJson, newer: PageJson) {
  const changes: Change[] = [];
  let truncated = false;

  function visit(before: JsonValue | undefined, after: JsonValue | undefined, path: string) {
    if (before === after) return;

    if (Array.isArray(before) && Array.isArray(after)) {
      for (let index = 0; index < Math.max(before.length, after.length) && !truncated; index++) {
        visit(before[index], after[index], `${path}/${index}`);
      }
    } else if (isRecord(before) && isRecord(after)) {
      const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
      for (const key of [...keys].sort()) {
        const segment = key.replaceAll("~", "~0").replaceAll("/", "~1");
        visit(
          Object.hasOwn(before, key) ? before[key] : undefined,
          Object.hasOwn(after, key) ? after[key] : undefined,
          `${path}/${segment}`,
        );
        if (truncated) break;
      }
    } else if (changes.length < maxLayoutChanges) {
      changes.push({ path, before, after });
    } else {
      truncated = true;
    }
  }

  visit(older, newer, "");
  return { changes, truncated };
}
