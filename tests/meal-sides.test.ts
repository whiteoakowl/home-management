import { test } from "node:test";
import assert from "node:assert/strict";
import { groupSides, parseSides, withSidesLabel } from "../src/lib/meal-sides";

test("sides are grouped under their meal; several meals can share a slot", () => {
  const rows = [
    { id: "a", parent: null, n: "Steak" },
    { id: "b", parent: "a", n: "Mashed potatoes" },
    { id: "c", parent: null, n: "Kids' mac & cheese" },
    { id: "d", parent: "a", n: "Salad" },
    { id: "e", parent: "gone", n: "Orphan side" },
  ];
  const g = groupSides(rows, (r) => r.id, (r) => r.parent);
  assert.deepEqual(
    g.map(({ main, sides }) => [main.n, sides.map((s) => s.n)]),
    [
      ["Steak", ["Mashed potatoes", "Salad"]],
      ["Kids' mac & cheese", []],
      ["Orphan side", []],
    ],
  );
});

test("labels read naturally", () => {
  assert.equal(withSidesLabel("Steak", []), "Steak");
  assert.equal(withSidesLabel("Steak", ["Salad"]), "Steak with Salad");
  assert.equal(withSidesLabel("Steak", ["Mashed potatoes", " ", "Salad", "Rolls"]), "Steak with Mashed potatoes, Salad and Rolls");
});

test("typed sides match recipes by name; blanks and repeats are dropped; capped", () => {
  const recipes = [{ id: "r1", name: "Garlic Mashed Potatoes" }];
  assert.deepEqual(parseSides(["garlic  mashed potatoes", "", "Salad", "salad", "  Corn "], recipes), [
    { recipeId: "r1", title: null },
    { recipeId: null, title: "Salad" },
    { recipeId: null, title: "Corn" },
  ]);
  assert.equal(parseSides(["a", "b", "c", "d", "e", "f", "g", "h"], [], 6).length, 6);
});
