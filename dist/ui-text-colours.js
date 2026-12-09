/* The letter and shadow colours the game screens print with, for previews.
 *
 * STANDARD holds the usual FireRed and Emerald values. When the opened ROM (or
 * attached source) has palettes laid out like the standard text palette and they
 * all agree, those are used instead, so a recoloured build previews as itself.
 * No palette has a verified address yet. Nothing here is stored or written. */
import { gameOf } from "./start-menu.js";
import { sourceText } from "./source-archive.js";

export const STANDARD = Object.freeze({ ink: "#636363", shadow: "#d6d6ce", red: "#e60808", redShadow: "#ffbd73", white: "#ffffff" });
// Battle windows have a palette of their own, so the ROM's text palette does not apply.
const BATTLE = { ink: ["#484848", "#d0d0c8"], paper: ["#ffffff", "#303038"] };

const channels = (v) => [v & 31, (v >> 5) & 31, (v >> 10) & 31];
const hex = (v) => "#" + channels(v).map((c) => Math.round((c * 255) / 31).toString(16).padStart(2, "0")).join("");
const grey = ([r, g, b], low, high) => Math.min(r, g, b) >= low && Math.max(r, g, b) <= high && Math.max(r, g, b) - Math.min(r, g, b) <= 3;

/* Entries 1 to 9 of the text palette: white, dark grey, light grey, red, light
 * red, green, light green, blue, light blue. `at(i)` is entry i as 15-bit. */
function textPalette(at) {
  if (!grey(channels(at(1)), 29, 31) || !grey(channels(at(2)), 8, 16) || !grey(channels(at(3)), 22, 28)) return null;
  const [r, g, b] = channels(at(4));
  if (r < 22 || g > 8 || b > 8) return null;
  const light = channels(at(5));
  if (light[0] < 28 || light[1] < 12 || light[1] > 28 || light[2] > 28) return null;
  const green = channels(at(6)), blue = channels(at(8));
  if (green[1] <= green[0] || green[1] <= green[2] || blue[2] <= blue[0] || blue[2] <= blue[1]) return null;
  return { ink: hex(at(2)), shadow: hex(at(3)), red: hex(at(4)), redShadow: hex(at(5)), white: hex(at(1)) };
}

// One answer, or none when the palettes found disagree.
const agreed = (found) => {
  const kinds = new Map(found.map((c) => [Object.values(c).join(), c]));
  return kinds.size === 1 ? [...kinds.values()][0] : null;
};

const cache = new WeakMap();

export function findTextColours(bytes) {
  if (!bytes) return null;
  if (!cache.has(bytes)) {
    const found = [];
    if (gameOf(bytes))
      for (let a = 0x200; a + 32 <= bytes.length; a += 2) {
        // White in the second place rules nearly everything out at once.
        if (bytes[a + 3] < 0x73 || bytes[a + 3] > 0x7f) continue;
        const colours = textPalette((i) => (bytes[a + i * 2] | (bytes[a + i * 2 + 1] << 8)) & 0x7fff);
        if (colours) found.push(colours);
      }
    cache.set(bytes, agreed(found));
  }
  return cache.get(bytes);
}

export function sourceTextColours(files) {
  const found = [];
  for (const [path, bytes] of files || []) {
    if (!/^graphics\/(?:text_window|interface)\/[^/]+\.pal$/.test(path)) continue;
    const lines = sourceText(bytes).trim().split(/\r?\n/);
    if (lines[0] !== "JASC-PAL" || lines.length < 19) continue;
    const values = lines.slice(3, 19).map((line) => line.trim().split(/\s+/).reduce((v, n, c) => v | ((Number(n) >> 3) << (c * 5)), 0));
    const colours = textPalette((i) => values[i]);
    if (colours) found.push(colours);
  }
  return agreed(found);
}

/**
 * What a game screen's preview paints with, by theme colour name:
 * {text: {name: [letter, shadow]}, fill: {name: colour}}. A theme colour the
 * user has changed is left alone. Null for screens that are not game screens.
 */
export function previewInks(scene, theme, defaults, found) {
  if (!scene) return null;
  const c = found || STANDARD, battle = /^battle/.test(scene);
  const all = battle
    ? { ink: BATTLE.ink, danger: [c.red, c.redShadow], paper: BATTLE.paper }
    : { ink: [c.ink, c.shadow], danger: [c.red, c.redShadow], paper: [c.white, c.ink] };
  const keep = ([name]) => theme[name] === defaults[name];
  return { text: Object.fromEntries(Object.entries(all).filter(keep)), fill: Object.fromEntries(Object.entries({ paper: c.white }).filter(keep)) };
}
