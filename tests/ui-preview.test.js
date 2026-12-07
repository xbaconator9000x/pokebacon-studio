import test from "node:test";
import assert from "node:assert/strict";
import { uiDrawList } from "../dist/ui-preview.js";
const colours = { paper: "#fff", ink: "#000", border: "#888", accent: "#0f0", danger: "#f00" };
const el = (o) => ({ fill: "paper", stroke: "border", x: 0, y: 0, width: 50, height: 10, ...o });
test("elements are visible unless visible===false", () => {
  const ops = uiDrawList({ colours }, { elements: [el({ type: "window" }), el({ type: "window", visible: false })] });
  assert.equal(ops.length, 1);
});
test("bars draw only the clamped filled portion like PBUI_Draw", () => {
  const ops = uiDrawList({ colours }, { elements: [el({ type: "bar", value: 5, max: 10 }), el({ type: "bar", value: 99, max: 10 })] });
  assert.deepEqual(ops.map((o) => o.w), [25, 50]);
});
test("text lines beyond the box are dropped and the rest clipped", () => {
  const ops = uiDrawList({ colours }, { elements: [el({ type: "text", height: 24, text: "a\nb\nc\nd" })] });
  assert.equal(ops.length, 2);
  assert.equal(ops[0].clip.w, 50);
});
