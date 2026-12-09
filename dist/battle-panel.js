/* The opened ROM's own battle panel (the bottom boxes) and selection arrow.
 * Pure functions; the editor is in battle-panel-ui.js.
 *
 * The game loads three things together for the panel: its tiles, a tall tile map
 * and two sets of 16 colours. Nothing uses a fixed address. A match needs all
 * three pointers close together in the game's code, and a map shaped like the
 * battle layer: three screens (message, actions at 20 tiles down, moves at 40)
 * whose top 14 rows are see-through and whose bottom 6 rows are drawn. Nothing
 * is written unless exactly one such set exists. The selection arrow is tiles 1
 * and 2 of the same tiles. */
import { gameOf } from "./start-menu.js";
import { decompressSmol, smolInfo } from "./smol-sprites.js";
import { compressSpriteLZ, decodeSpritePalette, encodeSpritePalette } from "./native-sprites.js";

const BASE = 0x08000000;
export const WIDTH = 240, BAND = 48, ARROW_TILES = [1, 2];
// First map row of each view; the panel is the last six rows of that screen.
export const SCROLL = { message: 0, action: 20, moves: 40 };
const REACH = 32; // bytes between the three pointers in the code

const u16 = (b, a) => b[a] | (b[a + 1] << 8);
const pointer = (b, a) => {
  const p = (u16(b, a) | (u16(b, a + 2) << 16)) >>> 0;
  return p >= BASE + 0x200 && p < BASE + b.length ? p - BASE : -1;
};

function unpackData(bytes, address, wanted) {
  try {
    const { size } = smolInfo(bytes, address, 0x4000);
    return wanted(size) ? decompressSmol(bytes, address, 0x4000) : null;
  } catch {
    return null;
  }
}

function paletteAt(bytes, address) {
  // Two sets of 16 colours, LZ77: the header says 64 bytes.
  if (bytes[address] !== 0x10 || bytes[address + 1] !== 64 || bytes[address + 2] || bytes[address + 3]) return null;
  const raw = unpackData(bytes, address, (size) => size === 64);
  return raw && raw.every((v, i) => !(i & 1) || !(v & 0x80)) ? raw : null;
}

// Whether the map and tiles together look like the battle layer.
function battleShaped(tiles, map) {
  const count = tiles.length / 32;
  const blank = new Array(count);
  const isBlank = (t) => (blank[t] ??= tiles.subarray(t * 32, t * 32 + 32).every((v) => !v));
  for (const top of Object.values(SCROLL)) {
    let drawn = 0;
    for (let row = top; row < top + 20; row++)
      for (let column = 0; column < 30; column++) {
        const entry = u16(map, (row * 32 + column) * 2), tile = entry & 1023;
        if (tile >= count) return false;
        if (row < top + 14) {
          if (!isBlank(tile)) return false;
        } else if (!isBlank(tile)) {
          if (entry >> 12 > 1) return false;
          drawn++;
        }
      }
    if (drawn < 45) return false;
  }
  return !ARROW_TILES.every(isBlank);
}

// Every aligned pointer to `address`.
function referencesTo(bytes, address) {
  const out = [];
  for (let a = 0x200; a + 4 <= bytes.length; a += 4) if (bytes[a + 3] >= 8 && pointer(bytes, a) === address) out.push(a);
  return out;
}

const cache = new WeakMap();

/** The panel's tiles, map and colours, or null when they are not certain. */
export function findBattlePanel(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  const sets = new Map(), tried = new Set();
  if (gameOf(bytes))
    for (let a = 0x200; a + 4 <= bytes.length; a += 4) {
      if (bytes[a + 3] !== 8 && bytes[a + 3] !== 9) continue;
      const paletteAddress = pointer(bytes, a);
      if (paletteAddress < 0) continue;
      const palette = paletteAt(bytes, paletteAddress);
      if (!palette) continue;
      const near = new Set();
      for (let b = Math.max(0x200, a - REACH); b <= a + REACH && b + 4 <= bytes.length; b += 4) {
        const address = pointer(bytes, b);
        if (address >= 0 && address !== paletteAddress) near.add(address);
      }
      for (const mapAddress of near) {
        const map = unpackData(bytes, mapAddress, (size) => size === 0x1000);
        if (!map) continue;
        for (const tilesAddress of near) {
          const key = [tilesAddress, mapAddress, paletteAddress].join();
          if (tilesAddress === mapAddress || tried.has(key)) continue;
          tried.add(key);
          const tiles = unpackData(bytes, tilesAddress, (size) => size >= 96 && size % 32 === 0);
          if (tiles && battleShaped(tiles, map)) sets.set(key, { tiles, tilesAddress, map, mapAddress, palette, paletteAddress });
        }
      }
    }
  let found = null;
  if (sets.size === 1) {
    const set = [...sets.values()][0];
    found = {
      tiles: set.tiles,
      map: set.map,
      palette: [...decodeSpritePalette(set.palette.slice(0, 32)), ...decodeSpritePalette(set.palette.slice(32))],
      tilesAddress: set.tilesAddress,
      paletteAddress: set.paletteAddress,
      tileSites: referencesTo(bytes, set.tilesAddress),
      paletteSites: referencesTo(bytes, set.paletteAddress),
    };
  }
  cache.set(bytes, found);
  return found;
}

/** One tile as 64 palette indexes, taking a saved drawing first. */
export function tilePixels(panel, edit, tile) {
  const saved = edit?.tiles?.[tile];
  if (saved) return saved;
  return Array.from({ length: 64 }, (_, i) => (panel.tiles[tile * 32 + (i >> 1)] >> ((i & 1) * 4)) & 15);
}
export const panelPalette = (panel, edit) => edit?.palette || panel.palette;

/** Which tile, colour set and pixel inside the tile a view's panel pixel shows. */
export function panelCell(panel, view, x, y) {
  const row = SCROLL[view] + 14 + (y >> 3);
  const entry = u16(panel.map, (row * 32 + (x >> 3)) * 2);
  const tx = entry & 0x400 ? 7 - (x & 7) : x & 7, ty = entry & 0x800 ? 7 - (y & 7) : y & 7;
  return { tile: entry & 1023, bank: (entry >> 12) & 1, pixel: ty * 8 + tx };
}

// Tiles the see-through part of the screen uses: drawing on one would cover the battle.
export function seeThroughTiles(panel) {
  const out = new Set();
  for (const top of Object.values(SCROLL))
    for (let row = top; row < top + 14; row++)
      for (let column = 0; column < 30; column++) out.add(u16(panel.map, (row * 32 + column) * 2) & 1023);
  return out;
}

/** Paint one view's panel into `out` (240 wide RGBA), starting `offset` rows down. Colour 0 is see-through. */
export function drawPanel(out, panel, edit, view, offset = 0) {
  const colours = panelPalette(panel, edit).map((c) => [...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), 255]);
  const pixels = new Map();
  for (let y = 0; y < BAND; y++)
    for (let x = 0; x < WIDTH; x++) {
      const { tile, bank, pixel } = panelCell(panel, view, x, y);
      if (!pixels.has(tile)) pixels.set(tile, tilePixels(panel, edit, tile));
      const v = pixels.get(tile)[pixel];
      if (v) out.set(colours[bank * 16 + v], ((offset + y) * WIDTH + x) * 4);
    }
  return out;
}

/** The selection arrow as 8 x 16 palette indexes (first colour set). */
export const arrowPixels = (panel, edit) => ARROW_TILES.flatMap((tile) => Array.from(tilePixels(panel, edit, tile)));

const HEX = /^#[0-9a-f]{6}$/i;

/** Saved shape: { tiles?: { [tile number]: 64 indexes }, palette?: 32 colours }. */
export function validateBattlePanelEdits(edit) {
  if (edit === undefined) return;
  const bad = () => {
    throw Error("A battle panel edit is invalid.");
  };
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit) || Object.keys(edit).some((k) => k !== "tiles" && k !== "palette")) bad();
  if (edit.tiles !== undefined) {
    if (!object(edit.tiles)) bad();
    for (const [tile, pixels] of Object.entries(edit.tiles))
      if (!/^(0|[1-9][0-9]{0,2})$/.test(tile) || !Array.isArray(pixels) || pixels.length !== 64 || !pixels.every((v) => Number.isInteger(v) && v >= 0 && v < 16)) bad();
  }
  if (edit.palette !== undefined && (!Array.isArray(edit.palette) || edit.palette.length !== 32 || !edit.palette.every((c) => HEX.test(c)))) bad();
}

export const battlePanelEditCount = (edit) => Object.keys(edit?.tiles || {}).length + (edit?.palette ? 1 : 0);

/** Write saved panel changes into a RomOutput. The source data stays where it is. */
export function installBattlePanel(output, source, edit) {
  if (!battlePanelEditCount(edit)) return [];
  validateBattlePanelEdits(edit);
  const panel = findBattlePanel(source);
  if (!panel) throw Error("This ROM’s battle panel could not be identified, so it was not changed.");
  const reports = [];
  const tiles = Object.entries(edit.tiles || {});
  if (tiles.length) {
    const data = panel.tiles.slice();
    for (const [tile, pixels] of tiles) {
      if (+tile >= data.length / 32) throw Error("This ROM’s battle panel does not have that tile.");
      for (let i = 0; i < 32; i++) data[+tile * 32 + i] = pixels[i * 2] | (pixels[i * 2 + 1] << 4);
    }
    const at = output.allocate(compressSpriteLZ(data, { vram: true }), "Battle panel pictures");
    for (const site of panel.tileSites) output.int(site, BASE + at);
    reports.push("Battle panel pictures");
  }
  if (edit.palette) {
    const raw = new Uint8Array(64);
    raw.set(encodeSpritePalette(edit.palette.slice(0, 16)));
    raw.set(encodeSpritePalette(edit.palette.slice(16)), 32);
    const at = output.allocate(compressSpriteLZ(raw, { vram: true }), "Battle panel colours");
    for (const site of panel.paletteSites) output.int(site, BASE + at);
    reports.push("Battle panel colours");
  }
  return reports;
}
