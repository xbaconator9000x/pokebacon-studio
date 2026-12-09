import test from "node:test";
import assert from "node:assert/strict";
import {
  findBattlePanel, tilePixels, panelCell, seeThroughTiles, drawPanel, arrowPixels,
  validateBattlePanelEdits, battlePanelEditCount, installBattlePanel,
} from "../dist/battle-panel.js";
import { compressSpriteLZ, encodeSpritePalette } from "../dist/native-sprites.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";
import { drawBattleMenu, findBattleMenu, messageInks } from "../dist/battle-menu.js";

const BASE = 0x08000000;
const CODE = 0x300, OTHER = 0x500, TILES = 0x1000, MAP = 0x2000, PAL = 0x3000;
const palette = Array.from({ length: 32 }, (_, i) => "#" + [i * 8, 255 - i * 8, (i * 40) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));

// Synthetic: tile 0 is see-through, tiles 1 and 2 the arrow, tile 3 + n is filled with colour 3 + n.
function rom({ game = "BPEE", top = 0, bank = 1, mapSize = 0x1000, refs = true, second = false } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0x4000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  const tiles = new Uint8Array(8 * 32);
  for (let t = 1; t < 8; t++) tiles.fill(t * 17, t * 32, t * 32 + 32);
  const map = new Uint8Array(mapSize), cells = new DataView(map.buffer);
  for (const screen of [0, 20, 40])
    for (let row = 0; row < 20 && mapSize === 0x1000; row++)
      for (let column = 0; column < 30; column++) {
        const at = ((screen + row) * 32 + column) * 2;
        if (row >= 14) cells.setUint16(at, 3 + (column % 5) | (bank << 12), true);
        else if (row === 0) cells.setUint16(at, top, true);
      }
  const raw = new Uint8Array(64);
  raw.set(encodeSpritePalette(palette.slice(0, 16)));
  raw.set(encodeSpritePalette(palette.slice(16)), 32);
  bytes.set(compressSpriteLZ(tiles), TILES);
  bytes.set(compressSpriteLZ(map), MAP);
  bytes.set(compressSpriteLZ(raw), PAL);
  if (refs) {
    // Code literal pool: tiles, VRAM, map, VRAM, colours. Another screen reuses the tiles.
    [BASE + TILES, 0x06000000, BASE + MAP, 0x0600e000, BASE + PAL].forEach((v, i) => view.setUint32(CODE + i * 4, v, true));
    view.setUint32(OTHER, BASE + TILES, true);
  }
  if (second) {
    bytes.set(compressSpriteLZ(map), 0x2800);
    [BASE + TILES, BASE + 0x2800, BASE + PAL].forEach((v, i) => view.setUint32(0x700 + i * 4, v, true));
  }
  return bytes;
}

test("finds the panel, its colours and every place that loads it", () => {
  for (const game of ["BPEE", "BPRE", "BPGE"]) {
    const found = findBattlePanel(rom({ game }));
    assert.deepEqual(found.tileSites, [CODE, OTHER]);
    assert.deepEqual(found.paletteSites, [CODE + 16]);
    assert.equal(found.tiles.length, 8 * 32);
    assert.equal(found.palette.length, 32);
    assert.deepEqual(panelCell(found, "action", 9, 1), { tile: 4, bank: 1, pixel: 9 });
    assert.deepEqual([...seeThroughTiles(found)], [0]);
    assert.deepEqual(arrowPixels(found).slice(63, 65), [1, 2]);
  }
});

test("refuses what it cannot identify", () => {
  for (const options of [{ game: "AXVE" }, { top: 3 }, { bank: 5 }, { mapSize: 0x800 }, { refs: false }, { second: true }])
    assert.equal(findBattlePanel(rom(options)), null, JSON.stringify(options));
  const none = rom({ refs: false });
  assert.throws(() => installBattlePanel(new RomOutput(none), none, { palette }), /could not be identified/);
});

test("draws the panel and arrow, with saved drawing, into the preview", () => {
  const found = findBattlePanel(rom()), edit = { tiles: { 3: new Array(64).fill(9), 1: new Array(64).fill(6) } };
  const out = drawPanel(new Uint8ClampedArray(240 * 48 * 4), found, edit, "moves");
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  assert.deepEqual([...out.slice(0, 3)], rgb(found.palette[16 + 9]));
  assert.deepEqual([...out.slice(8 * 4, 8 * 4 + 3)], rgb(found.palette[16 + 4]));
  // The preview uses the same art, over the stand-in scene.
  const table = [[0, 2, 15, 27, 4], [0, 1, 35, 14, 4], [0, 17, 35, 12, 4], [0, 2, 55, 8, 2], [0, 11, 55, 8, 2], [0, 2, 57, 8, 2], [0, 11, 57, 8, 2], [0, 21, 55, 4, 2], [0, 0, 0, 0, 0], [0, 25, 55, 4, 2], [0, 21, 57, 8, 2]];
  const bytes = rom();
  table.forEach((row, i) => bytes.set([...row, 5, i >= 3 && i <= 6 ? (i - 3) * 16 : 0, 0], 0x3800 + i * 8));
  const screen = findBattleMenu(bytes);
  const frame = drawBattleMenu(new Uint8ClampedArray(240 * 160 * 4), { screen, view: "action", glyphs: () => ({ pixels: [] }), art: { panel: found, edit } });
  const at = (x, y) => [...frame.slice((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)];
  assert.deepEqual(at(0, 112), rgb(found.palette[16 + 9]));
  assert.deepEqual(at(128, 120), rgb(found.palette[6]), "arrow top is tile 1");
  assert.deepEqual(at(128, 128), rgb(found.palette[2]), "arrow bottom is tile 2");
});

test("writes to free space, repoints every reference and reads back", () => {
  const source = rom(), pixels = Array.from({ length: 64 }, (_, i) => i % 16), colours = [...palette];
  colours[20] = "#ff0000";
  const output = new RomOutput(source);
  assert.deepEqual(installBattlePanel(output, source, { tiles: { 1: pixels }, palette: colours }), ["Battle panel pictures", "Battle panel colours"]);
  const out = output.bytes, view = new DataView(out.buffer, out.byteOffset);
  assert.equal(view.getUint32(OTHER, true), view.getUint32(CODE, true));
  assert.notEqual(view.getUint32(CODE, true), BASE + TILES);
  assert.equal(view.getUint32(CODE + 8, true), BASE + MAP);
  assert.deepEqual(out.subarray(TILES, 0x3800), source.subarray(TILES, 0x3800));
  const again = findBattlePanel(out);
  assert.deepEqual(tilePixels(again, null, 1), pixels);
  assert.deepEqual(tilePixels(again, null, 3), new Array(64).fill(3));
  assert.equal(again.palette[20], "#ff0000");
  assert.throws(() => installBattlePanel(new RomOutput(source), source, { tiles: { 900: pixels } }), /does not have that tile/);
});

test("saved edits are checked and counted", () => {
  const edit = { tiles: { 4: new Array(64).fill(1) }, palette };
  validateBattlePanelEdits(edit);
  assert.equal(battlePanelEditCount(edit), 2);
  assert.equal(editCount({ battlePanel: edit }), 2);
  assert.throws(() => validateBattlePanelEdits({ tiles: { "-1": new Array(64).fill(1) } }));
  assert.throws(() => validateBattlePanelEdits({ tiles: { 1: [1] } }));
  assert.throws(() => validateBattlePanelEdits({ palette: palette.slice(0, 16) }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { battlePanel: [] } } }));
});

test("the message lettering follows the ROM's panel colours", () => {
  const found = findBattlePanel(rom());
  const table = [[0, 2, 15, 27, 4], [0, 1, 35, 14, 4], [0, 17, 35, 12, 4], [0, 2, 55, 8, 2], [0, 11, 55, 8, 2], [0, 2, 57, 8, 2], [0, 11, 57, 8, 2], [0, 21, 55, 4, 2], [0, 0, 0, 0, 0], [0, 25, 55, 4, 2], [0, 21, 57, 8, 2]];
  const screenWith = (paletteNumber) => {
    const bytes = rom();
    table.forEach((row, i) => bytes.set([...row, i < 2 ? paletteNumber : 5, i >= 3 && i <= 6 ? (i - 3) * 16 : 0, 0], 0x3800 + i * 8));
    return findBattleMenu(bytes);
  };
  const recoloured = [...found.palette];
  recoloured[1] = "#102030";
  const art = { panel: found, edit: { palette: recoloured } };
  assert.deepEqual(messageInks(screenWith(0), art), ["#102030", found.palette[6]]);
  const glyphs = () => ({ pixels: [[0, 0, 1], [1, 0, 2]] });
  const frame = drawBattleMenu(new Uint8ClampedArray(240 * 160 * 4), { screen: screenWith(0), view: "message", glyphs, art });
  const at = (x, y) => [...frame.slice((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)];
  assert.deepEqual(at(16, 121), [0x10, 0x20, 0x30]);
  assert.deepEqual(at(17, 121), [1, 3, 5].map((i) => parseInt(found.palette[6].slice(i, i + 2), 16)));
  // Stand-ins when there is no panel, another colour set, or unreadable letters.
  assert.equal(messageInks(screenWith(0), null), null);
  assert.equal(messageInks(screenWith(3), art), null);
  recoloured[1] = recoloured[15];
  assert.equal(messageInks(screenWith(0), art), null);
});
