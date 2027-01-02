/* The game's own normal Latin font and standard window frame, read from an
 * attached pokefirered / pokeemerald style source tree for the Interface
 * designer preview. Nothing here is stored in the project or any export. */
import { sourceText } from "./source-archive.js";

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const FONT = "graphics/fonts/latin_normal.png";
const FRAMES = ["graphics/text_window/std.png", "graphics/text_window/1.png", "graphics/text_window/type1.png"];
const WIDTHS = /\b[gs]Font(?:2|Normal)LatinGlyphWidths\s*\[[^\]]*\]\s*=\s*\{([^}]*)\}/;
const LINE = /\[\s*FONT_NORMAL\s*\]\s*=\s*\{[^{}]*?\.maxLetterHeight\s*=\s*(\d+)[^{}]*?\.lineSpacing\s*=\s*(\d+)/;

// Palette indexed PNGs only: the colour index is what the game's tile data uses.
export async function readIndexedPNG(bytes) {
  const bad = () => Error("Use a non-interlaced indexed PNG.");
  if (!bytes || bytes.length < 33 || SIGNATURE.some((n, i) => bytes[i] !== n)) throw bad();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), data = [];
  let width = 0, height = 0, depth = 0, palette = null;
  for (let at = 8; at + 12 <= bytes.length; ) {
    const size = view.getUint32(at), type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (at + 12 + size > bytes.length) throw bad();
    const body = bytes.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") {
      width = view.getUint32(at + 8); height = view.getUint32(at + 12); depth = body[8];
      if (body[9] !== 3 || body[12] || ![1, 2, 4, 8].includes(depth) || width < 1 || height < 1 || width > 1024 || height > 8192 || width * height > 2097152) throw bad();
    } else if (type === "PLTE") palette = Array.from({ length: Math.floor(size / 3) }, (_, i) => "#" + [0, 1, 2].map((k) => body[i * 3 + k].toString(16).padStart(2, "0")).join(""));
    else if (type === "IDAT") data.push(body);
    else if (type === "IEND") break;
    at += 12 + size;
  }
  if (!width || !palette || !data.length) throw bad();
  const stride = Math.ceil((width * depth) / 8), expected = (stride + 1) * height;
  const reader = new Blob(data).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const raw = new Uint8Array(expected);
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (total + value.length > expected) { await reader.cancel(); throw bad(); }
    raw.set(value, total); total += value.length;
  }
  if (total !== expected) throw bad();
  const pixels = new Uint8Array(width * height);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], row = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    if (filter > 4) throw bad();
    for (let i = 0; i < stride; i++) {
      const a = i ? row[i - 1] : 0, b = previous[i], c = i ? previous[i - 1] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      row[i] += [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
    for (let x = 0; x < width; x++) pixels[y * width + x] = (row[(x * depth) >> 3] >> (8 - depth - ((x * depth) % 8))) & ((1 << depth) - 1);
    previous = row;
  }
  return { width, height, pixels, palette };
}

export function parseCharmap(text) {
  const map = new Map();
  for (const m of text.matchAll(/^'(\\'|[^'\\])'\s*=\s*([0-9A-Fa-f]{2})\s*(?:@.*)?$/gmu)) {
    const char = m[1] === "\\'" ? "'" : m[1];
    // The Latin block comes first, so the first mapping of a character wins.
    if (!map.has(char)) map.set(char, parseInt(m[2], 16));
  }
  return map;
}

async function readFont(files) {
  const png = files.get(FONT), charmapBytes = files.get("charmap.txt");
  if (!png || !charmapBytes) return null;
  let widths = null, lineHeight = 0;
  for (const [path, bytes] of files) {
    if (!/^src\/.*\.(?:c|h)$/.test(path)) continue;
    const text = sourceText(bytes);
    const table = !widths && text.match(WIDTHS);
    if (table) widths = (table[1].replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").match(/\d+/g) || []).map(Number);
    const line = !lineHeight && text.match(LINE);
    if (line) lineHeight = Number(line[1]) + Number(line[2]);
    if (widths && lineHeight) break;
  }
  const charmap = parseCharmap(sourceText(charmapBytes)), sheet = await readIndexedPNG(png);
  if (!widths?.length || !charmap.size || sheet.width !== 256 || sheet.height % 16) return null;
  return { sheet, widths, charmap, lineHeight: lineHeight >= 8 && lineHeight <= 32 ? lineHeight : 16 };
}

async function readFrame(files) {
  const path = FRAMES.find((p) => files.has(p));
  if (!path) return null;
  const sheet = await readIndexedPNG(files.get(path));
  // Nine 8 × 8 tiles in reading order: corners, edges and centre.
  return sheet.width % 8 === 0 && sheet.height % 8 === 0 && sheet.width * sheet.height === 576 ? { sheet, path } : null;
}

// Returns null when the source has neither graphic, so the preview stays as it was.
export async function readGameAssets(files) {
  if (!files) return null;
  const safe = (read) => read(files).catch(() => null);
  const [font, frame] = await Promise.all([safe(readFont), safe(readFrame)]);
  return font || frame ? { font, frame } : null;
}

// Pixel runs for one line of text: [x, y, colour index 1 (letter) or 2 (shadow)].
export function glyphPixels(font, text) {
  const out = [], { sheet, widths, charmap } = font, glyphs = (sheet.height / 16) * 16;
  let pen = 0;
  for (const char of text) {
    let code = charmap.get(char) ?? charmap.get("?") ?? 0;
    if (code >= glyphs || code >= widths.length) code = 0;
    const left = (code % 16) * 16, top = Math.floor(code / 16) * 16, width = Math.min(16, widths[code]);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < width; x++) {
        const index = sheet.pixels[(top + y) * sheet.width + left + x];
        if (index === 1 || index === 2) out.push([pen + x, y, index]);
      }
    pen += width;
  }
  return out;
}

// Where each of the nine frame tiles goes for a window of this size.
export function frameTiles(x, y, width, height) {
  const out = [], right = x + width - 8, bottom = y + height - 8;
  for (let dx = x + 8; dx < right; dx += 8) {
    out.push({ tile: 1, x: dx, y, w: Math.min(8, right - dx), h: 8 }, { tile: 7, x: dx, y: bottom, w: Math.min(8, right - dx), h: 8 });
  }
  for (let dy = y + 8; dy < bottom; dy += 8) {
    out.push({ tile: 3, x, y: dy, w: 8, h: Math.min(8, bottom - dy) }, { tile: 5, x: right, y: dy, w: 8, h: Math.min(8, bottom - dy) });
  }
  for (const [tile, cx, cy] of [[0, x, y], [2, right, y], [6, x, bottom], [8, right, bottom]]) out.push({ tile, x: cx, y: cy, w: 8, h: 8 });
  return out;
}

export function paintFrame(ctx, frame, x, y, width, height) {
  const { sheet } = frame, columns = sheet.width / 8;
  for (const part of frameTiles(x, y, width, height)) {
    const left = (part.tile % columns) * 8, top = Math.floor(part.tile / columns) * 8;
    for (let py = 0; py < part.h; py++)
      for (let px = 0; px < part.w; px++) {
        const index = sheet.pixels[(top + py) * sheet.width + left + px];
        if (!index) continue;
        ctx.fillStyle = sheet.palette[index];
        ctx.fillRect(part.x + px, part.y + py, 1, 1);
      }
  }
}
