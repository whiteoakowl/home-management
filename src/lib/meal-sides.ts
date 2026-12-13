/**
 * Meal-plan sides. A side is a meal-plan entry with `parentEntryId` set: it sits
 * in the same day and meal as its main dish, and is listed under it everywhere
 * (planner, print, calendar, Home). Pure, so it's unit-tested.
 */

/** Group rows into main meals, each with its sides (in the order given). Orphan sides become mains. */
export function groupSides<T>(rows: T[], idOf: (r: T) => string, parentOf: (r: T) => string | null | undefined): { main: T; sides: T[] }[] {
  const ids = new Set(rows.map(idOf));
  const sidesBy = new Map<string, T[]>();
  const mains: T[] = [];
  for (const r of rows) {
    const p = parentOf(r);
    if (p && ids.has(p)) sidesBy.set(p, [...(sidesBy.get(p) ?? []), r]);
    else mains.push(r);
  }
  return mains.map((main) => ({ main, sides: sidesBy.get(idOf(main)) ?? [] }));
}

/** "Steak with mashed potatoes and salad" (or just "Steak"). */
export function withSidesLabel(main: string, sides: string[]): string {
  const s = sides.map((x) => x.trim()).filter(Boolean);
  if (!s.length) return main;
  const list = s.length === 1 ? s[0]! : `${s.slice(0, -1).join(", ")} and ${s.at(-1)}`;
  return `${main} with ${list}`;
}

/**
 * Sides typed in the add-meal form (one per box). A name that matches a recipe
 * (ignoring case and extra spaces) becomes that recipe; anything else is free text.
 */
export function parseSides(values: string[], recipes: { id: string; name: string }[], max = 6): { recipeId: string | null; title: string | null }[] {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const byName = new Map(recipes.map((r) => [norm(r.name), r.id]));
  const seen = new Set<string>();
  const out: { recipeId: string | null; title: string | null }[] = [];
  for (const v of values) {
    const t = v.replace(/\s+/g, " ").trim().slice(0, 120);
    if (!t || seen.has(norm(t))) continue;
    seen.add(norm(t));
    const id = byName.get(norm(t));
    out.push(id ? { recipeId: id, title: null } : { recipeId: null, title: t });
    if (out.length >= max) break;
  }
  return out;
}
