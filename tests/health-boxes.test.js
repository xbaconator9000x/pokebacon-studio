import test from "node:test";
import assert from "node:assert/strict";
import { findHealthBoxes, boxPixels, installHealthBoxes, validateHealthBoxEdits, healthBoxEditCount } from "../dist/health-boxes.js";
import { compressSpriteLZ, encodeSpritePalette } from "../dist/native-sprites.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const BASE = 0x08000000;
const SHEETS = 0x300, TEMPLATES = 0x400, PALETTE_ROW = 0x500;
const palette = Array.from({ length: 16 }, (_, i) => "#" + [i * 16, 255 - i * 16, (i * 40) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));

// A synthetic ROM. Picture n is filled with colour n + 1.
function rom({ game = "BPEE", tags = [10, 11, 10, 12, 11, 13], foeSize = 0x1000, templates = true, paletteRow = true } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0x4000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  const gfx = (at, size, colour) => bytes.set(compressSpriteLZ(new Uint8Array(size).fill(colour * 17)), at);
  gfx(0x1000, 0x1000, 1);
  gfx(0x1800, 0x800, 2);
  gfx(0x2000, 0x800, 3);
  gfx(0x2800, 0x800, 4);
  const addresses = [0x1000, 0x1800, 0x2000, 0x2000, 0x2800, 0x2800], sizes = [0x1000, foeSize, 0x800, 0x800, 0x800, 0x800];
  addresses.forEach((address, i) => {
    view.setUint32(SHEETS + i * 8, BASE + address, true);
    view.setUint16(SHEETS + i * 8 + 4, sizes[i], true);
    view.setUint16(SHEETS + i * 8 + 6, tags[i], true);
  });
  if (templates)
    [tags[0], tags[3]].forEach((tag, i) => {
      const at = TEMPLATES + i * 24;
      view.setUint16(at, tag, true);
      view.setUint16(at + 2, 20, true);
      [BASE + 0x600, BASE + 0x604, 0, BASE + 0x608, BASE + 0x701].forEach((v, f) => view.setUint32(at + 4 + f * 4, v, true));
    });
  bytes.set(encodeSpritePalette(palette), 0x800);
  if (paletteRow) {
    view.setUint32(PALETTE_ROW, BASE + 0x800, true);
    view.setUint32(PALETTE_ROW + 4, 20, true);
  }
  return bytes;
}

test("finds the four pictures and their colours", () => {
  for (const game of ["BPEE", "BPRE", "BPGE"])
    for (const foeSize of [0x800, 0x1000]) {
      const found = findHealthBoxes(rom({ game, foeSize }));
      assert.deepEqual(found.pictures.map((p) => [p.id, p.height, p.rows.length]), [["player", 64, 1], ["foe", 32, 1], ["playerDouble", 32, 2], ["foeDouble", 32, 2]]);
      assert.deepEqual(found.pictures.map((p) => boxPixels(p)[0]), [1, 2, 3, 4]);
      assert.equal(boxPixels(found.pictures[0]).length, 128 * 64);
      assert.equal(found.palette[3], findHealthBoxes(rom()).palette[3]);
    }
});

test("refuses what it cannot identify", () => {
  const refused = [{ game: "AXVE" }, { tags: [10, 11, 12, 13, 14, 15] }, { tags: [10, 10, 10, 12, 10, 13] }, { foeSize: 0x400 }, { templates: false }, { paletteRow: false }];
  for (const options of refused) assert.equal(findHealthBoxes(rom(options)), null, JSON.stringify(options));
  const twice = rom();
  twice.copyWithin(0x900, SHEETS, SHEETS + 48);
  assert.equal(findHealthBoxes(twice), null, "two tables");
  const none = rom({ templates: false });
  assert.throws(() => installHealthBoxes(new RomOutput(none), none, { palette }), /could not be identified/);
});

test("draws sprites tile by tile and side by side", () => {
  const source = rom(), pixels = boxPixels(findHealthBoxes(source).pictures[0]);
  pixels[1] = 5; // first tile
  pixels[64] = 6; // first tile of the right sprite
  pixels[8 * 128] = 7; // second tile row of the left sprite
  const output = new RomOutput(source);
  installHealthBoxes(output, source, { pictures: { player: pixels } });
  const out = output.bytes, data = findHealthBoxes(out).pictures[0].data;
  assert.equal(data[0], 0x51);
  assert.equal(data[64 * 32], 0x16);
  assert.equal(data[8 * 32], 0x17);
  assert.deepEqual(boxPixels(findHealthBoxes(out).pictures[0]), pixels);
});

test("writes to free space, repoints every sharing row and leaves the originals", () => {
  const source = rom(), colours = [...palette];
  colours[2] = "#ff0000";
  const pixels = new Array(128 * 32).fill(9);
  const output = new RomOutput(source);
  assert.deepEqual(installHealthBoxes(output, source, { pictures: { foeDouble: pixels }, palette: colours }), ["Health box picture: Foe’s (double)", "Health box colours"]);
  const out = output.bytes, view = new DataView(out.buffer, out.byteOffset);
  assert.equal(view.getUint32(SHEETS + 32, true), view.getUint32(SHEETS + 40, true));
  assert.notEqual(view.getUint32(SHEETS + 32, true), BASE + 0x2800);
  assert.deepEqual(out.subarray(0x800, 0x3000), source.subarray(0x800, 0x3000));
  const again = findHealthBoxes(out);
  assert.equal(boxPixels(again.pictures[3])[0], 9);
  assert.equal(boxPixels(again.pictures[2])[0], 3);
  assert.equal(again.palette[2], "#ff0000");
});

test("saved edits are checked and counted", () => {
  const edit = { pictures: { foe: new Array(128 * 32).fill(1) }, palette };
  validateHealthBoxEdits(edit);
  assert.equal(healthBoxEditCount(edit), 2);
  assert.equal(editCount({ healthBoxes: edit }), 2);
  assert.throws(() => validateHealthBoxEdits({ pictures: { player: new Array(128 * 32).fill(1) } }));
  assert.throws(() => validateHealthBoxEdits({ pictures: { bar: [] } }));
  assert.throws(() => validateHealthBoxEdits({ position: {} }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { healthBoxes: [] } } }));
});
