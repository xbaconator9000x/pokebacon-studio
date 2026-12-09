import test from "node:test";
import assert from "node:assert/strict";
import { findBagArt, readBagSheet, installBagArt, validateBagEdits, bagEditCount, templateFrames, findPocketNames, arrangeByPocket, BAG_TEMPLATES, BAG_SCHEMES, applyScheme } from "../dist/bag-art.js";
import { compressSpriteLZ, encodeSpritePalette } from "../dist/native-sprites.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const BASE = 0x08000000;
const palette = Array.from({ length: 16 }, (_, i) => "#" + [i * 16, 255 - i * 16, (i * 40) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));

// A synthetic ROM: a palette row, then male and female sheet rows, all with tag 100.
function rom({ compressedPalette = false } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0x4000);
  const raw = (frames) => Uint8Array.from({ length: frames * 0x800 }, (_, i) => ((i / 0x800) | 0) * 17);
  const colours = encodeSpritePalette(palette);
  bytes.set(compressedPalette ? compressSpriteLZ(colours) : colours, 0x1000);
  bytes.set(compressSpriteLZ(raw(6)), 0x1100);
  bytes.set(compressSpriteLZ(raw(9)), 0x2100);
  const row = (at, address, size) => {
    view.setUint32(at, BASE + address, true);
    view.setUint16(at + 4, size, true);
    view.setUint16(at + 6, size ? 100 : 0, true);
  };
  view.setUint32(0x300, BASE + 0x1000, true);
  view.setUint16(0x304, 100, true);
  view.setUint16(0x306, 0, true);
  row(0x308, 0x1100, 6 * 0x800);
  row(0x310, 0x2100, 9 * 0x800);
  return bytes;
}

test("bag sheets are found by their tag rows, with raw or compressed palettes", () => {
  for (const compressedPalette of [false, true]) {
    const sheets = findBagArt(rom({ compressedPalette }));
    assert.deepEqual(sheets.map((s) => [s.row, s.frames, s.paletteRow, s.paletteCompressed]), [[0x308, 6, 0x300, compressedPalette], [0x310, 9, 0x300, compressedPalette]]);
    const { frames, palette: colours } = readBagSheet(rom({ compressedPalette }), sheets[1]);
    assert.equal(frames.length, 9);
    assert.equal(frames[2][0], 2);
    assert.equal(colours.length, 16);
  }
  assert.deepEqual(findBagArt(new Uint8Array(0x4000)), []);
});

test("edited pictures are written to free space and only the rows change", () => {
  const source = rom(), art = new Array(4096).fill(0).map((_, i) => i % 16), colours = [...palette];
  colours[3] = "#ff0000";
  const edits = { [0x310]: { frames: { 4: art }, palette: colours }, [0x308]: { palette: colours } };
  const output = new RomOutput(source);
  installBagArt(output, source, edits);
  const out = output.bytes.subarray(0, source.length), sheets = findBagArt(out), read = readBagSheet(out, sheets[1]);
  assert.deepEqual(Array.from(read.frames[4]), art);
  assert.equal(read.frames[3][0], 3, "other pictures are kept");
  assert.equal(read.palette[3], "#ff0000");
  assert.equal(sheets[0].address, 0x1100, "the other bag keeps its pictures");
  // The old graphics are left alone.
  assert.deepEqual(out.subarray(0x1000, 0x3000), source.subarray(0x1000, 0x3000));
});

test("bad or foreign bag edits are refused", () => {
  const source = rom(), art = new Array(4096).fill(1);
  assert.throws(() => installBagArt(new RomOutput(source), source, { 999: { frames: { 0: art } } }), /another ROM/);
  assert.throws(() => installBagArt(new RomOutput(source), source, { [0x308]: { frames: { 7: art } } }), /does not have/);
  assert.throws(() => validateBagEdits({ 1: { frames: { 0: [1, 2] } } }), /invalid/);
  assert.throws(() => validateBagEdits({ 1: { palette: ["#000000"] } }), /invalid/);
  const other = [...palette];
  other[1] = "#00ff00";
  assert.throws(() => installBagArt(new RomOutput(source), source, { [0x308]: { palette }, [0x310]: { palette: other } }), /share one palette/);
});

test("bag edits count as project game edits and validate with them", () => {
  const edits = { species: {}, sprites: [], bag: { [0x310]: { frames: { 1: new Array(4096).fill(0) }, palette } } };
  assert.equal(bagEditCount(edits.bag), 2);
  assert.equal(editCount(edits), 2);
  assert.doesNotThrow(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: edits } }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { bag: { x: {} } } } }), /invalid/);
});

test("templates draw a closed bag and a different picture for every pocket", () => {
  for (const [kind] of BAG_TEMPLATES) {
    const frames = templateFrames(kind, palette, 9);
    assert.equal(frames.length, 9);
    assert.equal(new Set(frames.map((f) => f.join())).size, 9, kind);
    assert.ok(frames.every((f) => f.length === 4096 && f.every((v) => v >= 0 && v < 16)));
  }
});

test("pocket names come from the game's own text table", () => {
  const bytes = rom(), view = new DataView(bytes.buffer);
  const encode = (s) => [...s].map((c) => (c === " " ? 0 : c === "é" ? 0x1b : /[A-Z]/.test(c) ? 0xbb + c.charCodeAt(0) - 65 : 0xd5 + c.charCodeAt(0) - 97)).concat(255);
  const names = ["Items", "Medicine", "Key Items", "Poké Balls"];
  let at = 0x3000;
  names.forEach((name, i) => {
    bytes.set(encode(name), at);
    view.setUint32(0x400 + i * 4, BASE + at, true);
    at += 24;
  });
  assert.deepEqual(findPocketNames(bytes, 4), names);
  assert.equal(findPocketNames(rom(), 4), null);
});

test("pocket order follows the sprite's animation table, closed bag first or last", () => {
  for (const [table, expected] of [[[0, 1, 4, 3, 5, 2], [1, 4, 3, 5, 2]], [[2, 1, 3, 5, 4, 0], [2, 1, 3, 5, 4]]]) {
    const bytes = rom(), view = new DataView(bytes.buffer);
    table.forEach((picture, i) => {
      const at = 0x500 + i * 8;
      view.setUint16(at, picture * 64, true);
      view.setUint16(at + 2, 4, true);
      view.setUint16(at + 4, 0xffff, true);
      view.setUint16(at + 6, 0, true);
      view.setUint32(0x600 + i * 4, BASE + at, true);
    });
    assert.deepEqual(findBagArt(bytes)[0].pocketFrames, expected);
  }
  assert.equal(findBagArt(rom())[0].pocketFrames, null);
  assert.deepEqual(arrangeByPocket(["closed", "p1", "p2"], [2, 1]), ["closed", "p2", "p1"]);
});

test("colour schemes put nine colours in slots 1 to 9 and templates draw only with them", () => {
  const palette = Array.from({ length: 16 }, (_, i) => "#" + (i * 0x101010).toString(16).padStart(6, "0").slice(-6));
  for (const [name] of BAG_SCHEMES) {
    const next = applyScheme(palette, name);
    assert.equal(next.length, 16);
    assert.equal(next[0], palette[0]);
    if (name === "game") assert.deepEqual(next, palette);
    else {
      assert.deepEqual(next.slice(10), palette.slice(10));
      assert.equal(new Set(next.slice(1, 10)).size, 9);
    }
  }
  assert.equal(applyScheme(palette, "rocket")[5], "#c8141c");
  for (const [kind] of BAG_TEMPLATES) {
    const frames = templateFrames(kind, applyScheme(palette, "rocket"), 4, "rocket");
    assert.equal(frames.length, 4);
    for (const f of frames) assert.ok(f.every((v) => v >= 0 && v <= 9));
    assert.ok(frames[1].some((v, i) => v !== frames[0][i]), kind + " shows an open pocket");
  }
});
