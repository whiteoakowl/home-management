/**
 * A recipe as printed or downloaded: the pieces people can choose to include,
 * and the PDF layout. Pure (client-safe); the page builds the RecipeDoc.
 */
export const RECIPE_SECTIONS = [
  { key: "photo", label: "Photo" },
  { key: "byline", label: "Recipe by & making since" },
  { key: "description", label: "Description" },
  { key: "details", label: "Prep & cook time, temperature, servings" },
  { key: "tags", label: "Tags" },
  { key: "ingredients", label: "Ingredients" },
  { key: "instructions", label: "Instructions" },
  { key: "notes", label: "Special notes" },
  { key: "source", label: "Source" },
] as const;
export type RecipeSection = (typeof RECIPE_SECTIONS)[number]["key"];

/** Ticked to start with: everything except tags. */
export const DEFAULT_SECTIONS: RecipeSection[] = ["photo", "byline", "description", "details", "ingredients", "instructions", "notes", "source"];

/** "photo,ingredients" → the known sections in it; missing or empty → the defaults. */
export function parseSections(v: string | string[] | null | undefined): RecipeSection[] {
  const raw = (Array.isArray(v) ? v.join(",") : (v ?? "")).split(",").map((s) => s.trim());
  const keys = RECIPE_SECTIONS.map((s) => s.key).filter((k) => raw.includes(k));
  return keys.length ? keys : DEFAULT_SECTIONS;
}

export type RecipeDoc = {
  name: string;
  byline: string | null;
  description: string | null;
  details: string[];
  tags: string[];
  imageUrl: string | null;
  /** Section headings ({ section }) and ingredient lines ({ text }), in order. */
  ingredients: ({ section: string } | { text: string })[];
  instructions: string[];
  notes: string | null;
  source: string | null;
  /** "Scaled to 8 servings" when the quantities were changed. */
  scaledNote: string | null;
};

/** Which chosen sections actually have something to show. */
export const has = (doc: RecipeDoc, s: RecipeSection) =>
  ({
    photo: !!doc.imageUrl,
    byline: !!doc.byline,
    description: !!doc.description,
    details: doc.details.length > 0,
    tags: doc.tags.length > 0,
    ingredients: doc.ingredients.length > 0,
    instructions: doc.instructions.length > 0,
    notes: !!doc.notes,
    source: !!doc.source,
  })[s];

/** A file name for the download: "Grandmas-banana-bread.pdf". */
export const pdfFileName = (name: string) => `${name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "recipe"}.pdf`;

type Content = Record<string, unknown> | string;

/** The PDF font has ½ ¼ ¾ ⅛ but not ⅓, ⅔ and the rarer fractions: write those as "1 1/3". */
const FRACTIONS: Record<string, string> = { "⅐": "1/7", "⅑": "1/9", "⅒": "1/10", "⅓": "1/3", "⅔": "2/3", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
export const pdfText = (s: string) => s.replace(/(\d)?([⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅜⅝⅞])/g, (_, d: string | undefined, f: string) => `${d ? `${d} ` : ""}${FRACTIONS[f]}`);

/**
 * pdfmake document: title, chosen details, then ingredients in a narrow left
 * column beside the instructions, then notes across the full width.
 */
export function recipePdf(doc: RecipeDoc, show: RecipeSection[], image: string | null) {
  const on = (s: RecipeSection) => show.includes(s) && has(doc, s);
  const content: Content[] = [{ text: doc.name, style: "title" }];
  if (on("byline")) content.push({ text: doc.byline!, style: "muted", margin: [0, 2, 0, 0] });
  if (on("details") || doc.scaledNote) content.push({ text: [...(on("details") ? doc.details : []), ...(doc.scaledNote ? [doc.scaledNote] : [])].join("  ·  "), style: "muted", margin: [0, 4, 0, 0] });
  if (on("tags")) content.push({ text: doc.tags.join(", "), style: "muted", margin: [0, 2, 0, 0] });
  if (on("photo") && image) content.push({ image, fit: [515, 220], alignment: "center", margin: [0, 10, 0, 0] });
  if (on("description")) content.push({ text: pdfText(doc.description!), margin: [0, 10, 0, 0] });

  const ing: Content[] = on("ingredients")
    ? [
        { text: "INGREDIENTS", style: "heading" },
        ...doc.ingredients.map((i) => ("section" in i ? { text: i.section, bold: true, margin: [0, 6, 0, 2] } : { text: `•  ${pdfText(i.text)}`, margin: [0, 0, 0, 3] })),
      ]
    : [];
  const steps: Content[] = on("instructions")
    ? [{ text: "INSTRUCTIONS", style: "heading" }, { ol: doc.instructions.map((s) => ({ text: pdfText(s), margin: [0, 0, 0, 6] })), markerColor: "#6b2a5c" }]
    : [];
  if (ing.length && steps.length) content.push({ columns: [{ width: "34%", stack: ing }, { width: "*", stack: steps }], columnGap: 22, margin: [0, 14, 0, 0] });
  else if (ing.length || steps.length) content.push({ stack: [...ing, ...steps], margin: [0, 14, 0, 0] });

  if (on("notes")) content.push({ table: { widths: ["*"], body: [[{ stack: [{ text: "SPECIAL NOTES", style: "heading" }, { text: pdfText(doc.notes!) }] }]] }, layout: { hLineColor: "#999", vLineColor: "#999", paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 6, paddingBottom: () => 6 }, margin: [0, 14, 0, 0] });
  if (on("source")) content.push({ text: `Source: ${doc.source}`, style: "muted", margin: [0, 12, 0, 0] });

  return {
    pageSize: "LETTER",
    pageMargins: [40, 40, 40, 40],
    info: { title: doc.name },
    content,
    defaultStyle: { font: "Roboto", fontSize: 10.5, lineHeight: 1.2, color: "#1f1720" },
    styles: {
      title: { fontSize: 22, bold: true },
      muted: { fontSize: 9.5, color: "#6b6470" },
      heading: { fontSize: 9, bold: true, color: "#6b6470", characterSpacing: 0.8, margin: [0, 0, 0, 6] },
    },
  };
}
