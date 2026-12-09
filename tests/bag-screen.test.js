import test from "node:test";
import assert from "node:assert/strict";
import { findBagScreen, encodeBackground, installBagScreen, renderBagScreen, cellPixels, paletteColours, lockedCells, validateScreenEdits, screenEditCount, findGameFonts, chooseFonts, MAX_TILES } from "../dist/bag-screen.js";
import { compressSpriteLZ, encodeSpritePalette } from "../dist/native-sprites.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const BASE = 0x08000000;
const palette = Array.from({ length: 32 }, (_, i) => "#" + [(i * 8) % 256, 255 - i * 7, (i * 40) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));

// The newer tile map form: differences between entries, then copy instructions.
function smolMap(entries) {
  const symbols = entries.map((v, i) => (v - (i ? entries[i - 1] : 0)) & 0xffff);
  const instructions = [];
  for (let at = 0; at < symbols.length; at += 100) instructions.push(0, Math.min(100, symbols.length - at));
  const out = new Uint8Array(8 + symbols.length * 2 + instructions.length), view = new DataView(out.buffer);
  view.setUint32(0, (8 | (0x800 << 4) | (symbols.length << 18)) >>> 0, true);
  view.setUint32(4, instructions.length, true);
  symbols.forEach((v, i) => view.setUint16(8 + i * 2, v, true));
  out.set(instructions, 8 + symbols.length * 2);
  return out;
}

// Synthetic ROM: bag sheet rows, one loader's pointers and the window table.
function rom({ smol = false } = {}) {
  const bytes = new Uint8Array(0x80000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0x4000);
  const pointer = (at, address) => view.setUint32(at, BASE + address, true);
  const row = (at, address, size) => {
    pointer(at, address);
    view.setUint16(at + 4, size, true);
    view.setUint16(at + 6, 100, true);
  };
  bytes.set(encodeSpritePalette(palette.slice(0, 16)), 0x1000);
  bytes.set(compressSpriteLZ(new Uint8Array(9 * 0x800).fill(0x11)), 0x1100);
  pointer(0x300, 0x1000);
  view.setUint16(0x304, 100, true);
  view.setUint16(0x306, 0, true);
  row(0x308, 0x1100, 9 * 0x800);

  const tiles = new Uint8Array(53 * 32);
  for (let t = 1; t < 53; t++) tiles.fill((t % 15) * 0x11 + 1, t * 32, t * 32 + 32);
  const map = new Uint16Array(1024);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) map[y * 32 + x] = x >= 14 && y >= 2 && y < 18 ? 17 : 2;
  bytes.set(compressSpriteLZ(tiles), 0x3000);
  bytes.set(smol ? smolMap([...map]) : compressSpriteLZ(new Uint8Array(map.buffer)), 0x4000);
  const colours = new Uint8Array(64);
  colours.set(encodeSpritePalette(palette.slice(0, 16)), 0);
  colours.set(encodeSpritePalette(palette.slice(16)), 32);
  bytes.set(colours, 0x5000);
  // The loader's pointer pool.
  pointer(0x600, 0x308);
  pointer(0x608, 0x5000);
  pointer(0x60c, 0x4000);
  pointer(0x610, 0x3000);
  pointer(0x614, 0x300);
  // Item list, description, pocket name, end.
  [[0, 14, 2, 15, 16, 1, 0x27], [0, 0, 13, 14, 6, 1, 0x27 + 240], [0, 4, 1, 8, 2, 1, 0x1a1], [255, 0, 0, 0, 0, 0, 0]].forEach((w, i) => {
    bytes.set(w.slice(0, 6), 0x700 + i * 8);
    view.setUint16(0x706 + i * 8, w[6], true);
  });
  return bytes;
}

test("the Bag screen is found beside the Bag picture loader, with either map form", () => {
  for (const smol of [false, true]) {
    const screen = findBagScreen(rom({ smol }));
    assert.ok(screen, "smol " + smol);
    assert.deepEqual([screen.tiles.address, screen.map.address, screen.palette.address, screen.palette.compressed], [0x3000, 0x4000, 0x5000, false]);
    assert.deepEqual(screen.windows.map((w) => [w.left, w.top, w.width, w.height]), [[14, 2, 15, 16], [0, 13, 14, 6], [4, 1, 8, 2]]);
    assert.equal(cellPixels(screen, 2 * 30 + 14)[0], cellPixels(screen, 3 * 30 + 20)[0]);
    assert.deepEqual(paletteColours(screen).length, 32);
  }
  assert.equal(findBagScreen(new Uint8Array(0x4000)), null);
});

test("drawing keeps the tiles the game places itself", () => {
  const screen = findBagScreen(rom());
  const art = Array.from({ length: 64 }, (_, i) => i % 16);
  const { tiles, map } = encodeBackground(screen, { cells: { 0: art, 1: art } });
  for (const reserved of [0, 17, 23, 43]) assert.deepEqual(tiles.slice(reserved * 32, reserved * 32 + 32), screen.tiles.data.slice(reserved * 32, reserved * 32 + 32));
  const first = map[0] | (map[1] << 8), second = map[2] | (map[3] << 8);
  assert.equal(first, second, "identical drawings share a tile");
  assert.deepEqual(map.slice(4), screen.map.data.slice(4));
  assert.equal(lockedCells(screen, 8).has(3 * 30 + 4), true);
});

test("repainting the list area also repaints the tile the game refills it with", () => {
  const screen = findBagScreen(rom()), art = new Array(64).fill(5), cells = {};
  for (let y = 2; y < 18; y++) for (let x = 14; x < 29; x++) cells[y * 30 + x] = art;
  const { tiles } = encodeBackground(screen, { cells });
  assert.deepEqual(tiles.slice(17 * 32, 18 * 32), new Uint8Array(32).fill(0x55));
});

test("a drawing with too many different tiles is refused", () => {
  const screen = findBagScreen(rom()), cells = {};
  for (let c = 0; c < MAX_TILES + 20; c++) cells[c] = Array.from({ length: 64 }, (_, i) => (i < 4 ? (c >> (i * 3)) & 7 : 9));
  assert.throws(() => encodeBackground(screen, { cells }), /different 8 × 8 tiles/);
});

test("saved changes are written into a ROM copy and read back", () => {
  for (const smol of [false, true]) {
    const source = rom({ smol }), screen = findBagScreen(source), art = Array.from({ length: 64 }, (_, i) => i % 16), colours = paletteColours(screen);
    colours[17] = "#0000ff";
    const edit = { cells: { 0: art }, palette: colours, windows: { 2: { left: 4, top: 6, width: 8, height: 2 } } };
    const output = new RomOutput(source);
    installBagScreen(output, source, edit);
    const after = findBagScreen(output.bytes.slice(0, Math.max(source.length, ...output.allocations.map((a) => a.address + a.length))));
    assert.deepEqual(cellPixels(after, 0), art);
    assert.equal(paletteColours(after)[17], "#0000ff");
    assert.deepEqual([after.windows[2].left, after.windows[2].top], [4, 6]);
    assert.notEqual(after.tiles.address, 0x3000);
    assert.deepEqual(source, rom({ smol }), "the source ROM is untouched");
    const small = new RomOutput(source);
    installBagScreen(small, source, { windows: { 0: { left: 14, top: 2, width: 9, height: 8 } } });
    assert.equal(findBagScreen(small.bytes).windows[0].width, 9, "a shrunk window is still found when reopened");
  }
});

test("windows cannot grow or leave the screen, and edits are counted and checked", () => {
  const source = rom();
  assert.throws(() => installBagScreen(new RomOutput(source), source, { windows: { 0: { left: 0, top: 0, width: 16, height: 16 } } }), /not bigger/);
  assert.throws(() => validateScreenEdits({ windows: { 0: { left: 20, top: 0, width: 15, height: 16 } } }), /outside/);
  assert.throws(() => validateScreenEdits({ cells: { 600: new Array(64).fill(0) } }), /picture/);
  const edit = { cells: { 3: new Array(64).fill(1) }, windows: { 1: { left: 1, top: 13, width: 14, height: 6 } } };
  assert.equal(screenEditCount(edit), 2);
  assert.equal(editCount({ bagScreen: edit }), 2);
  const project = { romEdits: { ["a".repeat(64)]: { bagScreen: edit } } };
  validateGameEdits(project);
});

test("the preview draws the background, the pocket dots and any moved text", () => {
  const source = rom(), screen = findBagScreen(source);
  const image = renderBagScreen(source, screen, { cells: { 0: new Array(64).fill(3) } }, { pockets: 8 });
  assert.equal(image.length, 240 * 160 * 4);
  const colour = paletteColours(screen)[3];
  assert.deepEqual([...image.slice(0, 3)], [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)));
  assert.deepEqual(findGameFonts(new Uint8Array(0x10000)), []);
  assert.equal(chooseFonts([]), null);
});

test("FireRed layout: pictures sit just before the bag sheets and are loaded from separate places", () => {
  const bytes = rom(), view = new DataView(bytes.buffer);
  const tiles = new Uint8Array(53 * 32);
  for (let t = 1; t < 53; t++) tiles.fill((t % 15) * 0x11 + 1, t * 32, t * 32 + 32);
  const map = new Uint16Array(1024);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) map[y * 32 + x] = x >= 14 && y >= 2 && y < 18 ? 17 : 2;
  const colours = new Uint8Array(96);
  colours.set(encodeSpritePalette(palette.slice(0, 16)), 0);
  colours.set(encodeSpritePalette(palette.slice(16)), 32);
  bytes.fill(255, 0x3000, 0x6000);
  // The sheet tables live after the pictures here.
  bytes.copyWithin(0x1800, 0x300, 0x310);
  view.setUint32(0x600, BASE + 0x1808, true);
  view.setUint32(0x614, BASE + 0x1800, true);
  bytes.fill(255, 0x300, 0x310);
  bytes.set(compressSpriteLZ(tiles), 0x800);
  bytes.set(compressSpriteLZ(new Uint8Array(map.buffer)), 0xa00);
  bytes.set(compressSpriteLZ(colours), 0xe00);
  [0x608, 0x60c, 0x610].forEach((at) => view.setUint32(at, 0xffffffff, true));
  view.setUint32(0x2000, BASE + 0x800, true);
  view.setUint32(0x2400, BASE + 0xa00, true);
  view.setUint32(0x2800, BASE + 0xe00, true);
  view.setUint32(0x2c00, BASE + 0xe00, true); // a second table also names the palette
  const screen = findBagScreen(bytes);
  assert.ok(screen);
  assert.deepEqual([screen.tiles.address, screen.map.address, screen.palette.address, screen.palette.ref], [0x800, 0xa00, 0xe00, 0x2800]);
  // Saving keeps the third palette, which this screen does not show.
  const output = new RomOutput(bytes);
  installBagScreen(output, bytes, { palette: palette.map((c) => c) });
  assert.ok(findBagScreen(output.bytes));
  // Two pointers to the tiles are not trusted.
  view.setUint32(0x3000, BASE + 0x800, true);
  assert.equal(findBagScreen(bytes), null);
});
