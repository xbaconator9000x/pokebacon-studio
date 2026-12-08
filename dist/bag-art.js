/* Bag pictures straight from the opened ROM.
 * Emerald and FireRed style games describe the Bag sprite as { data pointer, u16 size,
 * u16 tag 100 } with one 64 × 64 frame per pocket after the closed bag, and a palette
 * row { data pointer, u16 tag 100 } beside it. Nothing here uses fixed addresses: the
 * rows are searched for and every candidate must decompress to exactly its stated size.
 * Graphics may be GBA LZ77 or pokeemerald-expansion Smol; edits are written back as
 * LZ77, which both decompressors accept. */
import { decompressSmol, smolInfo } from "./smol-sprites.js";
import { compressSpriteLZ, decodeSprite4bpp, encodeSprite4bpp, decodeSpritePalette, encodeSpritePalette } from "./native-sprites.js";

export const BAG_TAG = 100, FRAME_BYTES = 0x800, FRAME_PIXELS = 4096;
const BASE = 0x08000000;
const u16 = (b, a) => b[a] | (b[a + 1] << 8);
const pointer = (b, a) => {
  const p = (u16(b, a) | (u16(b, a + 2) << 16)) >>> 0;
  return p >= BASE + 0x200 && p < BASE + b.length ? p - BASE : -1;
};

function sheetData(bytes, address, size) {
  try {
    if (smolInfo(bytes, address, 0x8000).size !== size) return null;
    return decompressSmol(bytes, address, 0x8000);
  } catch {
    return null;
  }
}

function paletteAt(bytes, row) {
  const address = pointer(bytes, row);
  if (address < 0) return null;
  // Newer builds store the 16 colours as they are; the original games compress them.
  try {
    if (bytes[address] === 0x10 && u16(bytes, address + 1) === 32 && bytes[address + 3] === 0) {
      return { row, address, compressed: true, raw: decompressSmol(bytes, address, 32) };
    }
  } catch {
    return null;
  }
  if (address + 32 > bytes.length) return null;
  for (let i = 1; i < 32; i += 2) if (bytes[address + i] & 0x80) return null;
  return { row, address, compressed: false, raw: bytes.slice(address, address + 32) };
}

// The sprite's animation table says which picture each pocket shows: one pointer per
// pocket to a one-frame animation, with the closed bag first (original games) or last
// (expansion builds). Returns picture numbers in pocket order, or null if not found.
function pocketOrder(bytes, sheetRow, frames) {
  const picture = (row) => {
    const at = row >= 0 && row + 4 <= bytes.length ? pointer(bytes, row) : -1;
    if (at < 0 || at + 6 > bytes.length || u16(bytes, at + 4) !== 0xffff || u16(bytes, at) % 64) return -1;
    const n = u16(bytes, at) / 64;
    return n < frames ? n : -1;
  };
  // The table is declared next to the sheet rows; take the nearest one.
  for (let step = 0; step <= 0x800; step += 4)
    for (const start of [sheetRow + step, sheetRow - step]) {
      const table = Array.from({ length: frames }, (_, i) => picture(start + i * 4));
      if (table.includes(-1) || new Set(table).size !== frames) continue;
      if (table[0] === 0) return table.slice(1);
      if (table[frames - 1] === 0) return table.slice(0, -1);
    }
  return null;
}

/** Every verified Bag sprite sheet in the ROM, each with its palette row. */
export function findBagArt(bytes) {
  const sheets = [], seen = new Set();
  for (let row = 0x200; row + 8 <= bytes.length; row += 4) {
    if (bytes[row + 6] !== BAG_TAG || bytes[row + 7] !== 0) continue;
    const size = u16(bytes, row + 4);
    // Four frames (closed and three pockets) is the smallest Bag any of these games ships.
    if (size < 4 * FRAME_BYTES || size > 16 * FRAME_BYTES || size % FRAME_BYTES) continue;
    const address = pointer(bytes, row);
    if (address < 0 || seen.has(address) || !sheetData(bytes, address, size)) continue;
    // The palette row sits in the same small table, within a few entries.
    let palette = null;
    for (let step = 8; step <= 48 && !palette; step += 8)
      for (const at of [row - step, row + step]) {
        if (at < 0 || at + 8 > bytes.length || u16(bytes, at + 4) !== BAG_TAG || u16(bytes, at + 6) !== 0) continue;
        palette ||= paletteAt(bytes, at);
      }
    if (!palette) continue;
    seen.add(address);
    sheets.push({ row, address, size, frames: size / FRAME_BYTES, paletteRow: palette.row, paletteAddress: palette.address, paletteCompressed: palette.compressed, pocketFrames: pocketOrder(bytes, row, size / FRAME_BYTES) });
  }
  return sheets;
}

/** Decoded frames (4096 palette indexes each) and the 16 colours of one sheet. */
export function readBagSheet(bytes, sheet) {
  const raw = sheetData(bytes, sheet.address, sheet.size), palette = paletteAt(bytes, sheet.paletteRow);
  if (!raw || !palette) throw Error("The Bag pictures in this ROM could not be read.");
  return {
    frames: Array.from({ length: sheet.frames }, (_, i) => decodeSprite4bpp(raw.subarray(i * FRAME_BYTES, (i + 1) * FRAME_BYTES))),
    palette: decodeSpritePalette(palette.raw),
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const validFrame = (p) => Array.isArray(p) && p.length === FRAME_PIXELS && p.every((v) => Number.isInteger(v) && v >= 0 && v < 16);

/** Saved shape: { [sheet row]: { frames: { [index]: pixels }, palette?: 16 colours } }. */
export function validateBagEdits(bag) {
  if (bag === undefined) return;
  const bad = () => {
    throw Error("A Bag picture edit is invalid.");
  };
  if (!bag || typeof bag !== "object" || Array.isArray(bag) || Object.keys(bag).length > 4) bad();
  for (const [row, edit] of Object.entries(bag)) {
    if (!/^\d+$/.test(row) || !edit || typeof edit !== "object") bad();
    for (const [index, pixels] of Object.entries(edit.frames || {})) if (!/^\d+$/.test(index) || +index > 15 || !validFrame(pixels)) bad();
    if (edit.palette !== undefined && (!Array.isArray(edit.palette) || edit.palette.length !== 16 || !edit.palette.every((c) => HEX.test(c)))) bad();
  }
}

export const bagEditCount = (bag) =>
  Object.values(bag || {}).reduce((n, edit) => n + Object.keys(edit.frames || {}).length + (edit.palette ? 1 : 0), 0);

/** Write saved Bag edits into a RomOutput. Source pictures are never overwritten in place. */
export function installBagArt(output, source, bag) {
  validateBagEdits(bag);
  const sheets = findBagArt(source), reports = [], palettes = new Map();
  for (const [row, edit] of Object.entries(bag || {})) {
    const sheet = sheets.find((s) => s.row === +row);
    if (!sheet) throw Error("These Bag pictures belong to another ROM. Open the ROM they were drawn on.");
    const changed = Object.entries(edit.frames || {});
    if (changed.length) {
      const raw = sheetData(source, sheet.address, sheet.size).slice();
      for (const [index, pixels] of changed) {
        if (+index >= sheet.frames) throw Error("This Bag does not have that picture.");
        raw.set(encodeSprite4bpp(pixels), +index * FRAME_BYTES);
      }
      const at = output.allocate(compressSpriteLZ(raw, { vram: true }), "Bag pictures");
      output.int(sheet.row, BASE + at);
      reports.push(changed.length + " Bag picture" + (changed.length === 1 ? "" : "s") + " written.");
    }
    if (edit.palette) {
      const colours = encodeSpritePalette(edit.palette), prior = palettes.get(sheet.paletteRow);
      // Both bags usually share one palette, so two different edits cannot both be kept.
      if (prior && prior.some((v, i) => v !== colours[i])) throw Error("Both bags share one palette but have different colour edits.");
      palettes.set(sheet.paletteRow, colours);
    }
  }
  for (const [row, colours] of palettes) {
    const at = output.allocate(sheets.find((s) => s.paletteRow === row).paletteCompressed ? compressSpriteLZ(colours, { vram: true }) : colours, "Bag palette");
    output.int(row, BASE + at);
    reports.push("Bag palette written.");
  }
  return reports;
}

/* ---------- starting templates, drawn for PokéBacon ---------- */
// Roles map to the nearest colours already in the game's Bag palette.
const ROLES = { o: [24, 24, 40], d: [88, 56, 48], m: [168, 96, 56], l: [224, 160, 96], a: [232, 200, 72], w: [240, 240, 240] };
export const BAG_TEMPLATES = [["backpack", "Backpack"], ["satchel", "Satchel"], ["duffel", "Duffel"]];

export function nearestIndex(palette, [r, g, b]) {
  let best = 1, score = Infinity;
  for (let i = 1; i < palette.length; i++) {
    const n = parseInt(palette[i].slice(1), 16), d = ((n >> 16) - r) ** 2 + (((n >> 8) & 255) - g) ** 2 + ((n & 255) - b) ** 2;
    if (d < score) (score = d), (best = i);
  }
  return best;
}

// Where each pocket opens: x, y, width, height of the flap.
const POCKETS = {
  backpack: [[20, 14, 24, 9], [20, 36, 24, 8], [9, 30, 8, 7], [47, 30, 8, 7], [22, 47, 20, 6], [9, 43, 8, 7], [47, 43, 8, 7], [26, 24, 12, 6]],
  satchel: [[14, 20, 36, 8], [15, 36, 16, 7], [33, 36, 16, 7], [5, 30, 7, 9], [52, 30, 7, 9], [22, 46, 20, 6], [18, 28, 12, 6], [34, 28, 12, 6]],
  duffel: [[16, 24, 32, 7], [8, 34, 10, 8], [46, 34, 10, 8], [20, 36, 11, 7], [33, 36, 11, 7], [20, 45, 24, 5], [10, 25, 8, 6], [46, 25, 8, 6]],
};

export function templateFrames(kind, palette, count) {
  if (!POCKETS[kind]) throw Error("Choose a Bag template.");
  const colour = Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, nearestIndex(palette, v)]));
  const draw = (open) => {
    const p = new Array(FRAME_PIXELS).fill(0);
    const rect = (x, y, w, h, fill, round = 0) => {
      for (let Y = 0; Y < h; Y++)
        for (let X = 0; X < w; X++) {
          if (Math.min(X, w - 1 - X) + Math.min(Y, h - 1 - Y) < round) continue;
          if (x + X >= 0 && x + X < 64 && y + Y >= 0 && y + Y < 64) p[(y + Y) * 64 + x + X] = colour[fill];
        }
    };
    const panel = (x, y, w, h, fill, round = 2) => {
      rect(x, y, w, h, "o", round);
      rect(x + 1, y + 1, w - 2, h - 2, fill, Math.max(0, round - 1));
      rect(x + 3, y + 2, w - 6, 1, "l");
    };
    if (kind === "backpack") {
      panel(18, 6, 28, 12, "d", 5);
      panel(14, 12, 36, 46, "m", 8);
      panel(8, 28, 10, 24, "d", 3);
      panel(46, 28, 10, 24, "d", 3);
      panel(20, 34, 24, 20, "m", 4);
      rect(29, 35, 6, 3, "a");
    } else if (kind === "satchel") {
      rect(12, 8, 40, 3, "d"); rect(12, 8, 3, 20, "d"); rect(49, 8, 3, 20, "d");
      panel(8, 22, 48, 34, "m", 6);
      panel(8, 20, 48, 18, "d", 5);
      rect(29, 34, 6, 7, "a");
    } else {
      rect(22, 16, 20, 3, "d"); rect(22, 16, 3, 12, "d"); rect(39, 16, 3, 12, "d");
      panel(6, 24, 52, 28, "m", 11);
      rect(18, 25, 3, 26, "d"); rect(43, 25, 3, 26, "d");
      rect(30, 32, 4, 3, "a");
    }
    if (open >= 0) {
      const [x, y, w, h] = POCKETS[kind][open % POCKETS[kind].length];
      rect(x, y, w, h, "o", 1);
      rect(x + 1, y + 1, w - 2, h - 2, "d");
      // The flap is lifted above the opening.
      const top = y - Math.min(5, h - 1);
      rect(x, top, w, y - top + 1, "o", 1);
      rect(x + 1, top + 1, w - 2, y - top - 1, "l");
      rect(x + (w >> 1) - 1, top + 1, 2, 2, "w");
    }
    return p;
  };
  // Picture 0 here is the closed bag and picture n opens pocket n; see arrangeByPocket.
  return Array.from({ length: count }, (_, i) => draw(i - 1));
}

/** Move template pictures (closed, pocket 1, pocket 2…) to the numbers the game uses. */
export function arrangeByPocket(pictures, pocketFrames) {
  if (!pocketFrames) return pictures;
  const out = pictures.slice();
  pocketFrames.forEach((frame, i) => (out[frame] = pictures[i + 1]));
  return out;
}

/* ---------- pocket names ---------- */
const letter = (c) =>
  c === 0 ? " " : c === 0x1b ? "é" : c === 0x2d ? "&" : c === 0xad ? "." : c >= 0xa1 && c <= 0xaa ? String(c - 0xa1)
    : c >= 0xbb && c <= 0xd4 ? String.fromCharCode(c - 0xbb + 65) : c >= 0xd5 && c <= 0xee ? String.fromCharCode(c - 0xd5 + 97) : null;
function shortText(bytes, at) {
  let out = "";
  for (let i = 0; i < 17 && at + i < bytes.length; i++) {
    if (bytes[at + i] === 0xff) return out || null;
    const c = letter(bytes[at + i]);
    if (c === null) return null;
    out += c;
  }
  return null;
}

/** The game's own pocket names when it keeps them as a table of text pointers, else null. */
export function findPocketNames(bytes, count) {
  if (count < 3) return null;
  for (let row = 0x200; row + count * 4 <= bytes.length; row += 4) {
    // Cheap test first: every pocket table has Key Items as one of its entries.
    const at = pointer(bytes, row);
    if (at < 0 || (bytes[at] !== 0xc5) || (bytes[at + 4] !== 0xc3 && bytes[at + 4] !== 0xdd)) continue;
    if (!/^key items$/i.test(shortText(bytes, at) || "")) continue;
    for (let first = row - (count - 1) * 4; first <= row; first += 4) {
      if (first < 0 || first + count * 4 > bytes.length) continue;
      const names = Array.from({ length: count }, (_, i) => {
        const p = pointer(bytes, first + i * 4);
        return p < 0 ? null : shortText(bytes, p);
      });
      if (names.every(Boolean) && /items/i.test(names[0]) && names.some((n) => /balls/i.test(n))) return names;
    }
  }
  return null;
}
