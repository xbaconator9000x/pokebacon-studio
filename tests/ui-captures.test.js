import test from "node:test";
import assert from "node:assert/strict";
import { backdropKind, readCapture, writeCapture, screenshotScale } from "../dist/ui-captures.js";

test("a screen picks its game picture by choice first, then by name", () => {
  assert.equal(backdropKind({ name: "Main menu" }), "start");
  assert.equal(backdropKind({ name: "Bag copy" }), "bag");
  assert.equal(backdropKind({ name: "Battle commands" }), "battle");
  assert.equal(backdropKind({ name: "Dialogue" }), "");
  assert.equal(backdropKind({ name: "Bag", backdrop: "none" }), "");
  assert.equal(backdropKind({ name: "Dialogue", backdrop: "other" }), "other");
});

test("screenshots must be a whole multiple of the GBA screen", () => {
  assert.equal(screenshotScale(240, 160), 1);
  assert.equal(screenshotScale(960, 640), 4);
  assert.equal(screenshotScale(1080, 720), 0);
  assert.equal(screenshotScale(480, 360), 0);
});

test("only PNG data for a known screen is stored, and nothing without storage", async () => {
  assert.equal(await readCapture(null, "p", "bag"), "");
  await assert.rejects(writeCapture({}, "p", "bag", "https://example.invalid/x.png"), /could not be stored/);
  await assert.rejects(writeCapture({}, "p", "nope", ""), /could not be stored/);
  await assert.rejects(writeCapture(null, "p", "bag", ""), /cannot be saved/);
});
