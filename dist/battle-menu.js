/* The opened ROM's own battle menu: where its text windows sit. Pure functions;
 * the editor is in battle-menu-ui.js.
 *
 * The windows are rows of the battle window table. It is found by its shape, and
 * nothing is written unless the match is certain. The panel, its frames and the
 * selection arrow are drawn from other data at fixed places, so they stay put
 * when a window moves. Health box pictures are edited in health-boxes.js, and the
 * panel and arrow pictures in battle-panel.js. */
import { gameOf } from "./start-menu.js";
import { arrowPixels, drawPanel, panelPalette } from "./battle-panel.js";

export const WIDTH = 240, HEIGHT = 160;
export const GAMES = { emerald: { name: "Emerald" }, firered: { name: "FireRed / LeafGreen" } };

// id, label, view it shows in, rows of the table it moves.
export const PARTS = [
  ["message", "Battle message", "message", [0]],
  ["prompt", "“What will … do?”", "action", [1]],
  ["actions", "Fight, Bag, Pokémon, Run", "action", [2]],
  ["moves", "Move names", "moves", [3, 4, 5, 6]],
  ["pp", "PP label", "moves", [7]],
  ["ppLeft", "PP numbers", "moves", [9]],
  ["type", "Move type", "moves", [10]],
];
export const VIEWS = [["action", "Action menu"], ["moves", "Move menu"], ["message", "Message"]];

// The battle layer is taller than the screen: the game scrolls down to the
// action menu (20 tiles) and again to the move menu (40 tiles).
const SCROLL = { message: 0, action: 20, moves: 40 };

// Standard letter and shadow places, in the panel's first colour set, for the
// message and prompt windows. Assumed from the standard game, not read from the ROM.
const MESSAGE_INK = 1, MESSAGE_SHADOW = 6;

/**
 * The message and prompt lettering as [letter, shadow] in the ROM's own colours,
 * or null when there is no panel, a window uses another colour set, or the
 * letters would be the same colour as the window behind them.
 */
export function messageInks(screen, art) {
  if (!art || [0, 1].some((i) => screen.tables[0][i].palette !== 0)) return null;
  const colours = panelPalette(art.panel, art.edit);
  return colours[MESSAGE_INK] === colours[15] ? null : [colours[MESSAGE_INK], colours[MESSAGE_SHADOW]];
}

// Window rows are: layer, left, top, width, height, palette, first tile (2).
const row = (bytes, a) => ({ address: a, layer: bytes[a], left: bytes[a + 1], top: bytes[a + 2], width: bytes[a + 3], height: bytes[a + 4], palette: bytes[a + 5], base: bytes[a + 6] | (bytes[a + 7] << 8) });

/**
 * The rows of a table starting at `a`, or null if it has another shape. Only
 * facts that moving a window cannot change are tested, apart from each window
 * staying on its own screen of the layer, so an edited ROM is still recognised.
 */
function tableAt(bytes, a) {
  const rows = Array.from({ length: 11 }, (_, i) => row(bytes, a + i * 8));
  const [message, prompt, actions, m1, m2, m3, m4, pp, , ppLeft, type] = rows;
  const is = (w, view, height, narrowest, widest) =>
    w.layer === 0 && w.height === height && w.width >= narrowest && w.width <= widest && w.left + w.width <= 30 && w.top >= SCROLL[view] && w.top + height <= SCROLL[view] + 20;
  if (!is(message, "message", 4, 20, 30) || !is(prompt, "action", 4, 8, 16) || !is(actions, "action", 4, 10, 14)) return null;
  const names = [m1, m2, m3, m4];
  if (names.some((w, i) => !is(w, "moves", 2, 6, 12) || w.width !== m1.width || w.base !== m1.base + i * m1.width * 2)) return null;
  if (m2.top !== m1.top || m3.top !== m1.top + 2 || m4.top !== m3.top || m3.left !== m1.left || m4.left !== m2.left || m2.left < m1.left + m1.width) return null;
  if (!is(pp, "moves", 2, 2, 8) || !is(ppLeft, "moves", 2, 2, 8) || !is(type, "moves", 2, 6, 10)) return null;
  return rows;
}

export function findBattleTables(bytes) {
  const found = [];
  for (let a = 0x200; a + 88 <= bytes.length; a += 4) {
    // Cheap tests first.
    if (bytes[a] !== 0 || bytes[a + 4] !== 4 || bytes[a + 12] !== 4 || bytes[a + 20] !== 4 || bytes[a + 10] < 20 || bytes[a + 18] < 20) continue;
    const rows = tableAt(bytes, a);
    if (rows) found.push(rows);
  }
  return found;
}

// A part's box in screen tiles, covering every row it moves.
function box(rows, [, , view, indexes]) {
  const list = indexes.map((i) => rows[i]);
  const left = Math.min(...list.map((w) => w.left)), top = Math.min(...list.map((w) => w.top));
  return {
    left,
    top: top - SCROLL[view],
    width: Math.max(...list.map((w) => w.left + w.width)) - left,
    height: Math.max(...list.map((w) => w.top + w.height)) - top,
  };
}

const cache = new WeakMap();

/**
 * The screen's windows, or null when they cannot be identified for certain.
 * Emerald keeps a second copy of the table for the Battle Arena; two matches are
 * accepted there only when every editable window sits in the same place.
 */
export function findBattleMenu(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  const game = gameOf(bytes), tables = game ? findBattleTables(bytes) : [];
  const same = (a, b) => PARTS.every(([, , , indexes]) => indexes.every((i) => ["left", "top", "width", "height"].every((k) => a[i][k] === b[i][k])));
  const sure = tables.length === 1 || (game === "emerald" && tables.length === 2 && same(tables[0], tables[1]));
  const screen = sure ? { game, tables, windows: Object.fromEntries(PARTS.map((p) => [p[0], box(tables[0], p)])) } : null;
  cache.set(bytes, screen);
  return screen;
}

export function battleRect(screen, edit, part) {
  return { ...screen.windows[part], ...edit?.[part] };
}

/** Keep a wanted position with the whole window on screen. */
export function clampPosition(screen, part, wanted) {
  const { width, height } = screen.windows[part];
  const pick = (v, hi) => Math.max(0, Math.min(hi, Math.round(v) || 0));
  return { left: pick(wanted.left, 30 - width), top: pick(wanted.top, 20 - height) };
}

export function validateBattleMenuEdits(edit) {
  if (edit === undefined) return;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit)) throw Error("Invalid battle menu edits.");
  for (const [part, w] of Object.entries(edit))
    if (!PARTS.some(([id]) => id === part) || !object(w) || !Number.isInteger(w.left) || !Number.isInteger(w.top) || w.left < 0 || w.top < 0 || w.left > 29 || w.top > 19)
      throw Error("A battle menu window is outside the screen.");
}

export const battleMenuEditCount = (edit) => (edit ? Object.keys(edit).length : 0);

/** Write saved battle menu changes into a RomOutput. */
export function installBattleMenu(output, source, edit) {
  if (!battleMenuEditCount(edit)) return [];
  validateBattleMenuEdits(edit);
  const screen = findBattleMenu(source);
  if (!screen) throw Error("This ROM’s battle menu could not be identified, so it was not changed.");
  const reports = [];
  for (const [part, label, , indexes] of PARTS) {
    const next = edit[part], old = screen.windows[part];
    if (!next) continue;
    if (next.left + old.width > 30 || next.top + old.height > 20) throw Error(`That ${label} position does not fit on the screen.`);
    for (const rows of screen.tables)
      for (const i of indexes) {
        const w = rows[i];
        output.write(w.address + 1, Uint8Array.of(w.left + next.left - old.left, w.top + next.top - old.top));
      }
    reports.push(`Battle menu ${label} position`);
  }
  return reports;
}

// Top left corner of the standard single battle health boxes (pixels).
const BOX_PLACES = { foe: [14, 17], player: [136, 75] };
// Where the standard game draws its frames (pixels) and selection arrows. Fixed.
const BOXES = {
  action: [[121, 113, 118, 46]],
  moves: [[1, 113, 158, 46], [161, 113, 78, 46]],
  message: [],
};
const ARROWS = { action: [128, 121], moves: [8, 121], message: null };

/**
 * Draw one view into `out` (240 x 160 RGBA). options: screen, edit, view,
 * glyphs(text) -> {width, pixels:[x, y, shade]}, boxes (the ROM's own health
 * boxes: {foe, player} each {width, pixels, palette}), art (the ROM's own panel:
 * {panel, edit}). The scene is a stand-in, and so are the health boxes, panel and
 * arrow when none are given.
 */
export function drawBattleMenu(out, { screen, edit, view = "action", glyphs, boxes, art }) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const fill = (x, y, w, h, hex) => {
    const colour = [...rgb(hex), 255];
    for (let py = Math.max(0, y); py < Math.min(HEIGHT, y + h); py++)
      for (let px = Math.max(0, x); px < Math.min(WIDTH, x + w); px++) out.set(colour, (py * WIDTH + px) * 4);
  };
  const framed = (x, y, w, h, inside, edge) => {
    fill(x, y, w, h, edge);
    fill(x + 2, y + 2, w - 4, h - 4, inside);
  };
  // The game fills the message and prompt windows with the panel's last colour.
  const panel = art ? panelPalette(art.panel, art.edit)[15] : "#306870";
  fill(0, 0, WIDTH, HEIGHT, "#d8e8c8");
  if (!boxes) {
    framed(13, 16, 100, 28, "#f8f8d8", "#405048");
    framed(126, 74, 106, 36, "#f8f8d8", "#405048");
  }
  framed(152, 24, 48, 40, "#b0b8c0", "#586068");
  framed(40, 64, 56, 48, "#88b0a0", "#486860");
  if (boxes)
    for (const [name, at] of Object.entries(BOX_PLACES)) {
      const { width, pixels, palette } = boxes[name];
      // Placed by the first drawn pixel, where the standard box's corner sits.
      let left = width, top = pixels.length / width;
      pixels.forEach((v, i) => {
        if (v) (left = Math.min(left, i % width)), (top = Math.min(top, (i / width) | 0));
      });
      pixels.forEach((v, i) => {
        if (v) fill(at[0] + (i % width) - left, at[1] + ((i / width) | 0) - top, 1, 1, palette[v]);
      });
    }
  if (art) drawPanel(out, art.panel, art.edit, view, 112);
  else {
    fill(0, 112, WIDTH, 48, "#283038");
    framed(0, 113, WIDTH, 46, panel, "#c8a850");
    for (const [x, y, w, h] of BOXES[view]) framed(x, y, w, h, "#ffffff", "#706880");
  }
  const inks = messageInks(screen, art) || ["#ffffff", "#303038"];
  // Each window paints over what is under it and cuts its text off at its edge.
  const open = (part, colour) => {
    const r = battleRect(screen, edit, part), x = r.left * 8, y = r.top * 8, right = x + r.width * 8, bottom = y + r.height * 8;
    fill(x, y, right - x, bottom - y, colour);
    const dark = part !== "message" && part !== "prompt";
    return (string, dx, dy) => {
      for (const [px, py, shade] of glyphs(string).pixels) {
        const sx = x + dx + px, sy = y + dy + py;
        if (sx >= x && sy >= y && sx < right && sy < bottom) fill(sx, sy, 1, 1, (dark ? ["#484848", "#d0d0c8"] : inks)[shade === 1 ? 0 : 1]);
      }
    };
  };
  if (view === "message") open("message", panel)("A wild PIDGEY appeared!", 0, 1);
  if (view === "action") {
    const prompt = open("prompt", panel);
    prompt("What will", 1, 1);
    prompt("BULBASAUR do?", 1, 17);
    const actions = open("actions", "#ffffff");
    ["FIGHT", "BAG", "POKéMON", "RUN"].forEach((label, i) => actions(label, i % 2 ? 56 : 0, i < 2 ? 1 : 17));
  }
  if (view === "moves") {
    // The four names move as one block and keep their places inside it.
    const block = battleRect(screen, edit, "moves"), old = screen.windows.moves, rows = screen.tables[0];
    ["TACKLE", "GROWL", "LEECH SEED", "VINE WHIP"].forEach((name, i) => {
      const w = rows[3 + i];
      const x = (block.left + w.left - old.left) * 8, y = (block.top + w.top - 40 - old.top) * 8;
      fill(x, y, w.width * 8, w.height * 8, "#ffffff");
      for (const [px, py, shade] of glyphs(name).pixels)
        if (px < w.width * 8 && py < w.height * 8) fill(x + px, y + py + 1, 1, 1, shade === 1 ? "#484848" : "#d0d0c8");
    });
    open("pp", "#ffffff")("PP", 0, 1);
    open("ppLeft", "#ffffff")("35/35", 0, 1);
    open("type", "#ffffff")("TYPE/NORMAL", 0, 1);
  }
  const arrow = ARROWS[view];
  if (arrow && art) {
    const colours = panelPalette(art.panel, art.edit);
    arrowPixels(art.panel, art.edit).forEach((v, i) => {
      if (v) fill(arrow[0] + (i % 8), arrow[1] - 1 + (i >> 3), 1, 1, colours[v]);
    });
  } else if (arrow) for (let i = 0; i < 9; i++) fill(arrow[0] + 1, arrow[1] + 2 + i, 5 - Math.abs(4 - i), 1, "#383838");
  return out;
}
