/* The opened ROM's own Bag screen: background tiles, layout, colours, text
 * windows and font. Pure functions; the editor is in bag-screen-ui.js.
 *
 * Nothing here is hard-coded to one build. The background is found beside the
 * code that loads the Bag pictures, and the windows by their stock shape. */
import { compressGbaLZ } from "./gba-lz.js";
import { decompressSmol } from "./smol-sprites.js";
import { findBagArt } from "./bag-art.js";

export const WIDTH = 240, HEIGHT = 160;
const ROM = 0x08000000;
const CELLS = 600; // 30 x 20 visible cells of the 32 x 32 map
export const MAX_TILES = 320; // video memory between the tiles and the map
// Tiles the game writes into the map itself: blank, list rows, pocket dots.
const LIST_TILE = 17, DOT_ON = 43, DOT_OFF = 23;
const RESERVED = [0, LIST_TILE, DOT_OFF, DOT_ON];
const LIST_AREA = { x: 14, y: 2, w: 15, h: 16 };
export const WINDOW_NAMES = ["Item list", "Description", "Pocket name"];

const u32 = (b, a) => (b[a] | (b[a + 1] << 8) | (b[a + 2] << 16) | (b[a + 3] << 24)) >>> 0;
const u16 = (b, a) => b[a] | (b[a + 1] << 8);
const inROM = (b, v) => v >= ROM && v - ROM < b.length;

/** Tile map compression used by newer engine builds (header mode 8). */
function decodeSmolMap(bytes, address) {
  const header = u32(bytes, address), size = (header >>> 4) & 16383, symbols = header >>> 18, length = u32(bytes, address + 4);
  const start = address + 8 + symbols * 2, end = start + length;
  if (size !== 0x800 || !symbols || symbols > size / 2 || !length || length > size * 2 || end > bytes.length) throw Error("Invalid compressed tile map.");
  const out = [];
  let p = start, s = 0;
  const value = () => {
    const x = bytes[p++];
    return x & 128 ? (x & 127) | (bytes[p++] << 7) : x;
  };
  const symbol = () => {
    if (s >= symbols) throw Error("Invalid compressed tile map.");
    return u16(bytes, address + 8 + s++ * 2);
  };
  while (p < end) {
    const n = value(), distance = value();
    if (n) {
      out.push(symbol());
      if (distance < 1 || distance > out.length) throw Error("Invalid compressed tile map.");
      for (let i = 0; i < n; i++) out.push(out[out.length - distance]);
    } else for (let i = 0; i < distance; i++) out.push(symbol());
    if (out.length > size / 2) throw Error("Invalid compressed tile map.");
  }
  if (out.length !== size / 2) throw Error("Invalid compressed tile map.");
  // Entries are stored as differences from the one before.
  const raw = new Uint8Array(size);
  let total = 0;
  out.forEach((difference, i) => {
    total = (total + difference) & 0xffff;
    raw[i * 2] = total & 255;
    raw[i * 2 + 1] = total >> 8;
  });
  return raw;
}

function unpack(bytes, address, max) {
  if (address < 0 || address + 8 > bytes.length) return null;
  try {
    if ((bytes[address] & 15) === 8 && bytes[address] !== 0x10 && (u32(bytes, address) >>> 4 & 16383) === 0x800) return decodeSmolMap(bytes, address);
    return decompressSmol(bytes, address, max);
  } catch {
    return null;
  }
}

function paletteAt(bytes, address) {
  const raw = address + 64 <= bytes.length ? bytes.subarray(address, address + 64) : null;
  // 32 colours, bit 15 unused, and not a block of one value.
  if (raw && raw.every((v, i) => !(i & 1) || v < 0x80)) {
    const values = new Set();
    for (let i = 0; i < 64; i += 2) values.add(u16(raw, i));
    if (values.size >= 6) return { data: raw.slice(), compressed: false };
  }
  if (bytes[address] === 0x10) {
    const data = unpack(bytes, address, 0x200);
    if (data?.length === 64 || data?.length === 96) return { data, compressed: true };
  }
  return null;
}

/** Window rectangles: {bg,left,top,width,height,palette,base} x 3 and onwards. */
function findWindows(bytes) {
  const found = [];
  for (let a = 0; a + 32 <= bytes.length; a += 4) {
    // First window: layer 0, palette 1, tiles from 0x27, as every Bag has it.
    if (bytes[a] || bytes[a + 5] !== 1 || bytes[a + 6] !== 0x27 || bytes[a + 7]) continue;
    const entries = [0, 1, 2].map((i) => {
      const e = a + i * 8;
      return { address: e, left: bytes[e + 1], top: bytes[e + 2], width: bytes[e + 3], height: bytes[e + 4] };
    });
    const plausible = entries.every((w, i) => !bytes[a + i * 8] && bytes[a + i * 8 + 5] === 1 && w.width >= 2 && w.height >= 2 && w.left + w.width <= 30 && w.top + w.height <= 20);
    if (!plausible) continue;
    // The next window's tiles start after the first's, which rules out chance
    // matches. A first window made smaller leaves a gap.
    const room = u16(bytes, a + 14) - 0x27;
    if (room < entries[0].width * entries[0].height || room > 300) continue;
    let end = false;
    for (let i = 3; i < 12; i++) if (bytes[a + i * 8] === 0xff) end = true;
    if (end && room >= 150) found.push(entries);
  }
  return found.length === 1 ? found[0] : null;
}

/** Where the Bag screen lives, or null when this ROM is arranged differently. */
export function findBagScreen(bytes) {
  const rows = new Set(findBagArt(bytes).flatMap((s) => [ROM + s.row, ROM + s.paletteRow]));
  if (!rows.size) return null;
  const pools = [];
  for (let a = 0; a + 4 <= bytes.length; a += 4) if (rows.has(u32(bytes, a))) pools.push(a);
  for (const pool of pools) {
    let tiles = null, map = null, palette = null;
    for (let a = Math.max(0, pool - 40); a <= pool + 40 && a + 4 <= bytes.length; a += 4) {
      const value = u32(bytes, a);
      if (!inROM(bytes, value) || rows.has(value) || value & 3) continue;
      const address = value - ROM;
      const data = unpack(bytes, address, 0x4000);
      if (data?.length === 0x800) map ??= { ref: a, address, data };
      else if (data && data.length > 32 * DOT_ON && data.length <= MAX_TILES * 32 && !(data.length % 32)) tiles ??= { ref: a, address, data };
      else if (!palette) {
        const p = paletteAt(bytes, address);
        if (p) palette = { ref: a, address, ...p };
      }
    }
    if (!tiles || !map || !palette) continue;
    const count = tiles.data.length / 32;
    let ok = true;
    for (let i = 0; i < CELLS && ok; i++) ok = (u16(map.data, ((i / 30) | 0) * 64 + (i % 30) * 2) & 1023) < count;
    if (ok) return { tiles, map, palette, windows: findWindows(bytes) };
  }
  return findBagScreenByLayout(bytes, [...rows]);
}

/**
 * FireRed keeps the Bag background's pictures just before the bag sheets in the ROM
 * (tiles, then the map, then the palette) and loads them from separate places in the
 * code, so there is no one nearby pointer to follow. Look for that run: compressed
 * tiles, a compressed 32x32 map that only uses those tiles, and a palette, each named
 * by exactly one pointer in the ROM.
 */
function findBagScreenByLayout(bytes, rows) {
  const first = Math.min(...rows) - ROM;
  const refsTo = (address, any) => {
    let found = null;
    for (let a = 0; a + 4 <= bytes.length; a += 4)
      if (u32(bytes, a) === ROM + address) {
        if (any) return a; // the code comes before the data, so the first is the code's
        if (found !== null) return null;
        found = a;
      }
    return found;
  };
  // Every pointed-to picture in the run, in order. Stray bytes that happen to look like a
  // compressed block are dropped because nothing points at them.
  const found = [];
  for (let a = Math.max(0, first - 0x1200); a < first; a += 4) {
    let part = null;
    const data = bytes[a] === 0x10 ? unpack(bytes, a, 0x4000) : null;
    if (data?.length === 0x800) part = { kind: "map", address: a, data };
    else if (data && data.length > 32 * DOT_ON && data.length <= MAX_TILES * 32 && !(data.length % 32)) part = { kind: "tiles", address: a, data };
    else {
      const p = paletteAt(bytes, a);
      if (p) part = { kind: "palette", address: a, ...p };
    }
    if (!part) continue;
    part.ref = refsTo(part.address, part.kind === "palette");
    if (part.ref !== null) found.push(part);
  }
  for (let i = 0; i + 2 < found.length; i++) {
    const [tiles, map, palette] = [found[i], found[i + 1], found[i + 2]];
    if (tiles.kind !== "tiles" || map.kind !== "map" || palette.kind !== "palette") continue;
    const count = tiles.data.length / 32;
    let ok = true;
    for (let c = 0; c < CELLS && ok; c++) ok = (u16(map.data, ((c / 30) | 0) * 64 + (c % 30) * 2) & 1023) < count;
    if (ok) return { tiles, map, palette, windows: findWindows(bytes) };
  }
  return null;
}

const colourOf = (v) => "#" + [0, 5, 10].map((s) => Math.round((((v >> s) & 31) * 255) / 31).toString(16).padStart(2, "0")).join("");
const valueOf = (hex) => [1, 3, 5].reduce((v, i, c) => v | (Math.round((parseInt(hex.slice(i, i + 2), 16) * 31) / 255) << (c * 5)), 0);

const entryAt = (map, cell) => u16(map, ((cell / 30) | 0) * 64 + (cell % 30) * 2);

function tilePixels(tiles, tile) {
  const out = new Array(64);
  for (let i = 0; i < 64; i++) {
    const v = tiles[tile * 32 + (i >> 1)];
    out[i] = i & 1 ? v >> 4 : v & 15;
  }
  return out;
}
const flip = (pixels, x, y) => pixels.map((_, i) => pixels[(y ? 7 - (i >> 3) : i >> 3) * 8 + (x ? 7 - (i & 7) : i & 7)]);

/** One cell as 64 palette indexes, as it appears on screen. */
export function cellPixels(screen, cell) {
  const e = entryAt(screen.map.data, cell);
  return flip(tilePixels(screen.tiles.data, e & 1023), e & 0x400, e & 0x800);
}
export const cellBank = (screen, cell) => (entryAt(screen.map.data, cell) >> 12) & 1;

/** Cells the game redraws itself, so drawing on them would not last. */
export function lockedCells(screen, pockets) {
  const start = Math.floor((16 - pockets) / 2);
  return new Set(Array.from({ length: pockets }, (_, i) => 3 * 30 + start + i));
}

export const paletteColours = (screen) => Array.from({ length: 32 }, (_, i) => colourOf(u16(screen.palette.data, i * 2)));

export function validateScreenEdits(edit) {
  if (edit === undefined) return;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit)) throw Error("Invalid Bag screen edits.");
  for (const [cell, p] of Object.entries(edit.cells || {}))
    if (!(+cell >= 0 && +cell < CELLS) || !Array.isArray(p) || p.length !== 64 || !p.every((v) => Number.isInteger(v) && v >= 0 && v < 16)) throw Error("Invalid Bag screen picture.");
  if (edit.palette && (!Array.isArray(edit.palette) || edit.palette.length !== 32 || !edit.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)))) throw Error("Invalid Bag screen colours.");
  for (const [i, w] of Object.entries(edit.windows || {}))
    if (!(+i >= 0 && +i < 3) || !object(w) || !["left", "top", "width", "height"].every((k) => Number.isInteger(w[k]) && w[k] >= 0) || w.width < 1 || w.height < 1 || w.left + w.width > 30 || w.top + w.height > 20)
      throw Error("A Bag window is outside the screen.");
}
export const screenEditCount = (edit) => (edit ? Object.keys(edit.cells || {}).length + (edit.palette ? 1 : 0) + Object.keys(edit.windows || {}).length : 0);

/** Window rectangles with saved moves applied. */
export function windowRects(screen, edit) {
  return (screen.windows || []).map((w, i) => ({ left: w.left, top: w.top, width: w.width, height: w.height, ...edit?.windows?.[i] }));
}

/** New tiles and map for the edited cells. Throws when they cannot fit. */
export function encodeBackground(screen, edit) {
  const original = screen.tiles.data, count = original.length / 32;
  const map = screen.map.data.slice();
  const cells = Object.entries(edit?.cells || {}).map(([cell, p]) => [+cell, p]);
  const tiles = Array.from({ length: count }, (_, i) => tilePixels(original, i));
  // A tile stays put while an untouched cell, or the game itself, still uses it.
  const used = new Set(RESERVED.filter((i) => i < count));
  const touched = new Set(cells.map(([c]) => c));
  for (let c = 0; c < 1024; c++) {
    const x = c % 32, y = (c / 32) | 0, visible = x < 30 && y < 20;
    if (!visible || !touched.has(y * 30 + x)) used.add(u16(map, c * 2) & 1023);
  }
  const lookup = new Map();
  const remember = (index) => {
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const key = flip(tiles[index], fx, fy).join();
      if (!lookup.has(key)) lookup.set(key, index | (fx << 10) | (fy << 11));
    }
  };
  [...used].sort((a, b) => a - b).forEach(remember);
  const free = [];
  for (let i = 0; i < count; i++) if (!used.has(i)) free.push(i);
  const place = (pixels) => {
    const key = pixels.join();
    let found = lookup.get(key);
    if (found === undefined) {
      const index = free.length ? free.shift() : tiles.length;
      if (index >= MAX_TILES) throw Error(`This Bag screen needs more than ${MAX_TILES} different 8 × 8 tiles. Repeat some shapes or simplify the drawing.`);
      tiles[index] = pixels.slice();
      remember(index);
      found = index;
    }
    return found;
  };
  for (const [cell, pixels] of cells) {
    const at = ((cell / 30) | 0) * 64 + (cell % 30) * 2;
    const value = place(pixels) | (cellBank(screen, cell) << 12);
    map[at] = value & 255;
    map[at + 1] = value >> 8;
  }
  // The game refills the list area with one tile when pockets change, so that
  // tile follows whatever most of the edited list area now looks like.
  if (count > LIST_TILE) {
    const seen = new Map();
    let total = 0;
    for (let y = LIST_AREA.y; y < LIST_AREA.y + LIST_AREA.h; y++)
      for (let x = LIST_AREA.x; x < LIST_AREA.x + LIST_AREA.w; x++) {
        const p = edit?.cells?.[y * 30 + x];
        if (!p) continue;
        const key = p.join();
        seen.set(key, [(seen.get(key)?.[0] || 0) + 1, p]);
        total++;
      }
    const [most] = [...seen.values()].sort((a, b) => b[0] - a[0]);
    if (most && total > (LIST_AREA.w * LIST_AREA.h) / 2 && most[0] > total / 2) tiles[LIST_TILE] = most[1].slice();
  }
  const out = new Uint8Array(tiles.length * 32);
  tiles.forEach((pixels, t) => pixels?.forEach((v, i) => (out[t * 32 + (i >> 1)] |= i & 1 ? v << 4 : v)));
  return { tiles: out, map };
}

/** Write saved Bag screen changes into a RomOutput. */
export function installBagScreen(output, source, edit) {
  if (!screenEditCount(edit)) return [];
  validateScreenEdits(edit);
  const screen = findBagScreen(source);
  if (!screen) throw Error("This ROM’s Bag screen could not be found.");
  const reports = [];
  if (Object.keys(edit.cells || {}).length) {
    const { tiles, map } = encodeBackground(screen, edit);
    output.int(screen.tiles.ref, ROM + output.allocate(compressGbaLZ(tiles), "Bag screen tiles"), 4);
    output.int(screen.map.ref, ROM + output.allocate(compressGbaLZ(map), "Bag screen layout"), 4);
    reports.push("Bag screen background");
  }
  if (edit.palette) {
    // FireRed's is three palettes long; only the first two are shown here, the rest is kept.
    const data = new Uint8Array(screen.palette.data.length >= 64 ? screen.palette.data : 64);
    edit.palette.forEach((c, i) => {
      const v = valueOf(c);
      data[i * 2] = v & 255;
      data[i * 2 + 1] = v >> 8;
    });
    if (screen.palette.compressed) output.int(screen.palette.ref, ROM + output.allocate(compressGbaLZ(data), "Bag screen colours"), 4);
    else output.write(screen.palette.address, data);
    reports.push("Bag screen colours");
  }
  for (const [i, w] of Object.entries(edit.windows || {})) {
    const old = screen.windows?.[+i];
    if (!old) throw Error("This ROM’s Bag text windows could not be found.");
    // Each window's text is drawn into tiles reserved for its original size.
    if (w.width > old.width || w.height > old.height) throw Error(`The ${WINDOW_NAMES[+i].toLowerCase()} window can be moved or made smaller, not bigger.`);
    output.write(old.address + 1, Uint8Array.of(w.left, w.top, w.width, w.height));
    reports.push(WINDOW_NAMES[+i] + " window");
  }
  return reports;
}

/* ---- Font and preview ---- */

const A = 0xbb, a = 0xd5, ZERO = 0xa1;
const SPECIAL = { " ": 0, é: 0x1b, "!": 0xab, "?": 0xac, ".": 0xad, "-": 0xae, "’": 0xb4, "'": 0xb4, "×": 0xb9, ",": 0xb8, "/": 0xba, "&": 0x2d, "▶": 0xef };
export const glyphCode = (c) =>
  c >= "A" && c <= "Z" ? A + c.charCodeAt(0) - 65 : c >= "a" && c <= "z" ? a + c.charCodeAt(0) - 97 : c >= "0" && c <= "9" ? ZERO + +c : (SPECIAL[c] ?? 0);

function glyphPixel(bytes, glyphs, glyph, x, y) {
  const at = glyphs + glyph * 64 + (y >> 3) * 32 + (x >> 3) * 16 + (y & 7) * 2;
  return (u16(bytes, at) >>> (14 - 2 * (x & 7))) & 3;
}

/**
 * Fonts stored as a 512-entry width table and 512 16 x 16 glyphs. `glyphsAt` is
 * where the glyphs start counted from the width table: after it by default, or
 * -0x8000 when the table follows its glyphs.
 */
export function findGameFonts(bytes, glyphsAt = 0x200) {
  const found = [], size = 0x200 * 64;
  for (let at = Math.max(0, -glyphsAt); at + 0x200 <= bytes.length && at + glyphsAt + size <= bytes.length; at += 4) {
    let ok = true;
    for (let g = A; g < A + 26 && ok; g++) ok = bytes[at + g] >= 3 && bytes[at + g] <= 12;
    if (!ok) continue;
    let fits = 0, top = 16, bottom = 0;
    for (let g = A; g < A + 26; g++) {
      let right = 0;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const v = glyphPixel(bytes, at + glyphsAt, g, x, y);
          if (v === 1 || v === 2) {
            right = Math.max(right, x + 1);
            if (g === A) (top = Math.min(top, y)), (bottom = Math.max(bottom, y + 1));
          }
        }
      if (right && right <= bytes[at + g] && right >= bytes[at + g] - 1) fits++;
      else if (g - A - fits > 3) break;
    }
    if (fits >= 24) found.push({ address: at, width: bytes[at + A], top, bottom });
  }
  return found;
}

/** The list, description and heading fonts, picked by their shape. */
export function chooseFonts(fonts) {
  if (!fonts.length) return null;
  const like = (width, top, bottom) => fonts.find((f) => f.width === width && f.top === top && f.bottom === bottom);
  const body = like(5, 3, 13) || fonts.find((f) => f.width === 5) || fonts[0];
  return { body, about: like(5, 4, 12) || body, heading: like(6, 3, 12) || body };
}

export const textWidth = (bytes, font, text) => [...text].reduce((n, c) => n + bytes[font.address + glyphCode(c)], 0);

/**
 * Draw the screen as the game builds it. Returns 240 x 160 RGBA.
 * options: pocketName, pockets, pocket, items [[name, count]], description,
 * fonts, bag {pixels, colours}.
 */
export function renderBagScreen(bytes, screen, edit, options = {}) {
  const { pockets = 5, pocket = 0, items = [], description = "", pocketName = "", fonts, bag, text = true } = options;
  const colours = (edit?.palette || paletteColours(screen)).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const put = (x, y, rgb) => {
    if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) out.set([rgb[0], rgb[1], rgb[2], 255], (y * WIDTH + x) * 4);
  };
  const tile = (cell, pixels, bank) => {
    const left = (cell % 30) * 8, top = ((cell / 30) | 0) * 8;
    pixels.forEach((v, i) => put(left + (i & 7), top + (i >> 3), colours[v ? bank * 16 + v : 0]));
  };
  for (let cell = 0; cell < CELLS; cell++) tile(cell, edit?.cells?.[cell] || cellPixels(screen, cell), cellBank(screen, cell));
  // Pocket dots.
  const count = screen.tiles.data.length / 32;
  [...lockedCells(screen, pockets)].forEach((cell, i) => {
    const index = i === pocket ? DOT_ON : DOT_OFF;
    if (index < count) tile(cell, tilePixels(screen.tiles.data, index), 1);
  });
  if (text && fonts) {
    const draw = (string, x, y, rect, font, shadow = 3) => {
      for (const c of string) {
        const glyph = glyphCode(c), width = bytes[font.address + glyph];
        for (let gy = 0; gy < 16; gy++)
          for (let gx = 0; gx < width; gx++) {
            const v = glyphPixel(bytes, font.address + 0x200, glyph, gx, gy);
            if ((v === 1 || v === 2) && x + gx < rect.width * 8 && y + gy < rect.height * 8) put(rect.left * 8 + x + gx, rect.top * 8 + y + gy, colours[16 + (v === 1 ? 1 : shadow)]);
          }
        x += width;
      }
    };
    const [list, about, title] = windowRects(screen, edit);
    if (list) {
      items.slice(0, Math.floor(list.height / 2)).forEach(([name, amount], i) => {
        const y = 1 + i * 16;
        if (!i) draw("▶", 0, y, list, fonts.body);
        draw(name, 8, y, list, fonts.body);
        if (amount !== undefined) {
          draw("×", list.width * 8 - 22, y, list, fonts.body);
          const digits = String(amount);
          draw(digits, list.width * 8 - 1 - textWidth(bytes, fonts.body, digits), y, list, fonts.body);
        }
      });
    }
    if (about) description.split("\n").forEach((line, i) => draw(line, 3, 1 + i * 12, about, fonts.about || fonts.body));
    if (title) draw(pocketName, Math.floor((title.width * 8 - textWidth(bytes, fonts.heading, pocketName)) / 2), 1, title, fonts.heading, 4);
  }
  if (bag) bag.pixels.forEach((v, i) => v && put(36 + (i % 64), 34 + ((i / 64) | 0), [1, 3, 5].map((k) => parseInt(bag.colours[v].slice(k, k + 2), 16))));
  return out;
}
