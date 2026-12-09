/* The opened ROM's own battle health box pictures. Pure functions; the editor is
 * in health-box-ui.js.
 *
 * Nothing uses a fixed address, and nothing is written unless every link below is
 * found exactly once:
 *  1. Six sprite sheet rows { data, u16 size, u16 tag } in a run: your single box
 *     (0x1000), the foe's single box, your two double boxes, the foe's two.
 *  2. The sprite templates that use your box's tag, which name its palette tag.
 *  3. The palette row { 16 colours, u16 tag } with that tag.
 * Pictures may be GBA LZ77 or pokeemerald-expansion Smol; edits are written back
 * as LZ77, which both decompressors accept. The HP and EXP bars are found by
 * battle-bars.js and saved in the same edit. */
import { gameOf } from "./start-menu.js";
import { decompressSmol, smolInfo } from "./smol-sprites.js";
import { compressSpriteLZ, decodeSpritePalette, encodeSpritePalette } from "./native-sprites.js";
import { BARS, BAR_WIDTH, barGrows, findBattleBars, installBattleBars } from "./battle-bars.js";

const BASE = 0x08000000;
export const BOX_WIDTH = 128; // two 64 px sprites side by side
export const BOXES = [
  ["player", "Yours", [0], 64],
  ["foe", "Foe’s", [1], 32],
  ["playerDouble", "Yours (double)", [2, 3], 32],
  ["foeDouble", "Foe’s (double)", [4, 5], 32],
];

const u16 = (b, a) => b[a] | (b[a + 1] << 8);
const pointer = (b, a) => {
  const p = (u16(b, a) | (u16(b, a + 2) << 16)) >>> 0;
  return p >= BASE + 0x200 && p < BASE + b.length ? p - BASE : -1;
};

function sheetData(bytes, address) {
  try {
    const { size } = smolInfo(bytes, address, 0x1000);
    return size === 0x800 || size === 0x1000 ? decompressSmol(bytes, address, 0x1000) : null;
  } catch {
    return null;
  }
}

// The six rows starting at `a`, or null if they have another shape.
function sheetsAt(bytes, a) {
  const rows = Array.from({ length: 6 }, (_, i) => {
    const at = a + i * 8;
    return { row: at, address: pointer(bytes, at), size: u16(bytes, at + 4), tag: u16(bytes, at + 6) };
  });
  if (rows.some((r) => r.address < 0)) return null;
  const [player, foe, p1, p2, f1, f2] = rows;
  if (player.size !== 0x1000 || (foe.size !== 0x800 && foe.size !== 0x1000) || [p1, p2, f1, f2].some((r) => r.size !== 0x800)) return null;
  // Doubles reuse the singles tags for the first of each pair.
  if (p1.tag !== player.tag || f1.tag !== foe.tag) return null;
  const tags = [player.tag, foe.tag, p2.tag, f2.tag];
  if (tags.some((t) => !t || t === 0xffff) || new Set(tags).size !== 4) return null;
  for (const [i, r] of rows.entries()) {
    r.data = sheetData(bytes, r.address);
    // A single foe row may state more than its picture holds.
    if (!r.data || !(r.data.length === r.size || (i === 1 && r.data.length === 0x800))) return null;
  }
  return rows;
}

// The palette tag the health box sprite templates use with this tile tag.
function paletteTag(bytes, tileTag) {
  const found = new Set();
  for (let a = 0x200; a + 24 <= bytes.length; a += 4) {
    if (u16(bytes, a) !== tileTag) continue;
    // { tileTag, paletteTag, oam, anims, images = NULL, affineAnims, callback }
    if (pointer(bytes, a + 4) < 0 || pointer(bytes, a + 8) < 0 || u16(bytes, a + 12) || u16(bytes, a + 14) || pointer(bytes, a + 16) < 0) continue;
    const callback = pointer(bytes, a + 20);
    if (callback >= 0 && callback & 1) found.add(u16(bytes, a + 2));
  }
  return found.size === 1 ? [...found][0] : null;
}

// Palette rows with this tag, provided they all show the same 16 colours.
function paletteRows(bytes, tag) {
  const rows = [], addresses = new Set();
  for (let a = 0x200; a + 8 <= bytes.length; a += 4) {
    if (u16(bytes, a + 4) !== tag || u16(bytes, a + 6)) continue;
    const address = pointer(bytes, a);
    if (address < 0 || address + 32 > bytes.length) continue;
    const colours = new Set();
    let ok = true;
    for (let i = 0; i < 32 && ok; i += 2) {
      ok = !(bytes[address + i + 1] & 0x80);
      colours.add(u16(bytes, address + i));
    }
    if (!ok || colours.size < 4) continue;
    rows.push(a);
    addresses.add(address);
  }
  return addresses.size === 1 ? { rows, address: [...addresses][0] } : null;
}

const cache = new WeakMap();

/** The health box pictures and palette, or null when they are not certain. */
export function findHealthBoxes(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  let found = null;
  const tables = [];
  if (gameOf(bytes))
    for (let a = 0x200; a + 48 <= bytes.length; a += 4) {
      // Cheap tests first: the size fields of rows 0 and 2.
      if (bytes[a + 4] !== 0 || bytes[a + 5] !== 0x10 || bytes[a + 20] !== 0 || bytes[a + 21] !== 8) continue;
      const rows = sheetsAt(bytes, a);
      if (rows) tables.push(rows);
    }
  if (tables.length === 1) {
    const rows = tables[0], tag = paletteTag(bytes, rows[0].tag);
    const palette = tag === null ? null : paletteRows(bytes, tag);
    if (palette) {
      const pictures = [];
      for (const [id, label, indexes, height] of BOXES) {
        // A pair normally shares one picture; show a second one only when it differs.
        const addresses = [...new Set(indexes.map((i) => rows[i].address))];
        addresses.forEach((address, n) => {
          const sharing = rows.filter((r) => r.address === address);
          pictures.push({
            id: n ? id + "2" : id,
            label: n ? label + " 2nd" : label,
            height,
            address,
            rows: sharing.map((r) => r.row),
            data: sharing[0].data,
          });
        });
      }
      found = { pictures, palette: decodeSpritePalette(bytes.slice(palette.address, palette.address + 32)), paletteRows: palette.rows, bars: findBattleBars(bytes, palette.rows) };
    }
  }
  cache.set(bytes, found);
  return found;
}

// Tiles run left to right across one 64 px sprite, then across the next.
function eachPixel(height, visit) {
  const perSprite = height; // 8 tiles a row, height / 8 rows
  for (let y = 0; y < height; y++)
    for (let x = 0; x < BOX_WIDTH; x++) {
      const tile = (x >> 6) * perSprite + (y >> 3) * 8 + ((x & 63) >> 3);
      visit(y * BOX_WIDTH + x, tile * 32 + (y & 7) * 4 + ((x & 7) >> 1), (x & 1) * 4);
    }
}

/** One picture as palette indexes, BOX_WIDTH x height. */
export function boxPixels(picture) {
  const out = new Array(BOX_WIDTH * picture.height);
  eachPixel(picture.height, (i, at, shift) => (out[i] = (picture.data[at] >> shift) & 15));
  return out;
}

function boxData(picture, pixels) {
  const out = picture.data.slice();
  eachPixel(picture.height, (i, at, shift) => (out[at] = (out[at] & ~(15 << shift)) | (pixels[i] << shift)));
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i;
const IDS = BOXES.flatMap(([id, , indexes]) => (indexes.length > 1 ? [id, id + "2"] : [id]));
const heightOf = (id) => BOXES.find((b) => b[0] === id.replace(/2$/, ""))[3];

/** Saved shape: { pictures?: { [id]: pixels }, palette?: 16 colours,
 * bars?: { [id]: 16 x 8 pixels }, barPalette?: 16 colours }. */
export function validateHealthBoxEdits(edit) {
  if (edit === undefined) return;
  const bad = () => {
    throw Error("A health box edit is invalid.");
  };
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit) || Object.keys(edit).some((k) => !["pictures", "palette", "bars", "barPalette"].includes(k))) bad();
  if (edit.pictures !== undefined) {
    if (!object(edit.pictures)) bad();
    for (const [id, pixels] of Object.entries(edit.pictures))
      if (!IDS.includes(id) || !Array.isArray(pixels) || pixels.length !== BOX_WIDTH * heightOf(id) || !pixels.every((v) => Number.isInteger(v) && v >= 0 && v < 16)) bad();
  }
  if (edit.bars !== undefined) {
    if (!object(edit.bars)) bad();
    for (const [id, pixels] of Object.entries(edit.bars))
      if (!BARS.some((b) => b[0] === id) || !Array.isArray(pixels) || pixels.length !== BAR_WIDTH * 8 || !pixels.every((v) => Number.isInteger(v) && v >= 0 && v < 16) || !barGrows(pixels)) bad();
  }
  for (const colours of [edit.palette, edit.barPalette])
    if (colours !== undefined && (!Array.isArray(colours) || colours.length !== 16 || !colours.every((c) => HEX.test(c)))) bad();
}

export const healthBoxEditCount = (edit) => Object.keys(edit?.pictures || {}).length + Object.keys(edit?.bars || {}).length + (edit?.palette ? 1 : 0) + (edit?.barPalette ? 1 : 0);

/** Write saved health box changes into a RomOutput. Source pictures stay where they are. */
export function installHealthBoxes(output, source, edit) {
  if (!healthBoxEditCount(edit)) return [];
  validateHealthBoxEdits(edit);
  const found = findHealthBoxes(source);
  if (!found) throw Error("This ROM’s health boxes could not be identified, so they were not changed.");
  const reports = [];
  for (const [id, pixels] of Object.entries(edit.pictures || {})) {
    const picture = found.pictures.find((p) => p.id === id);
    if (!picture) throw Error("This ROM does not have that health box picture.");
    const at = output.allocate(compressSpriteLZ(boxData(picture, pixels), { vram: true }), "Health box picture");
    for (const row of picture.rows) output.int(row, BASE + at);
    reports.push(`Health box picture: ${picture.label}`);
  }
  if (edit.palette) {
    const at = output.allocate(encodeSpritePalette(edit.palette), "Health box colours");
    for (const row of found.paletteRows) output.int(row, BASE + at);
    reports.push("Health box colours");
  }
  reports.push(...installBattleBars(output, found.bars, edit));
  return reports;
}
