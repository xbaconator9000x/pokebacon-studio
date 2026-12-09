/* The opened ROM's own HP and EXP bar pictures. Pure functions; they are edited
 * on the Health boxes screen.
 *
 * The game keeps these as plain (uncompressed) tiles. Each bar is nine 8 x 8
 * tiles filled from 0 to 8 pixels: tile n is the filled tile's first n columns
 * followed by the empty tile's other columns. Four such runs are expected in one
 * block: green HP at tile 0, EXP at 9, yellow HP at 44 and red HP at 53. Nothing
 * is written unless exactly one place in the ROM has that shape, and the HP bar
 * colour row sits straight after the health box colour row. */
import { decodeSpritePalette, encodeSpritePalette } from "./native-sprites.js";

const BASE = 0x08000000;
const TILE = 32;
const RUN = 9 * TILE;
export const BAR_WIDTH = 16; // empty tile then filled tile
export const BARS = [
  ["hpGreen", "HP green", 0],
  ["exp", "EXP", 9],
  ["hpYellow", "HP yellow", 44],
  ["hpRed", "HP red", 53],
];
const SPAN = (53 + 9) * TILE;

const word = (b, a) => (b[a] | (b[a + 1] << 8) | (b[a + 2] << 16) | (b[a + 3] << 24)) >>> 0;
// The low `n` pixels of a 4bpp row (column 0 is the lowest nibble).
const columns = (n) => (n >= 8 ? 0xffffffff : (1 << (4 * n)) - 1) >>> 0;
const everyColumn = (diff) => [0, 1, 2, 3, 4, 5, 6, 7].every((x) => (diff >>> (4 * x)) & 15);

function isRun(b, a) {
  let diff = 0;
  for (let y = 0; y < 8; y++) diff = (diff | (word(b, a + y * 4) ^ word(b, a + 8 * TILE + y * 4))) >>> 0;
  if (!everyColumn(diff)) return false;
  for (let n = 1; n < 8; n++)
    for (let y = 0; y < 8; y++) {
      const empty = word(b, a + y * 4), full = word(b, a + 8 * TILE + y * 4), mask = columns(n);
      if (word(b, a + n * TILE + y * 4) !== (((full & mask) | (empty & ~mask)) >>> 0)) return false;
    }
  return true;
}

// The colour row that follows each health box colour row, if they all agree.
function barColours(bytes, boxRows) {
  const rows = [], addresses = new Set();
  for (const first of boxRows) {
    const a = first + 8;
    if (a + 8 > bytes.length) continue;
    const address = word(bytes, a) - BASE, tag = word(bytes, a + 4);
    if (address < 0x200 || address + 32 > bytes.length || !tag || tag >= 0xffff || tag === word(bytes, first + 4)) continue;
    if (Array.from({ length: 16 }, (_, i) => bytes[address + i * 2 + 1] & 0x80).some(Boolean)) continue;
    rows.push(a);
    addresses.add(address);
  }
  if (addresses.size !== 1) return null;
  const address = [...addresses][0];
  return { rows, palette: decodeSpritePalette(bytes.slice(address, address + 32)) };
}

/** The four bars and the HP bar colours, or null when they are not certain.
 * `boxRows` are the health box colour rows found by health-boxes.js. */
export function findBattleBars(bytes, boxRows) {
  const colours = barColours(bytes, boxRows);
  if (!colours) return null;
  let found = -1;
  for (let a = 0x200; a + SPAN <= bytes.length; a += 4) {
    // Cheap test first: one pixel filled changes only column 0 of the top row.
    if ((word(bytes, a) ^ word(bytes, a + TILE)) >>> 4) continue;
    if (!BARS.every(([, , tile]) => isRun(bytes, a + tile * TILE))) continue;
    if (found >= 0) return null;
    found = a;
  }
  if (found < 0) return null;
  return {
    palette: colours.palette,
    paletteRows: colours.rows,
    bars: BARS.map(([id, label, tile]) => {
      const address = found + tile * TILE;
      return { id, label, address, data: bytes.slice(address, address + RUN) };
    }),
  };
}

/** One bar as palette indexes: 16 x 8, empty tile on the left, filled on the right. */
export function barPixels(bar) {
  return Array.from({ length: BAR_WIDTH * 8 }, (_, i) => {
    const x = i % BAR_WIDTH, y = (i / BAR_WIDTH) | 0, at = (x < 8 ? 0 : 8 * TILE) + y * 4 + ((x & 7) >> 1);
    return (bar.data[at] >> ((x & 1) * 4)) & 15;
  });
}

/** True when every column differs between empty and filled, so the bar can grow. */
export const barGrows = (pixels) => [0, 1, 2, 3, 4, 5, 6, 7].every((x) => [0, 1, 2, 3, 4, 5, 6, 7].some((y) => pixels[y * BAR_WIDTH + x] !== pixels[y * BAR_WIDTH + x + 8]));

/** The palette index at column x of a bar `filled` pixels long. */
export const barPixel = (pixels, x, y, filled) => pixels[y * BAR_WIDTH + (x & 7) + (x < filled ? 8 : 0)];

/** All nine tiles rebuilt from a 16 x 8 picture. */
export function barData(pixels) {
  const out = new Uint8Array(RUN);
  for (let n = 0; n <= 8; n++)
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) out[n * TILE + y * 4 + (x >> 1)] |= barPixel(pixels, x, y, n) << ((x & 1) * 4);
  return out;
}

/** Write saved bar changes. Tiles are replaced where they are; colours move. */
export function installBattleBars(output, found, edit) {
  const reports = [];
  for (const [id, pixels] of Object.entries(edit.bars || {})) {
    const bar = found?.bars.find((b) => b.id === id);
    if (!bar) throw Error("This ROM’s HP and EXP bars could not be identified, so they were not changed.");
    output.write(bar.address, barData(pixels));
    reports.push(`Battle bar picture: ${bar.label}`);
  }
  if (edit.barPalette) {
    if (!found) throw Error("This ROM’s HP bar colours could not be identified, so they were not changed.");
    const at = output.allocate(encodeSpritePalette(edit.barPalette), "HP bar colours");
    for (const row of found.paletteRows) output.int(row, BASE + at);
    reports.push("HP bar colours");
  }
  return reports;
}
