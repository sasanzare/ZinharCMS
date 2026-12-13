import type { FieldSchema } from "../types/api";

type StarterField = readonly [name: string, label: string, type: FieldSchema["type"], required: boolean];
type Starter = { name: string; slug: string; fields: readonly StarterField[] };

const title: StarterField = ["title", "Title", "text", true];

const starters = {
  article: {
    name: "Article",
    slug: "article",
    fields: [title, ["summary", "Summary", "longtext", false], ["body", "Body", "richtext", true]],
  },
  documentation: {
    name: "Documentation",
    slug: "documentation",
    fields: [title, ["section", "Section", "text", false], ["body", "Body", "richtext", true]],
  },
  faq: {
    name: "Frequently Asked Question",
    slug: "faq",
    fields: [["title", "Question", "text", true], ["answer", "Answer", "longtext", true], ["topic", "Topic", "text", false]],
  },
} as const satisfies Record<string, Starter>;

export type ContentTypeStarter = keyof typeof starters;

export function makeContentTypeStarter(key: ContentTypeStarter) {
  const { name, slug, fields } = starters[key];
  return {
    id: null,
    name,
    slug,
    fields: fields.map(([fieldName, label, type, required]): FieldSchema => ({
      id: fieldName, name: fieldName, label, type, required,
    })),
  };
}
