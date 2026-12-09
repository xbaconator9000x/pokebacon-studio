/* The opened ROM's own start menu: where its window sits and, for Emerald, the
 * window frames. Pure functions; the editor is in start-menu-ui.js.
 *
 * The game has no table for this window. Its position is written into the code
 * that creates it, so it is read from those instructions. Nothing is written
 * unless exactly one place in the ROM has the shape of that code. */

export const WIDTH = 240, HEIGHT = 160;
const ROM = 0x08000000;
const FRAME_BYTES = 9 * 32;

const u16 = (b, a) => b[a] | (b[a + 1] << 8);
const u32 = (b, a) => (b[a] | (b[a + 1] << 8) | (b[a + 2] << 16) | (b[a + 3] << 24)) >>> 0;

// Menu rows and the window height the game works out from them.
export const GAMES = {
  emerald: { name: "Emerald", labels: ["POKéDEX", "POKéMON", "BAG", "POKéNAV", "PLAYER", "SAVE", "OPTION", "EXIT"], tall: 18, textTop: 9, pitch: 16, tiles: [0x139, 0x139] },
  firered: { name: "FireRed / LeafGreen", labels: ["POKéDEX", "POKéMON", "BAG", "PLAYER", "SAVE", "OPTION", "EXIT"], tall: 13, textTop: 0, pitch: 15, tiles: [0x100, 0x1ff] },
};

export function gameOf(bytes) {
  const code = String.fromCharCode(...bytes.subarray(0xac, 0xb0));
  return code === "BPEE" ? "emerald" : code === "BPRE" || code === "BPGE" ? "firered" : null;
}

/**
 * Follow register constants through the code and report every call that makes a
 * window on layer 0 with palette 15, a fixed position and width, and a height
 * worked out while the game runs.
 */
function windowCalls(bytes, game) {
  const found = [];
  const unknown = (reg) => ({ value: null, at: -1, reads: 0, reg });
  let r = Array.from({ length: 8 }, (_, i) => unknown(i)), stack = new Map();
  const reset = () => {
    r = Array.from({ length: 8 }, (_, i) => unknown(i));
    stack = new Map();
  };
  const set = (d, value = null, at = -1) => (r[d] = { value, at, reads: 0, reg: d });
  const read = (s) => (r[s].reads++, r[s]);
  const fixed = (v) => v && v.value !== null;

  function check() {
    const slot = (n) => stack.get(n);
    // Two forms: filling a window record (record, layer, x, y, width, ...) or
    // passing the values straight in (layer, x, y, width, height, ...).
    for (const [layer, left, top, width, height, palette, base] of [
      [r[1], r[2], r[3], slot(0), slot(4), slot(8), slot(12)],
      [r[0], r[1], r[2], r[3], slot(0), slot(4), slot(8)],
    ]) {
      if (!height || fixed(height)) continue;
      if (![layer, left, top, width, palette, base].every(fixed)) continue;
      if (layer.value !== 0 || palette.value !== 15) continue;
      // Each game keeps this window's text in its own run of tiles.
      const [first, last] = GAMES[game].tiles;
      if (base.value < first || base.value > last) continue;
      if (width.value < 5 || width.value > 7 || left.value < 1 || left.value + width.value > 29 || top.value < 1 || top.value > 6) continue;
      // A value can only be changed when its own instruction feeds nothing else:
      // a scratch register (r0 to r3), read once to be stored, or not at all.
      const site = (v, reads) => (v.at >= 0 && v.reg < 4 && v.reads === reads ? v.at : null);
      found.push({
        left: left.value,
        top: top.value,
        width: width.value,
        sites: {
          left: site(left, 0),
          top: site(top, 0),
          width: site(width, width === r[3] ? 0 : 1),
        },
      });
      return;
    }
  }

  for (let a = 0x200; a + 2 <= bytes.length; a += 2) {
    const op = u16(bytes, a), top = op >>> 11;
    if (top === 0x1e && a + 4 <= bytes.length && u16(bytes, a + 2) >>> 11 === 0x1f) {
      check();
      for (let i = 0; i < 4; i++) set(i);
      stack = new Map();
      a += 2;
    } else if (top === 4) set((op >> 8) & 7, op & 255, a);
    else if (top === 5) read((op >> 8) & 7);
    else if (top === 6 || top === 7) {
      const d = (op >> 8) & 7, v = read(d).value;
      set(d, v === null ? null : top === 6 ? v + (op & 255) : v - (op & 255));
    } else if (top < 3) {
      const v = read((op >> 3) & 7).value, n = (op >> 6) & 31;
      set(op & 7, v === null ? null : top === 0 ? (v << n) >>> 0 : v >>> (n || 32));
    } else if (top === 3) {
      const source = read((op >> 3) & 7).value, immediate = op & 0x400, extra = (op >> 6) & 7;
      const other = immediate ? extra : read(extra).value;
      set(op & 7, source === null || other === null ? null : op & 0x200 ? source - other : source + other);
    } else if (top === 8) {
      if (op < 0x4400) {
        const kind = (op >> 6) & 15;
        read((op >> 3) & 7);
        read(op & 7);
        if (kind !== 8 && kind !== 10 && kind !== 11) set(op & 7);
      } else if (op >= 0x4700) reset();
      else {
        const s = (op >> 3) & 15, d = (op & 7) | ((op >> 4) & 8), copy = (op & 0xff00) === 0x4600;
        const v = s < 8 ? read(s).value : null;
        if (d < 8 && (op & 0xff00) !== 0x4500) set(d, copy ? v : null);
      }
    } else if (top === 9) {
      const at = ((a + 4) & ~3) + (op & 255) * 4;
      set((op >> 8) & 7, at + 4 <= bytes.length ? u32(bytes, at) : null);
    } else if (top === 10 || top === 11) {
      if (((op >> 9) & 7) >= 3) set(op & 7);
      else read(op & 7);
    } else if (top >= 12 && top <= 17) {
      if (op & 0x800) set(op & 7);
      else read(op & 7);
    } else if (top === 18) {
      const d = (op >> 8) & 7;
      stack.set((op & 255) * 4, read(d));
    } else if (top === 19 || top === 20 || top === 21) set((op >> 8) & 7);
    else if ((op & 0xff00) === 0xbd00 || top === 28) reset();
    else if (top === 25) for (let i = 0; i < 8; i++) op & (1 << i) && set(i);
  }
  return found;
}

/**
 * The form modern compilers give AddStartMenuWindow once it is inlined: the layer,
 * left, top and width bytes arrive together as ONE literal word (layer 0, left,
 * top, width), loaded once and stored into the window record. The palette (15) and
 * the base tile are built nearby. The three position bytes are edited by rewriting
 * that word, so it is only offered when a single instruction in the whole ROM reads
 * it. Never read as a call when the plain form is present in the same ROM.
 */
function poolWordCalls(bytes, game) {
  const [first, last] = GAMES[game].tiles;
  const loads = new Map(); // pool address -> [instruction address, register]
  for (let a = 0x200; a + 2 <= bytes.length; a += 2) {
    const op = u16(bytes, a);
    if (op >>> 11 !== 9) continue;
    const at = ((a + 4) & ~3) + (op & 255) * 4;
    if (at + 4 > bytes.length) continue;
    (loads.get(at) || loads.set(at, []).get(at)).push([a, (op >> 8) & 7]);
  }
  const found = [];
  for (const [at, readers] of loads) {
    const word = u32(bytes, at), left = (word >>> 8) & 255, top = (word >>> 16) & 255, width = word >>> 24;
    if ((word & 255) !== 0 || width < 5 || width > 7 || left < 1 || left + width > 29 || top < 1 || top > 6) continue;
    if (readers.length !== 1) continue;
    const [from, reg] = readers[0];
    // Within a short run after the load: the word is stored straight into the
    // record, palette 15 is set and the base tile is built (58 + 255, or a literal).
    let stored = false, palette = false, base = false;
    for (let a = from + 2, n = 0; n < 48 && a + 2 <= bytes.length; a += 2, n++) {
      const op = u16(bytes, a);
      if (op === 0xbd10 || (op & 0xff00) === 0xbd00) break;
      if (op >>> 11 === 12 && (op & 7) === reg) stored = true; // str rX, [rN, #n]
      if (op >>> 11 === 18 && ((op >> 8) & 7) === reg) stored = true; // str rX, [sp, #n]
      if ((op & 0xf8ff) === 0x200f) palette = true;
      // 58 then add 255 on the same register, which the compiler may separate by
      // an unrelated instruction (real pokeemerald builds do).
      if ((op & 0xf8ff) === 0x203a)
        for (let k = 2; k <= 8; k += 2) if (u16(bytes, a + k) === (0x3000 | (((op >> 8) & 7) << 8) | 255)) base = 0x139 >= first && 0x139 <= last;
      if (op >>> 11 === 9) {
        const v = u32(bytes, ((a + 4) & ~3) + (op & 255) * 4) & 0xffff;
        if (v === (v & 0xfff) && v >= first && v <= last && v >= 0x100) base = true;
      }
    }
    if (!stored || !palette || !base) continue;
    found.push({ left, top, width, sites: { left: at + 1, top: at + 2, width: at + 3 } });
  }
  return found;
}

/** Emerald's twenty selectable window frames, or null. */
export function findWindowFrames(bytes) {
  const isPalette = (a) => {
    if (a + 32 > bytes.length || a & 1) return false;
    const seen = new Set();
    for (let i = 0; i < 32; i += 2) {
      if (bytes[a + i + 1] & 0x80) return false;
      seen.add(u16(bytes, a + i));
    }
    return seen.size >= 4;
  };
  const entry = (a) => {
    if (a < 0 || a + 8 > bytes.length) return null;
    const tiles = u32(bytes, a) - ROM, palette = u32(bytes, a + 4) - ROM;
    return tiles >= 0x200 && !(tiles & 3) && tiles + FRAME_BYTES <= bytes.length && palette >= 0x200 && isPalette(palette) ? { tiles, palette } : null;
  };
  // Tiles stored one after another, 9 tiles each, with or without their colours.
  const follows = (a, b) => b && b.tiles - a.tiles >= FRAME_BYTES && b.tiles - a.tiles <= FRAME_BYTES + 32;
  const tables = [];
  for (let at = 0x200; at + 8 <= bytes.length; at += 4) {
    const first = entry(at);
    if (!first) continue;
    const before = entry(at - 8);
    if (before && follows(before, first)) continue;
    const run = [first];
    for (let next = entry(at + 8); next && follows(run.at(-1), next); next = entry(at + run.length * 8)) run.push(next);
    if (run.length === 20) tables.push(run);
  }
  return tables.length === 1 ? tables[0] : null;
}

/** How many places have the shape of the start menu code. */
const allCalls = (bytes, game) => [...windowCalls(bytes, game), ...poolWordCalls(bytes, game)];
export const startMenuMatches = (bytes) => (gameOf(bytes) ? allCalls(bytes, gameOf(bytes)).length : 0);

const cache = new WeakMap();

/** Where the start menu lives, or null when it cannot be identified for certain. */
export function findStartMenu(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  const game = gameOf(bytes);
  let menu = null;
  if (game) {
    const calls = allCalls(bytes, game);
    if (calls.length === 1) menu = { game, window: calls[0], frames: game === "emerald" ? findWindowFrames(bytes) : null };
  }
  cache.set(bytes, menu);
  return menu;
}

const colourOf = (v) => "#" + [0, 5, 10].map((s) => Math.round((((v >> s) & 31) * 255) / 31).toString(16).padStart(2, "0")).join("");
const valueOf = (hex) => [1, 3, 5].reduce((v, i, c) => v | (Math.round((parseInt(hex.slice(i, i + 2), 16) * 31) / 255) << (c * 5)), 0);

export const frameColours = (bytes, frame) => Array.from({ length: 16 }, (_, i) => colourOf(u16(bytes, frame.palette + i * 2)));

/** A frame as the 24 x 24 sheet of nine tiles. */
export function framePixels(bytes, frame) {
  const out = new Uint8Array(24 * 24);
  for (let t = 0; t < 9; t++)
    for (let i = 0; i < 64; i++) {
      const v = bytes[frame.tiles + t * 32 + (i >> 1)];
      out[(((t / 3) | 0) * 8 + (i >> 3)) * 24 + (t % 3) * 8 + (i & 7)] = i & 1 ? v >> 4 : v & 15;
    }
  return out;
}

/** How far the window can go with the full menu still on screen. */
export function limits(menu) {
  const { game, window: w } = menu;
  return {
    left: [1, 29 - w.width],
    top: [1, Math.max(w.top, 19 - GAMES[game].tall)],
    // The menu's tiles are reserved for its current width.
    width: [Math.min(5, w.width), w.width],
  };
}

export const windowRect = (menu, edit) => ({ left: menu.window.left, top: menu.window.top, width: menu.window.width, ...edit?.window });

/** Keep a wanted position inside what the game can show. */
export function clampRect(menu, wanted) {
  const range = limits(menu), pick = (v, [lo, hi]) => Math.max(lo, Math.min(hi, Math.round(v) || lo));
  const width = pick(wanted.width, range.width);
  return { left: pick(wanted.left, [1, 29 - width]), top: pick(wanted.top, range.top), width };
}

export function validateStartMenuEdits(edit) {
  if (edit === undefined) return;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit)) throw Error("Invalid start menu edits.");
  const w = edit.window;
  if (w !== undefined && (!object(w) || !["left", "top", "width"].every((k) => Number.isInteger(w[k])) || w.left < 1 || w.top < 1 || w.top > 12 || w.width < 4 || w.left + w.width > 29))
    throw Error("The start menu is outside the screen.");
  if (edit.frames !== undefined) {
    if (!object(edit.frames)) throw Error("Invalid start menu colours.");
    for (const [i, p] of Object.entries(edit.frames))
      if (!/^(1?\d)$/.test(i) || !Array.isArray(p) || p.length !== 16 || !p.every((c) => /^#[0-9a-f]{6}$/i.test(c))) throw Error("Invalid start menu colours.");
  }
}

export const startMenuEditCount = (edit) => (edit ? (edit.window ? 1 : 0) + Object.keys(edit.frames || {}).length : 0);

/** Write saved start menu changes into a RomOutput. */
export function installStartMenu(output, source, edit) {
  if (!startMenuEditCount(edit)) return [];
  validateStartMenuEdits(edit);
  const menu = findStartMenu(source);
  if (!menu) throw Error("This ROM’s start menu could not be identified, so it was not changed.");
  const reports = [];
  if (edit.window) {
    const range = limits(menu), next = edit.window;
    for (const key of ["left", "top", "width"]) {
      if (next[key] === menu.window[key]) continue;
      const hi = key === "left" ? 29 - next.width : range[key][1];
      if (next[key] < range[key][0] || next[key] > hi) throw Error("That start menu position does not fit on this game’s screen.");
      const at = menu.window.sites[key];
      if (at === null) throw Error("This ROM builds the start menu in a way that cannot be changed safely.");
      // The low byte of a "put this number in a register" instruction.
      output.write(at, Uint8Array.of(next[key]));
    }
    reports.push("Start menu position");
  }
  for (const [i, colours] of Object.entries(edit.frames || {})) {
    const frame = menu.frames?.[+i];
    if (!frame) throw Error("This ROM’s window frames could not be identified.");
    const data = new Uint8Array(32);
    colours.forEach((c, n) => {
      const v = valueOf(c);
      data[n * 2] = v & 255;
      data[n * 2 + 1] = v >> 8;
    });
    output.write(frame.palette, data);
    reports.push(`Window frame ${+i + 1} colours`);
  }
  return reports;
}

/**
 * Draw the menu over `out` (240 x 160 RGBA). options: rect, items, frame
 * {pixels, colours, pad: white to paint inside a see-through border}, glyphs(text) -> {width, pixels:[x, y, shade]}.
 */
export function drawStartMenu(out, game, { rect, items, frame, glyphs, ink = "#636363", shadow = "#d6d6ce" }) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const put = (x, y, hex) => {
    if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) out.set([...rgb(hex), 255], (y * WIDTH + x) * 4);
  };
  const { tall, textTop, pitch } = GAMES[game];
  const pad = frame.pad || 0;
  for (let y = rect.top * 8 - pad; y < (rect.top + tall) * 8 + pad; y++)
    for (let x = rect.left * 8 - pad; x < (rect.left + rect.width) * 8 + pad; x++) put(x, y, "#ffffff");
  // The window plus one tile of frame on every side.
  for (let ty = -1; ty <= tall; ty++)
    for (let tx = -1; tx <= rect.width; tx++) {
      const column = tx < 0 ? 0 : tx === rect.width ? 2 : 1, row = ty < 0 ? 0 : ty === tall ? 2 : 1;
      const inside = column === 1 && row === 1;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const px = (rect.left + tx) * 8 + x, py = (rect.top + ty) * 8 + y;
          if (inside) put(px, py, "#ffffff");
          else {
            const v = frame.pixels[(row * 8 + y) * 24 + column * 8 + x];
            if (v) put(px, py, frame.colours[v]);
          }
        }
    }
  const text = (string, left, top) => {
    for (const [x, y, shade] of glyphs(string).pixels) if (left + x < (rect.left + rect.width) * 8) put(left + x, top + y, shade === 1 ? ink : shadow);
  };
  items.forEach((item, i) => {
    const y = rect.top * 8 + textTop + i * pitch;
    if (!i) text("▶", rect.left * 8, y);
    text(item, rect.left * 8 + 8, y);
  });
  return out;
}
