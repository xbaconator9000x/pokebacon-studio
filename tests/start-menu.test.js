import test from "node:test";
import assert from "node:assert/strict";
import { GAMES, findStartMenu, findWindowFrames, gameOf, limits, clampRect, installStartMenu, drawStartMenu, framePixels, frameColours, validateStartMenuEdits, startMenuEditCount } from "../dist/start-menu.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const BASE = 0x08000000, CODE = 0x1000, TABLE = 0x3000, TILES = 0x4000, PALETTES = 0x8000;
const movs = (r, n) => 0x2000 | (r << 8) | n;
const strSp = (r, at) => 0x9000 | (r << 8) | (at / 4);
const BL = [0xf000, 0xf800];

// The shape the old compiler gives "fill a window record": four values on the
// stack, then record, layer, x and y in registers. Height comes from the number
// of rows. The base tile is too big for one instruction, so it is a literal.
function menuCode({ left = 22, top = 1, width = 7, palette = 15, widthRegister = 0 } = {}) {
  return [
    0xb510 | 0, // push
    0x0600, 0x0e04, // keep the row count (a byte) in r4
    movs(widthRegister, width), strSp(widthRegister, 0),
    0x0060, 0x3002, strSp(0, 4), // height = rows * 2 + 2
    movs(0, palette), strSp(0, 8),
    "base", strSp(0, 12),
    0xa804, movs(1, 0), movs(2, left), movs(3, top),
    ...BL,
    0xbd10,
  ];
}
function place(bytes, at, code, base = 0x139) {
  const view = new DataView(bytes.buffer), pool = (at + code.length * 2 + 3) & ~3;
  code.forEach((op, i) => {
    const here = at + i * 2;
    if (op === "base") op = 0x4800 | ((pool - ((here + 4) & ~3)) / 4);
    view.setUint16(here, op, true);
  });
  view.setUint32(pool, base, true);
}

function rom({ game = "BPEE", copies = 1, code, frames = 20 } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0xa000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  for (let i = 0; i < copies; i++) place(bytes, CODE + i * 0x100, code || menuCode());
  for (let f = 0; f < frames; f++) {
    view.setUint32(TABLE + f * 8, BASE + TILES + f * 0x120, true);
    view.setUint32(TABLE + f * 8 + 4, BASE + PALETTES + f * 32, true);
    for (let c = 0; c < 16; c++) view.setUint16(PALETTES + f * 32 + c * 2, (c * 1057 + f) & 0x7fff, true);
    bytes.fill(0x21, TILES + f * 0x120, TILES + (f + 1) * 0x120);
  }
  return bytes;
}

test("reads the start menu position and frames from the code", () => {
  const menu = findStartMenu(rom());
  assert.equal(menu.game, "emerald");
  assert.deepEqual([menu.window.left, menu.window.top, menu.window.width], [22, 1, 7]);
  assert.ok(Object.values(menu.window.sites).every((at) => at !== null));
  assert.equal(menu.frames.length, 20);
  assert.equal(menu.frames[3].tiles, TILES + 3 * 0x120);
  const fire = findStartMenu(rom({ game: "BPRE" }));
  assert.equal(fire.game, "firered");
  assert.equal(fire.frames, null);
});

test("also reads the form that passes the values straight in", () => {
  const code = [movs(0, 15), strSp(0, 4), "base", strSp(0, 8), 0x0060, strSp(0, 0), movs(0, 0), movs(1, 22), movs(2, 1), movs(3, 7), ...BL, 0xbd10];
  const menu = findStartMenu(rom({ code }));
  assert.deepEqual([menu.window.left, menu.window.top, menu.window.width], [22, 1, 7]);
  assert.ok(Object.values(menu.window.sites).every((at) => at !== null));
});

test("refuses what it cannot identify", () => {
  assert.equal(gameOf(rom({ game: "AXVE" })), null);
  assert.equal(findStartMenu(rom({ game: "AXVE" })), null);
  assert.equal(findStartMenu(rom({ copies: 0 })), null);
  assert.equal(findStartMenu(rom({ copies: 2 })), null);
  assert.equal(findStartMenu(rom({ code: menuCode({ palette: 14 }) })), null);
  assert.equal(findStartMenu(rom({ code: menuCode({ width: 10 }) })), null);
  const elsewhere = rom({ copies: 0 });
  place(elsewhere, CODE, menuCode(), 0x155); // another window's tiles
  assert.equal(findStartMenu(elsewhere), null);
  // A fixed height is some other window.
  const code = menuCode();
  code.splice(5, 3, movs(0, 4), strSp(0, 4));
  assert.equal(findStartMenu(rom({ code })), null);
  assert.equal(findWindowFrames(rom({ frames: 10 })), null);
  assert.equal(findWindowFrames(rom({ frames: 21 })), null);
  assert.throws(() => installStartMenu(new RomOutput(rom({ copies: 0 })), rom({ copies: 0 }), { window: { left: 2, top: 1, width: 7 } }), /could not be identified/);
});

test("writes a new position into only the matching instructions", () => {
  const source = rom(), output = new RomOutput(source);
  const edit = { window: { left: 2, top: 1, width: 6 } };
  assert.deepEqual(installStartMenu(output, source, edit), ["Start menu position"]);
  const changed = [...source.keys()].filter((i) => source[i] !== output.bytes[i]);
  const { sites } = findStartMenu(source).window;
  assert.deepEqual(changed.sort(), [sites.left, sites.width].sort());
  const again = findStartMenu(output.bytes.slice(0, source.length));
  assert.deepEqual([again.window.left, again.window.top, again.window.width], [2, 1, 6]);
});

test("keeps the full menu on screen and never widens it", () => {
  const emerald = findStartMenu(rom()), fire = findStartMenu(rom({ game: "BPGE" }));
  assert.deepEqual(limits(emerald), { left: [1, 22], top: [1, 1], width: [5, 7] });
  assert.deepEqual(limits(fire).top, [1, 6]);
  assert.deepEqual(clampRect(emerald, { left: 99, top: 5, width: 9 }), { left: 22, top: 1, width: 7 });
  assert.deepEqual(clampRect(emerald, { left: 99, top: 1, width: 5 }), { left: 24, top: 1, width: 5 });
  for (const window of [{ left: 2, top: 3, width: 7 }, { left: 2, top: 1, width: 8 }, { left: 23, top: 1, width: 7 }])
    assert.throws(() => installStartMenu(new RomOutput(rom()), rom(), { window }));
});

test("refuses to change a value held in a register the code keeps", () => {
  const source = rom({ code: menuCode({ widthRegister: 5 }) });
  assert.equal(findStartMenu(source).window.sites.width, null);
  assert.throws(() => installStartMenu(new RomOutput(source), source, { window: { left: 22, top: 1, width: 6 } }), /cannot be changed safely/);
  // Moving it is still fine.
  installStartMenu(new RomOutput(source), source, { window: { left: 10, top: 1, width: 7 } });
});

test("writes frame colours in place and draws the menu", () => {
  const source = rom(), output = new RomOutput(source), menu = findStartMenu(source);
  const colours = frameColours(source, menu.frames[2]);
  colours[1] = "#ff0000";
  assert.deepEqual(installStartMenu(output, source, { frames: { 2: colours } }), ["Window frame 3 colours"]);
  assert.deepEqual(frameColours(output.bytes, menu.frames[2]), colours);
  const picture = drawStartMenu(new Uint8ClampedArray(240 * 160 * 4), "emerald", {
    rect: { left: 22, top: 1, width: 7 },
    items: GAMES.emerald.labels,
    frame: { pixels: framePixels(output.bytes, menu.frames[2]), colours },
    glyphs: () => ({ width: 6, pixels: [[0, 0, 1]] }),
  });
  const at = (x, y) => [...picture.subarray((y * 240 + x) * 4, (y * 240 + x) * 4 + 4)];
  assert.deepEqual(at(168, 0), [255, 0, 0, 255]); // frame, one tile outside the window
  assert.deepEqual(at(200, 40), [255, 255, 255, 255]);
  assert.deepEqual(at(184, 17), [99, 99, 99, 255]); // first row of text
  assert.deepEqual(at(167, 0), [0, 0, 0, 0]);
  const clear = drawStartMenu(new Uint8ClampedArray(240 * 160 * 4), "firered", {
    rect: { left: 22, top: 1, width: 7 },
    items: [],
    frame: { pixels: new Uint8Array(576), colours: [], pad: 4 },
    glyphs: () => ({ pixels: [] }),
  });
  assert.equal(clear[(4 * 240 + 172) * 4 + 3], 255);
  assert.equal(clear[(3 * 240 + 171) * 4 + 3], 0);
});

test("saved edits are checked and counted", () => {
  const edit = { window: { left: 2, top: 1, width: 7 }, frames: { 0: Array(16).fill("#000000") } };
  validateStartMenuEdits(edit);
  assert.equal(startMenuEditCount(edit), 2);
  assert.equal(editCount({ startMenu: edit }), 2);
  assert.throws(() => validateStartMenuEdits({ window: { left: 0, top: 1, width: 7 } }));
  assert.throws(() => validateStartMenuEdits({ frames: { 20: Array(16).fill("#000000") } }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { startMenu: [] } } }));
});

// Thumb output from arm-none-eabi-gcc for a small stand-in function written for
// this test (not game code): a menu window made with x 22, y 1, width 7.
const compiled = (hex, game) => {
  const bytes = rom({ game, copies: 0 });
  bytes.set(Buffer.from(hex, "hex"), CODE);
  return findStartMenu(bytes);
};

test("follows constants through real compiler output", () => {
  const plain = compiled("1fb5104c2378ff2b16d13e23ff3302932f3bff3b0193ff2340061b06c018000e00900723012216210020fff7feff0006000e2070fff7feff207804b010bc02bc0847c04600000000", "BPRE");
  assert.deepEqual([plain.window.left, plain.window.top, plain.window.width], [22, 1, 7]);
  assert.ok(Object.values(plain.window.sites).every((at) => at !== null));
  // Optimised code works some numbers out from others, so none may be changed.
  const shared = compiled("10b5134c0300207886b0ff2803d006b010bc02bc08473a22013358060723ff3203922b3aff3a000e0021029201900732009304a8063bfff7feff04a8fff7feff0006000e2070fff7feff2078dfe7c04600000000");
  assert.deepEqual([shared.window.left, shared.window.top, shared.window.width], [22, 1, 7]);
  assert.deepEqual(shared.window.sites, { left: null, top: null, width: null });
});

// The inlined form modern compilers give AddStartMenuWindow (as described in
// docs/ROM_CHECK_REAL_BUILDS.md): layer, left, top and width are ONE literal word.
// Synthetic code only; not compared with a real build.
function poolRom({ game = "BPEE", word = 0x07011600, second = false, palette = 15, withBase = true } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255);
  bytes.fill(0, 0, 0xa000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  const view = new DataView(bytes.buffer), pool = CODE + 0x40;
  const code = [
    0xb530, 0xb085,
    0x4800 | ((pool - ((CODE + 4 + 4) & ~3)) / 4), // ldr r0, =word (at CODE + 4)
    strSp(0, 0),
    0x0060, 0x3002, strSp(0, 4),
    movs(1, palette), strSp(1, 8),
    ...(withBase ? [movs(2, 58), 0x32ff, strSp(2, 12)] : []),
    0xbd30,
  ];
  code.forEach((op, i) => view.setUint16(CODE + i * 2, op, true));
  view.setUint32(pool, word, true);
  if (second) view.setUint16(CODE + 0x20, 0x4800 | ((pool - ((CODE + 0x20 + 4) & ~3)) / 4), true);
  view.setUint32(TABLE, 0, true);
  return bytes;
}

test("reads the inlined literal word form of the start menu window", () => {
  const source = poolRom(), menu = findStartMenu(source);
  assert.deepEqual([menu.window.left, menu.window.top, menu.window.width], [22, 1, 7]);
  assert.deepEqual(menu.window.sites, { left: CODE + 0x41, top: CODE + 0x42, width: CODE + 0x43 });
  const output = new RomOutput(source);
  installStartMenu(output, source, { window: { left: 2, top: 1, width: 6 } });
  const changed = [...source.keys()].filter((i) => source[i] !== output.bytes[i]);
  assert.deepEqual(changed, [CODE + 0x41, CODE + 0x43]);
  const again = findStartMenu(output.bytes.slice(0, source.length));
  assert.deepEqual([again.window.left, again.window.top, again.window.width], [2, 1, 6]);
});

test("refuses the literal word form when it is shared or lacks the rest of the call", () => {
  assert.equal(findStartMenu(poolRom({ second: true })), null); // read twice: not safe to rewrite
  assert.equal(findStartMenu(poolRom({ palette: 14 })), null);
  assert.equal(findStartMenu(poolRom({ withBase: false })), null);
  assert.equal(findStartMenu(poolRom({ word: 0x0a011600 })), null); // too wide
  assert.equal(findStartMenu(poolRom({ word: 0x07011601 })), null); // not layer 0
  assert.equal(findStartMenu(poolRom({ game: "AXVE" })), null);
});

// The exact Thumb arm-none-eabi-gcc (modern) made for pokeemerald's inlined
// AddStartMenuWindow: an unrelated `mov r0, sp` sits between `movs r3, #58` and
// `adds r3, #255`. Earlier tests used a tidier stand-in and missed this.
function realBuildRom(copies = 1) {
  const bytes = new Uint8Array(0x40000).fill(255);
  bytes.fill(0, 0, 0xa000);
  bytes.set([..."BPEE"].map((c) => c.charCodeAt(0)), 0xac);
  const code = [0x3301, 0x0058, 0x466b, 0x4a09, 0x7118, 0x9200, 0x230f, 0x466a, 0x7153, 0x233a, 0x4668, 0x33ff, 0x80d3, 0xf0b3, 0xfa83, 0x4770];
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < copies; i++) {
    const at = CODE + i * 0x100;
    code.forEach((op, n) => view.setUint16(at + n * 2, op, true));
    view.setUint32(at + 0x2c, 0x07011600, true);
  }
  return bytes;
}

test("reads the inlined window call exactly as the real compiler wrote it", () => {
  const bytes = realBuildRom();
  const menu = findStartMenu(bytes);
  assert.deepEqual([menu.window.left, menu.window.top, menu.window.width], [22, 1, 7]);
  const output = new RomOutput(bytes);
  installStartMenu(output, bytes, { window: { left: 20, top: 1, width: 7 } });
  assert.equal(findStartMenu(output.bytes).window.left, 20);
});

test("two copies of the real shape are not trusted", () => {
  assert.equal(findStartMenu(realBuildRom(2)), null);
});
