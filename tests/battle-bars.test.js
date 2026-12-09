import test from "node:test";
import assert from "node:assert/strict";
import { barData, barGrows, barPixel, barPixels } from "../dist/battle-bars.js";
import { findHealthBoxes, healthBoxEditCount, installHealthBoxes, validateHealthBoxEdits } from "../dist/health-boxes.js";
import { encodeSpritePalette } from "../dist/native-sprites.js";
import { RomOutput } from "../dist/rom-writer.js";
import { BAR_COLOURS, BAR_ROW, BAR_TILES, barPicture, colours, healthRom } from "./fixtures/health-rom.js";

const hpColours = colours(2);

test("finds the four bars and the HP bar colours", () => {
  for (const game of ["BPEE", "BPRE", "BPGE"]) {
    const { bars } = findHealthBoxes(healthRom({ game }));
    assert.deepEqual(bars.bars.map((b) => [b.id, b.address]), [["hpGreen", BAR_TILES], ["exp", BAR_TILES + 9 * 32], ["hpYellow", BAR_TILES + 44 * 32], ["hpRed", BAR_TILES + 53 * 32]]);
    assert.deepEqual(barPixels(bars.bars[0]), barPicture(1));
    assert.equal(bars.palette[1], findHealthBoxes(healthRom()).bars.palette[1]);
  }
});

test("rebuilds the nine tiles exactly as they were", () => {
  for (const bar of findHealthBoxes(healthRom()).bars.bars) assert.deepEqual(barData(barPixels(bar)), bar.data);
});

test("refuses bars it cannot be sure of, and still offers the boxes", () => {
  for (const options of [{ bars: false }, { barRow: false }]) {
    const found = findHealthBoxes(healthRom(options));
    assert.equal(found.bars, null, JSON.stringify(options));
    assert.equal(found.pictures.length, 4);
  }
  const broken = healthRom();
  broken[BAR_TILES + 47 * 32 + 9] ^= 0x70; // one yellow in-between tile no longer matches
  assert.equal(findHealthBoxes(broken).bars, null);
  const twice = healthRom();
  twice.copyWithin(0x8000, BAR_TILES, BAR_TILES + 62 * 32);
  assert.equal(findHealthBoxes(twice).bars, null, "two blocks");
  const source = healthRom({ bars: false });
  assert.throws(() => installHealthBoxes(new RomOutput(source), source, { bars: { exp: barPicture(2) } }), /could not be identified/);
});

test("writes bar tiles in place and moves only the HP bar colours", () => {
  const source = healthRom(), pixels = barPicture(1);
  for (let y = 2; y < 5; y++) pixels[y * 16 + 8 + 3] = 9;
  const recoloured = [...hpColours];
  recoloured[1] = "#ff0000";
  const output = new RomOutput(source);
  assert.deepEqual(installHealthBoxes(output, source, { bars: { hpYellow: pixels }, barPalette: recoloured }), ["Battle bar picture: HP yellow", "HP bar colours"]);
  const out = output.bytes, view = new DataView(out.buffer, out.byteOffset);
  const { bars, palette } = findHealthBoxes(out);
  assert.deepEqual(barPixels(bars.bars[2]), pixels);
  assert.deepEqual(barPixels(bars.bars[0]), barPicture(1), "green untouched");
  assert.equal(bars.palette[1], "#ff0000");
  assert.equal(palette[1], findHealthBoxes(source).palette[1], "box colours untouched");
  assert.notEqual(view.getUint32(BAR_ROW, true), 0x08000000 + BAR_COLOURS);
  assert.deepEqual(out.subarray(BAR_COLOURS, BAR_COLOURS + 32), encodeSpritePalette(hpColours));
  // The block between the bars is left alone.
  assert.deepEqual(out.subarray(BAR_TILES + 18 * 32, BAR_TILES + 44 * 32), source.subarray(BAR_TILES + 18 * 32, BAR_TILES + 44 * 32));
});

test("fills from the left", () => {
  const pixels = barPicture(1);
  assert.equal(barPixel(pixels, 2, 3, 3), 1);
  assert.equal(barPixel(pixels, 3, 3, 3), 5);
  assert.equal(barPixel(pixels, 11, 3, 12), 1);
});

test("saved bar edits are checked and counted", () => {
  const edit = { bars: { hpRed: barPicture(3), exp: barPicture(4) }, barPalette: hpColours };
  validateHealthBoxEdits(edit);
  assert.equal(healthBoxEditCount(edit), 3);
  const stuck = barPicture(1);
  for (let y = 0; y < 8; y++) stuck[y * 16 + 8] = stuck[y * 16];
  assert.equal(barGrows(stuck), false);
  assert.throws(() => validateHealthBoxEdits({ bars: { exp: stuck } }));
  assert.throws(() => validateHealthBoxEdits({ bars: { mana: barPicture(1) } }));
  assert.throws(() => validateHealthBoxEdits({ bars: { exp: [1] } }));
  assert.throws(() => validateHealthBoxEdits({ barPalette: ["#000000"] }));
});
