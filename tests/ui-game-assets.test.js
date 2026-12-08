import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { crc32 } from "../dist/zip.js";
import { readIndexedPNG, parseCharmap, readGameAssets, glyphPixels, frameTiles } from "../dist/ui-game-assets.js";
import { uiDrawList, paintUIDrawList } from "../dist/ui-preview.js";

// Synthetic source files only: no game artwork is used.
function png(width, height, depth, pixel, filter = 0) {
  const stride = Math.ceil((width * depth) / 8), rows = [];
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(stride);
    for (let x = 0; x < width; x++) row[(x * depth) >> 3] |= pixel(x, y) << (8 - depth - ((x * depth) % 8));
    rows.push(row);
  }
  const raw = Buffer.concat(rows.map((row, y) => Buffer.from([filter, ...row.map((v, i) => (filter === 2 && y ? v - rows[y - 1][i] : filter === 1 && i ? v - row[i - 1] : v) & 255)])));
  const chunk = (name, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0); out.write(name, 4); Buffer.from(data).copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, out.length - 4)), out.length - 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header.set([depth, 3, 0, 0, 0], 8);
  const palette = Array.from({ length: 1 << depth }, (_, i) => [i * 3, i * 3, i * 3]).flat();
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("PLTE", palette), chunk("IDAT", deflateSync(raw)), chunk("IEND", [])]));
}
const text = (s) => new TextEncoder().encode(s);
// Glyph 1 ("A") has a letter pixel at its left and a shadow pixel beside it.
const fontSheet = png(256, 32, 2, (x, y) => (y === 0 && x === 16 ? 1 : y === 0 && x === 17 ? 2 : 0));
const source = () => new Map([
  ["charmap.txt", text("' '         = 00\n'A'         = 01\n'\\''        = 02 @ apostrophe\n'?'         = 03\nPLAYER = FD 01\n'A'         = 09\n")],
  ["graphics/fonts/latin_normal.png", fontSheet],
  ["src/fonts.c", text("const u8 gFontNormalLatinGlyphWidths[] = {\n  3, 6, 4, 5, // first row\n};\n")],
  ["src/text.c", text("[FONT_NORMAL] = {\n .fontFunction = F,\n .maxLetterWidth = 6,\n .maxLetterHeight = 14,\n .letterSpacing = 0,\n .lineSpacing = 1,\n },")],
  ["graphics/text_window/std.png", png(24, 24, 4, (x, y) => (x === 12 && y === 12 ? 0 : 2))],
]);

test("indexed PNG indices survive packing and row filters", async () => {
  for (const [depth, filter] of [[2, 0], [4, 1], [4, 2]]) {
    const image = await readIndexedPNG(png(10, 3, depth, (x, y) => (x + y) % 4, filter));
    assert.deepEqual([...image.pixels.slice(10, 14)], [1, 2, 3, 0]);
  }
  await assert.rejects(readIndexedPNG(new Uint8Array(40)), /indexed PNG/);
});

test("charmap keeps the first Latin mapping and the escaped apostrophe", () => {
  const map = parseCharmap("'A' = BB\n'\\'' = B4\n'A' = 01\n");
  assert.equal(map.get("A"), 0xbb);
  assert.equal(map.get("'"), 0xb4);
});

test("source font, widths, line height and frame are read", async () => {
  const { font, frame } = await readGameAssets(source());
  assert.equal(font.lineHeight, 15);
  assert.deepEqual(glyphPixels(font, "AA"), [[0, 0, 1], [1, 0, 2], [6, 0, 1], [7, 0, 2]]);
  assert.equal(frame.path, "graphics/text_window/std.png");
});

test("source without the graphics leaves the preview alone", async () => {
  assert.equal(await readGameAssets(null), null);
  assert.equal(await readGameAssets(new Map([["src/main.c", text("")]])), null);
  const broken = source().set("graphics/fonts/latin_normal.png", new Uint8Array(4));
  assert.equal((await readGameAssets(broken)).font, null);
});

test("frame tiles stay inside the window", () => {
  for (const part of frameTiles(4, 8, 50, 27)) {
    assert.ok(part.x >= 4 && part.y >= 8 && part.x + part.w <= 54 && part.y + part.h <= 35);
  }
});

test("only window elements take the game frame, and text uses the game line height", async () => {
  const game = await readGameAssets(source()), colours = { paper: "#ffffff", ink: "#000000" };
  const el = (o) => ({ fill: "paper", stroke: "paper", x: 0, y: 0, width: 40, height: 40, ...o });
  const ops = uiDrawList({ colours }, { elements: [el({ type: "window" }), el({ type: "button" }), el({ type: "text", fill: "ink", text: "A\nA" })] }, game.font.lineHeight);
  assert.deepEqual(ops.map((o) => !!o.frame), [true, false, false, false]);
  assert.equal(ops[3].y - ops[2].y, 15);
  const drawn = [], ctx = new Proxy({}, { get: (t, k) => t[k] ?? (k === "fillRect" ? (...a) => drawn.push([t.fillStyle, ...a]) : () => {}) });
  paintUIDrawList(ctx, ops.slice(2, 3), "#000000", game);
  assert.deepEqual(drawn, [["#000000", 0, 0, 1, 1], ["#d0d0c8", 1, 0, 1, 1]]);
});
