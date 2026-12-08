/* The game's normal font and, on Emerald, its first window frame, read straight
 * from the opened ROM for the Interface designer preview when no source is
 * attached. Same shape as ui-game-assets.js. Nothing here is stored in the
 * project or any export.
 *
 * Neither is at a fixed address here: each is found by its shape, and anything
 * that does not match is left as a stand-in. */
import { findGameFonts, glyphCode } from "./bag-screen.js";
import { gameOf, findWindowFrames, framePixels, frameColours } from "./start-menu.js";

const GLYPHS = 0x200;
// The normal font's capital A is 6 wide and starts on row 3. Ink, counting the
// shadow, ends on row 12 or, in the shorter cut, row 11.
const normal = (fonts) => [13, 12].map((bottom) => fonts.find((f) => f.width === 6 && f.top === 3 && f.bottom === bottom)).find(Boolean);
// Characters the Bag screen's table has no use for, from the games' character map.
const MORE = { ":": 0xf0, "(": 0x5c, ")": 0x5d, "+": 0x2e, "=": 0x35, ";": 0x36, "%": 0x5b, "…": 0xb0, "“": 0xb1, "”": 0xb2, "‘": 0xb3, "♂": 0xb5, "♀": 0xb6, "¥": 0xb7, "₽": 0xb7 };
const CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789é!?.-’'×,/&▶";
const CHARMAP = new Map([...[...CHARS].map((c) => [c, glyphCode(c)]), ...Object.entries(MORE)]);

function readFont(bytes) {
  // The width table comes before the glyphs in some builds and after in others.
  for (const glyphsAt of [GLYPHS, -0x200 * 64]) {
    const font = normal(findGameFonts(bytes, glyphsAt));
    if (!font) continue;
    const sheet = { width: 256, height: 512, pixels: new Uint8Array(256 * 512) };
    for (let glyph = 0; glyph < 0x200; glyph++) {
      const left = (glyph % 16) * 16, top = (glyph >> 4) * 16;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          // Each 8 x 8 quarter is eight 16-bit rows, two bits to a pixel.
          const at = font.address + glyphsAt + glyph * 64 + (y >> 3) * 32 + (x >> 3) * 16 + (y & 7) * 2;
          sheet.pixels[(top + y) * 256 + left + x] = ((bytes[at] | (bytes[at + 1] << 8)) >>> (14 - 2 * (x & 7))) & 3;
        }
    }
    // No line height: the preview keeps the spacing of the screen being drawn.
    return { sheet, widths: Array.from(bytes.subarray(font.address, font.address + 0x200)), charmap: CHARMAP, lineHeight: 0 };
  }
  return null;
}

const cache = new WeakMap();

function search(bytes) {
  if (!cache.has(bytes)) {
    const game = gameOf(bytes);
    cache.set(bytes, game && { game, font: readFont(bytes), frame: game === "emerald" ? findWindowFrames(bytes)?.[0] : null });
  }
  return cache.get(bytes);
}

/**
 * {font, frame} from the ROM, each null when not identified, or null when
 * neither is. `colours` replaces the frame's own, for a recolour saved in the
 * project.
 */
export function readRomAssets(bytes, colours) {
  const found = bytes && search(bytes);
  if (!found || (!found.font && !found.frame)) return null;
  const frame = found.frame && { sheet: { width: 24, height: 24, pixels: framePixels(bytes, found.frame), palette: colours || frameColours(bytes, found.frame) } };
  return { font: found.font, frame: frame || null };
}
