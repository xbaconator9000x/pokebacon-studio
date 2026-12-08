import test from "node:test";
import assert from "node:assert/strict";
import { foldable } from "../dist/long-notes.js";

const note = (text, { id = "", role = null, inside = false, controls = false } = {}) => ({
  id,
  textContent: text,
  getAttribute: () => role,
  closest: () => (inside ? {} : null),
  querySelector: () => (controls ? {} : null),
});

test("only long plain explanations on browsing screens fold", () => {
  const long = "x".repeat(200);
  assert.equal(foldable(note(long), false), true);
  assert.equal(foldable(note("Short."), false), false);
  assert.equal(foldable(note(long), true), false, "confirmations stay readable");
  for (const options of [{ id: "status" }, { role: "alert" }, { inside: true }, { controls: true }]) assert.equal(foldable(note(long, options), false), false, JSON.stringify(options));
});
