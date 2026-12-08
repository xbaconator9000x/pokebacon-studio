import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { drawPin, pinGlyph } from "../dist/map-pins.js";

const recorder = () => {
  const calls = [];
  return { calls, ctx: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => calls.push([k, ...a])), set: (o, k, v) => ((o[k] = v), true) }) };
};

test("signs, exits, triggers and people get glyphs; notes keep their number", () => {
  assert.equal(pinGlyph({ rom: { type: "sign" } }), "sign");
  assert.equal(pinGlyph({ rom: { type: "warp" } }), "warp");
  assert.equal(pinGlyph({ rom: { type: "trigger" } }), "trigger");
  assert.equal(pinGlyph({ rom: { type: "npc" } }, true), "person");
  assert.equal(pinGlyph({}), null);
  const { ctx, calls } = recorder();
  drawPin(ctx, 8, 8, { label: "12" });
  assert.ok(calls.some((c) => c[0] === "fillText" && c[1] === "12"));
  assert.equal(calls[0][0], "save");
  assert.equal(calls.at(-1)[0], "restore");
});

test("every icon used by the app is defined", () => {
  const html = fs.readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
  const defined = new Set([...html.matchAll(/<symbol id="i-([a-z]+)"/g)].map((m) => m[1]));
  const home = fs.readFileSync(new URL("../dist/home.js", import.meta.url), "utf8");
  const used = [...home.matchAll(/'([a-z]+)','#[0-9a-f]{6}'\]/g)].map((m) => m[1]);
  const app = fs.readFileSync(new URL("../dist/app.js", import.meta.url), "utf8");
  used.push(...[...app.matchAll(/icon\('([a-z]+)'\)/g)].map((m) => m[1]), ...[...html.matchAll(/href="#i-([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(used.length > 20);
  assert.deepEqual([...new Set(used.filter((name) => !defined.has(name)))], []);
});
