import { test } from "node:test";
import assert from "node:assert/strict";
import { creditFor } from "../src/lib/chore-credit";

test("a parent checking off a child's chore credits the child", () => {
  assert.deepEqual(creditFor(["jack"], "mom"), { credited: "jack", checkedOffBy: "mom" });
});
test("checking off your own chore is just you", () => {
  assert.deepEqual(creditFor(["jack"], "jack"), { credited: "jack", checkedOffBy: null });
  assert.deepEqual(creditFor(["jack", "serenity"], "serenity"), { credited: "serenity", checkedOffBy: null });
});
test("a team chore checked off by someone outside it credits the first person on the team", () => {
  assert.deepEqual(creditFor(["serenity", "jack"], "dad"), { credited: "serenity", checkedOffBy: "dad" });
});
test("an unassigned chore is credited to whoever did it", () => {
  assert.deepEqual(creditFor([], "mom"), { credited: "mom", checkedOffBy: null });
});
