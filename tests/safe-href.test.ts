import { test } from "node:test";
import assert from "node:assert/strict";
import { safeHref } from "../src/lib/safe-href";

test("notification links stay inside the app", () => {
  assert.equal(safeHref("/house/chores"), "/house/chores");
  assert.equal(safeHref("/calendar?view=week"), "/calendar?view=week");
  assert.equal(safeHref("//evil.example"), "/");
  assert.equal(safeHref("/\\evil.example"), "/");
  assert.equal(safeHref("https://evil.example"), "/");
  assert.equal(safeHref(undefined), "/");
});
