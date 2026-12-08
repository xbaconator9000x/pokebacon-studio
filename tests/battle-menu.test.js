import test from "node:test";
import assert from "node:assert/strict";
import { findBattleMenu, battleRect, clampPosition, installBattleMenu, drawBattleMenu, validateBattleMenuEdits, battleMenuEditCount } from "../dist/battle-menu.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const TABLE = 0x2000;
// layer, left, top, width, height, palette, first tile (2). Synthetic.
const ROWS = [
  [0, 2, 15, 27, 4, 0, 0x90, 0], [0, 1, 35, 14, 4, 0, 0xc0, 1], [0, 17, 35, 12, 4, 5, 0x90, 1],
  [0, 2, 55, 8, 2, 5, 0, 3], [0, 11, 55, 8, 2, 5, 0x10, 3], [0, 2, 57, 8, 2, 5, 0x20, 3], [0, 11, 57, 8, 2, 5, 0x30, 3],
  [0, 21, 55, 4, 2, 5, 0x90, 2], [0, 0, 0, 0, 0, 5, 0x98, 2], [0, 25, 55, 4, 2, 5, 0x98, 2], [0, 21, 57, 8, 2, 5, 0xa0, 2],
];
function rom({ game = "BPEE", table = ROWS, copies = 1, second } = {}) {
  const bytes = new Uint8Array(0x20000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  for (let i = 0; i < copies; i++) bytes.set((i && second ? second : table).flat(), TABLE + i * 0x100);
  return bytes;
}
const changedRows = (row, field, value) => ROWS.map((r, i) => (i === row ? r.map((v, f) => (f === field ? value : v)) : r));

test("reads the battle windows in screen tiles", () => {
  for (const game of ["BPEE", "BPRE", "BPGE"]) {
    const screen = findBattleMenu(rom({ game }));
    assert.deepEqual(battleRect(screen, undefined, "message"), { left: 2, top: 15, width: 27, height: 4 });
    assert.deepEqual(battleRect(screen, undefined, "actions"), { left: 17, top: 15, width: 12, height: 4 });
    assert.deepEqual(battleRect(screen, undefined, "moves"), { left: 2, top: 15, width: 17, height: 4 });
    assert.deepEqual(battleRect(screen, undefined, "type"), { left: 21, top: 17, width: 8, height: 2 });
  }
});

test("refuses what it cannot identify", () => {
  assert.equal(findBattleMenu(rom({ game: "AXVE" })), null);
  assert.equal(findBattleMenu(rom({ copies: 0 })), null);
  assert.equal(findBattleMenu(rom({ copies: 3 })), null);
  assert.equal(findBattleMenu(rom({ game: "BPRE", copies: 2 })), null);
  assert.equal(findBattleMenu(rom({ copies: 2, second: changedRows(2, 1, 16) })), null);
  for (const [i, field, value] of [[0, 2, 17], [0, 0, 1], [1, 3, 20], [2, 2, 15], [4, 3, 9], [4, 6, 0x11], [5, 1, 3], [7, 2, 35], [9, 3, 12], [10, 4, 4]])
    assert.equal(findBattleMenu(rom({ table: changedRows(i, field, value) })), null, `row ${i} field ${field}`);
  const none = rom({ copies: 0 });
  assert.throws(() => installBattleMenu(new RomOutput(none), none, { actions: { left: 1, top: 5 } }), /could not be identified/);
});

test("writes only positions, in the table's own tall layer, which read back", () => {
  const source = rom({ game: "BPRE" }), output = new RomOutput(source);
  installBattleMenu(output, source, { actions: { left: 16, top: 14 }, moves: { left: 1, top: 15 } });
  const changed = [...source.keys()].filter((i) => source[i] !== output.bytes[i]);
  assert.deepEqual(changed, [TABLE + 17, TABLE + 18, TABLE + 25, TABLE + 33, TABLE + 41, TABLE + 49]);
  assert.equal(output.bytes[TABLE + 18], 34);
  const again = findBattleMenu(output.bytes.slice(0, source.length));
  assert.deepEqual(battleRect(again, undefined, "actions"), { left: 16, top: 14, width: 12, height: 4 });
  assert.deepEqual(battleRect(again, undefined, "moves"), { left: 1, top: 15, width: 17, height: 4 });
});

test("Emerald's Arena copy is changed along with the main table", () => {
  const source = rom({ copies: 2 }), output = new RomOutput(source);
  installBattleMenu(output, source, { prompt: { left: 2, top: 15 } });
  assert.equal(output.bytes[TABLE + 9], 2);
  assert.equal(output.bytes[TABLE + 0x100 + 9], 2);
});

test("keeps windows on screen", () => {
  const screen = findBattleMenu(rom());
  assert.deepEqual(clampPosition(screen, "actions", { left: 99, top: 99 }), { left: 18, top: 16 });
  assert.deepEqual(clampPosition(screen, "moves", { left: -2, top: 3 }), { left: 0, top: 3 });
  const source = rom();
  assert.throws(() => installBattleMenu(new RomOutput(source), source, { actions: { left: 19, top: 15 } }), /does not fit/);
});

test("saved edits are checked and counted", () => {
  const edit = { pp: { left: 20, top: 15 } };
  validateBattleMenuEdits(edit);
  assert.equal(battleMenuEditCount(edit), 1);
  assert.equal(editCount({ battleMenu: edit }), 1);
  assert.throws(() => validateBattleMenuEdits({ pp: { left: 30, top: 1 } }));
  assert.throws(() => validateBattleMenuEdits({ healthBox: { left: 1, top: 1 } }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { battleMenu: [] } } }));
});

test("the preview moves the text", () => {
  const screen = findBattleMenu(rom());
  const glyphs = () => ({ width: 6, pixels: [[0, 0, 1]] });
  const picture = (view, edit) => drawBattleMenu(new Uint8ClampedArray(240 * 160 * 4), { screen, edit, view, glyphs });
  const at = (p, x, y) => [...p.subarray((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)];
  const ink = [72, 72, 72];
  assert.deepEqual(at(picture("action"), 136, 121), ink);
  assert.deepEqual(at(picture("action", { actions: { left: 16, top: 14 } }), 128, 113), ink);
  assert.deepEqual(at(picture("moves"), 16, 121), ink);
  assert.deepEqual(at(picture("moves", { moves: { left: 4, top: 15 } }), 32, 121), ink);
  assert.deepEqual(at(picture("message"), 16, 121), [255, 255, 255]);
});

test("the preview draws the ROM's own health boxes when given them", () => {
  const screen = findBattleMenu(rom());
  const glyphs = () => ({ width: 6, pixels: [] });
  const pixels = new Array(128 * 32).fill(0);
  pixels[5 * 128 + 3] = 1;
  const box = { width: 128, pixels, palette: ["#000000", "#ff0000"] };
  const out = drawBattleMenu(new Uint8ClampedArray(240 * 160 * 4), { screen, glyphs, boxes: { foe: box, player: box } });
  for (const [x, y] of [[14, 17], [136, 75]]) assert.deepEqual([...out.subarray((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)], [255, 0, 0]);
});
