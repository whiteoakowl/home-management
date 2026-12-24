import { fileUrl } from "./files";
import { formatQty } from "./ingredients";
import type { getRecipe } from "./recipes";
import type { RecipeDoc } from "./recipe-output";

type Data = NonNullable<Awaited<ReturnType<typeof getRecipe>>>;

/** Recipe servings from a ?servings= value (1–50), or the recipe's own. */
export function servingsFor(base: number | null, wanted: unknown) {
  return Math.max(1, Math.min(50, Number(wanted) || base || 1));
}

/**
 * The recipe as printed or downloaded, at the chosen servings. At the
 * recipe's own servings each ingredient keeps its original wording
 * ("2 cups flour, sifted"); scaled, quantities are recalculated.
 */
export function recipeDoc({ r, ingredients }: Data, servings: number): RecipeDoc {
  const base = r.servings ?? null;
  const scale = base ? servings / base : 1;
  const prep = r.prepTime ?? (r.prepMinutes ? `${r.prepMinutes} min` : null);
  const cook = r.cookTime ?? (r.cookMinutes ? `${r.cookMinutes} min` : null);
  const lines: RecipeDoc["ingredients"] = [];
  ingredients.forEach((i, n) => {
    if (i.section && i.section !== ingredients[n - 1]?.section) lines.push({ section: i.section });
    const q = i.quantity !== null ? Number(i.quantity) : null;
    const text =
      scale === 1 || q === null
        ? (i.original ?? [formatQty(q), i.unit, i.name].filter(Boolean).join(" "))
        : `${[formatQty(q * scale), i.unit, i.name].filter(Boolean).join(" ")}${i.optional ? " (optional)" : ""}`;
    lines.push({ text });
  });
  return {
    name: r.name,
    byline: [r.recipeBy && `Recipe by ${r.recipeBy}`, r.makingSince && `Making since ${r.makingSince}`].filter(Boolean).join(" · ") || null,
    description: r.description,
    details: [prep && `Prep ${prep}`, cook && `Cook ${cook}`, !prep && !cook && r.totalMinutes ? `Total ${r.totalMinutes} min` : null, r.temperature, base || servings > 1 ? `Serves ${servings}` : null].filter((x): x is string => !!x),
    tags: r.tags,
    imageUrl: fileUrl(r.imageFileId),
    ingredients: lines,
    instructions: r.instructions,
    notes: r.notes,
    source: r.source,
    scaledNote: scale !== 1 ? `Scaled to ${servings} servings` : null,
  };
}
