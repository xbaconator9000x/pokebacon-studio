/* The opened ROM's own Options screen: where its text windows sit. Pure
 * functions; the editor is in options-screen-ui.js.
 *
 * The windows are rows of a small window table. It is found by its shape, and
 * nothing is written unless exactly one table in the ROM has that shape. The
 * frames around them are not in the table: the game draws those from its code
 * at fixed places, so they stay put when a window moves. */
import { gameOf } from "./start-menu.js";

export const WIDTH = 240, HEIGHT = 160;

// Places are in 8-pixel tiles, text offsets in pixels from a window's corner.
export const GAMES = {
  emerald: {
    name: "Emerald",
    parts: [["title", "Title text"], ["list", "Option list"]],
    frames: [[2, 1, 26, 2], [2, 5, 26, 14]],
    back: "#8c94ff", rowTop: 1, pitch: 16, values: 104, dim: [16, 56, 208, 98, 0.25],
  },
  firered: {
    name: "FireRed / LeafGreen",
    parts: [["title", "Title text"], ["list", "Option list"], ["help", "Button help bar"]],
    frames: [[2, 3, 26, 2], [2, 7, 26, 12]],
    back: "#000000", rowTop: 2, pitch: 13, values: 130, dim: [16, 71, 208, 83, 0.13],
  },
};

// Window rows are: layer, left, top, width, height, palette, first tile (2).
const row = (bytes, a) => ({ address: a, layer: bytes[a], left: bytes[a + 1], top: bytes[a + 2], width: bytes[a + 3], height: bytes[a + 4], palette: bytes[a + 5], base: bytes[a + 6] | (bytes[a + 7] << 8) });
const onScreen = (w) => w.width && w.height && w.left + w.width <= 30 && w.top + w.height <= 20;

/** Title window, list window, on FireRed the help bar, then the end marker. */
export function optionWindowMatches(bytes, game) {
  const rows = GAMES[game].parts.length, found = [];
  for (let a = 0x200; a + (rows + 1) * 8 <= bytes.length; a += 4) {
    // Cheap tests first: layers 1 and 0, palette 1 twice, then the table's end.
    if (bytes[a] !== 1 || bytes[a + 8] !== 0 || bytes[a + 5] !== 1 || bytes[a + 13] !== 1 || bytes[a + rows * 8] !== 0xff) continue;
    const title = row(bytes, a), list = row(bytes, a + 8);
    if (!onScreen(title) || !onScreen(list)) continue;
    if (title.height !== 2 || title.width < 20 || list.width !== title.width || list.height < 10 || list.height > 16) continue;
    // The list's tiles follow straight after the title's.
    if (list.base !== title.base + title.width * title.height) continue;
    const windows = { title, list };
    if (game === "firered") {
      const help = row(bytes, a + 16);
      if (!onScreen(help) || help.layer !== 2 || help.width !== 30 || help.height !== 2 || help.palette !== 15) continue;
      windows.help = help;
    }
    found.push(windows);
  }
  return found;
}

export function findOptionWindows(bytes, game) {
  const found = optionWindowMatches(bytes, game);
  return found.length === 1 ? found[0] : null;
}

const cache = new WeakMap();

/** The screen's windows, or null when they cannot be identified for certain. */
export function findOptionsScreen(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  const game = gameOf(bytes), windows = game ? findOptionWindows(bytes, game) : null;
  const screen = windows ? { game, windows } : null;
  cache.set(bytes, screen);
  return screen;
}

export function optionsRect(screen, edit, part) {
  const { left, top, width, height } = screen.windows[part];
  return { left, top, width, height, ...edit?.[part] };
}

/** Keep a wanted position with the whole window on screen. */
export function clampPosition(screen, part, wanted) {
  const { width, height } = screen.windows[part];
  const pick = (v, hi) => Math.max(0, Math.min(hi, Math.round(v) || 0));
  return { left: pick(wanted.left, 30 - width), top: pick(wanted.top, 20 - height) };
}

export function validateOptionsEdits(edit) {
  if (edit === undefined) return;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit)) throw Error("Invalid Options screen edits.");
  for (const [part, w] of Object.entries(edit))
    if (!GAMES.firered.parts.some(([id]) => id === part) || !object(w) || !Number.isInteger(w.left) || !Number.isInteger(w.top) || w.left < 0 || w.top < 0 || w.left > 29 || w.top > 19)
      throw Error("An Options window is outside the screen.");
}

export const optionsEditCount = (edit) => (edit ? Object.keys(edit).length : 0);

/** Write saved Options screen changes into a RomOutput. */
export function installOptionsScreen(output, source, edit) {
  if (!optionsEditCount(edit)) return [];
  validateOptionsEdits(edit);
  const screen = findOptionsScreen(source);
  if (!screen) throw Error("This ROM’s Options screen could not be identified, so it was not changed.");
  if (Object.keys(edit).some((part) => !screen.windows[part])) throw Error("This game’s Options screen has no button help bar.");
  const reports = [];
  for (const [part, label] of GAMES[screen.game].parts) {
    const next = edit[part], old = screen.windows[part];
    if (!next) continue;
    if (next.left + old.width > 30 || next.top + old.height > 20) throw Error(`That ${label.toLowerCase()} position does not fit on the screen.`);
    output.write(old.address + 1, Uint8Array.of(next.left, next.top));
    reports.push(`Options ${label.toLowerCase()} position`);
  }
  return reports;
}

// The stock rows with the choice a new game starts on.
const LABELS = ["TEXT SPEED", "BATTLE SCENE", "BATTLE STYLE", "SOUND", "BUTTON MODE", "FRAME", "CANCEL"];
const EMERALD_VALUES = [["SLOW", "MID", "FAST"], ["ON", "OFF"], ["SHIFT", "SET"], ["MONO", "STEREO"], ["NORMAL", "LR", "L=A"]];
const FIRERED_VALUES = ["MID", "ON", "SHIFT", "MONO", "HELP", "TYPE 1"];

/**
 * Draw the screen into `out` (240 x 160 RGBA). options: screen, edit, labels,
 * frame {pixels, colours, pad}, glyphs(text) -> {width, pixels:[x, y, shade]}.
 */
export function drawOptionsScreen(out, { screen, edit, labels = LABELS, frame, glyphs, ink = "#636363", shadow = "#d6d6ce", chosen = "#e60808", chosenShadow = "#ffbd73" }) {
  const g = GAMES[screen.game], emerald = screen.game === "emerald";
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const fill = (x, y, w, h, hex) => {
    const colour = [...rgb(hex), 255];
    for (let py = Math.max(0, y); py < Math.min(HEIGHT, y + h); py++)
      for (let px = Math.max(0, x); px < Math.min(WIDTH, x + w); px++) out.set(colour, (py * WIDTH + px) * 4);
  };
  fill(0, 0, WIDTH, HEIGHT, g.back);
  // The frames never move.
  const pad = frame.pad || 0;
  for (const [left, top, width, height] of g.frames) {
    fill(left * 8 - pad, top * 8 - pad, width * 8 + pad * 2, height * 8 + pad * 2, "#ffffff");
    for (let ty = -1; ty <= height; ty++)
      for (let tx = -1; tx <= width; tx++) {
        const column = tx < 0 ? 0 : tx === width ? 2 : 1, line = ty < 0 ? 0 : ty === height ? 2 : 1;
        if (column === 1 && line === 1) continue;
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const v = frame.pixels[(line * 8 + y) * 24 + column * 8 + x];
            if (v) fill((left + tx) * 8 + x, (top + ty) * 8 + y, 1, 1, frame.colours[v]);
          }
      }
  }
  // Each window paints over what is under it and cuts its text off at its edge.
  const open = (part, colour) => {
    const r = optionsRect(screen, edit, part), x = r.left * 8, y = r.top * 8, right = x + r.width * 8, bottom = y + r.height * 8;
    fill(x, y, right - x, bottom - y, colour);
    return {
      width: right - x,
      print(string, dx, dy, face = ink, under = shadow) {
        for (const [px, py, shade] of glyphs(string).pixels) {
          const sx = x + dx + px, sy = y + dy + py;
          if (sx >= x && sy >= y && sx < right && sy < bottom) fill(sx, sy, 1, 1, shade === 1 ? face : under);
        }
      },
    };
  };
  open("title", "#ffffff").print("OPTION", 8, 1);
  const list = open("list", "#ffffff");
  labels.forEach((label, i) => {
    const y = g.rowTop + i * g.pitch;
    list.print(label, 8, y);
    if (emerald && EMERALD_VALUES[i]) {
      const choices = EMERALD_VALUES[i], last = choices.length - 1, pick = i === 0 ? 1 : 0;
      choices.forEach((value, j) => {
        const x = j === 0 ? g.values : j === last ? 198 - glyphs(value).width : i === 0 ? 142 : 152;
        list.print(value, x, y, ...(j === pick ? [chosen, chosenShadow] : [ink, shadow]));
      });
    } else if (emerald && i === 5) {
      list.print("TYPE", g.values, y);
      list.print("1", g.values + glyphs("TYPE").width, y, chosen, chosenShadow);
    } else if (!emerald && FIRERED_VALUES[i]) list.print(FIRERED_VALUES[i], g.values, y, chosen, chosenShadow);
  });
  if (screen.windows.help) {
    const help = open("help", "#007bc6"), text = "+PICK +SWITCH AB CANCEL";
    help.print(text, help.width - 12 - glyphs(text).width, 1, "#ffffff", ink);
  }
  // The game darkens every row but the selected one, at a fixed place.
  const [dx, dy, dw, dh, alpha] = g.dim;
  for (let y = dy; y < dy + dh; y++)
    for (let x = dx; x < dx + dw; x++)
      [16, 24, 40].forEach((value, c) => {
        const at = (y * WIDTH + x) * 4 + c;
        out[at] = out[at] * (1 - alpha) + value * alpha;
      });
  return out;
}
