import test from "node:test";
import assert from "node:assert/strict";
import { CHECKS, romHeader, runCheck, reportText } from "../dist/rom-screen-check.js";

function rom(code = "BPEE") {
  const bytes = new Uint8Array(0x40000);
  bytes.set([..."SYNTHETIC"].map((c) => c.charCodeAt(0)), 0xa0);
  bytes.set([...code].map((c) => c.charCodeAt(0)), 0xac);
  return bytes;
}
const run = (bytes) => CHECKS.map((check) => runCheck(bytes, check));

// A Trainer Card window table: message, card text, trainer picture, end.
function cardTable(bytes, at) {
  bytes.set([0, 2, 15, 27, 4, 15, 0x94, 1, 1, 1, 1, 28, 18, 15, 1, 0, 3, 19, 5, 9, 10, 8, 0x50, 1, 255, 0, 0, 0, 0, 0, 0, 0], at);
}

test("reads the header and the game", () => {
  assert.deepEqual(romHeader(rom()), { title: "SYNTHETIC", code: "BPEE", revision: 0, size: 0x40000, game: "emerald" });
  assert.equal(romHeader(rom("AXVE")).game, null);
});

test("an empty ROM is reported screen by screen without errors", () => {
  const rows = run(rom());
  assert.equal(rows.length, CHECKS.length);
  assert.ok(rows.every((row) => row.found === false && row.detail), JSON.stringify(rows));
  assert.ok(rows.every((row) => !row.detail.includes("error")), JSON.stringify(rows));
  assert.equal(run(rom("BPRE")).find((r) => r.id === "frames").found, null);
});

test("says when a table is found, and when more than one matches", () => {
  const one = rom();
  cardTable(one, 0x2000);
  const card = (bytes) => run(bytes).find((row) => row.id === "trainer-card");
  assert.deepEqual([card(one).found, card(one).detail], [true, "table at 0x2000"]);
  const two = rom();
  cardTable(two, 0x2000);
  cardTable(two, 0x3000);
  assert.equal(card(two).found, false);
  assert.match(card(two).detail, /^2 places match/);
});

test("a reader that throws is reported, not passed on", () => {
  const row = runCheck(rom(), ["x", "Broken", () => { throw Error("odd data"); }]);
  assert.deepEqual([row.found, row.detail], [false, "stopped with an error: odd data"]);
});

test("the report lists every result", () => {
  const bytes = rom("BPRE"), text = reportText(romHeader(bytes), run(bytes));
  assert.match(text, /SYNTHETIC · BPRE · revision 0 · 0\.3 MB/);
  assert.match(text, /n\/a: Window frames/);
  assert.match(text, /NOT FOUND: Start menu window \(nothing in the ROM matches\)/);
  assert.match(reportText(romHeader(rom("AXVE")), []), /nothing was checked/);
});
