import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SECTIONS, parseSections, pdfFileName, pdfText, recipePdf, type RecipeDoc } from "../src/lib/recipe-output";

const doc: RecipeDoc = {
  name: "Grandma's Banana Bread",
  byline: "Recipe by Grandma Rose",
  description: "Moist and sweet.",
  details: ["Prep 15 min", "Serves 8"],
  tags: ["baking"],
  imageUrl: null,
  ingredients: [{ section: "Batter" }, { text: "1⅓ cups flour" }, { text: "⅔ cup sugar" }],
  instructions: ["Mix.", "Bake 1 hour."],
  notes: "Freezes well.",
  source: "Family card",
  scaledNote: null,
};

test("only known sections are kept; nothing chosen means the defaults", () => {
  assert.deepEqual(parseSections("notes,bogus,ingredients"), ["ingredients", "notes"]);
  assert.deepEqual(parseSections(""), DEFAULT_SECTIONS);
  assert.ok(!DEFAULT_SECTIONS.includes("tags"));
});

test("fractions the PDF font lacks are spelled out", () => {
  assert.equal(pdfText("1⅓ cups flour"), "1 1/3 cups flour");
  assert.equal(pdfText("⅔ cup sugar"), "2/3 cup sugar");
  assert.equal(pdfText("½ tsp salt"), "½ tsp salt");
});

test("PDF: ingredients in a narrow left column beside instructions, notes below, only what was ticked", () => {
  const pdf = recipePdf(doc, ["ingredients", "instructions", "notes"], null);
  const parts = pdf.content as Record<string, unknown>[];
  const cols = parts.find((c) => typeof c === "object" && "columns" in c) as { columns: { width: string }[] };
  assert.equal(cols.columns[0]!.width, "34%");
  assert.equal(cols.columns[1]!.width, "*");
  assert.ok(parts.indexOf(cols as never) < parts.findIndex((c) => typeof c === "object" && "table" in c), "notes come after the columns");
  assert.ok(!JSON.stringify(pdf).includes("Grandma Rose"), "byline left out");
  assert.ok(JSON.stringify(pdf).includes("1 1/3 cups flour"));
  assert.equal(pdfFileName(doc.name), "Grandma-s-Banana-Bread.pdf");
});
