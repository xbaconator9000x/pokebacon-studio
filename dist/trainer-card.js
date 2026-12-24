/* The opened ROM's own Trainer Card: where its text window and trainer picture
 * window sit. Pure functions; the editor is in trainer-card-ui.js.
 *
 * Both are rows of a small window table. It is found by its shape, and nothing
 * is written unless exactly one table in the ROM has that shape. */
import { gameOf } from "./start-menu.js";
import { validateBadgeEdits, badgeEditCount, installBadgeArt } from "./trainer-badges.js";

export const WIDTH = 240, HEIGHT = 160;
export const PARTS = [["text", "Card text"], ["picture", "Trainer picture"]];

// Where each game prints on the card, in pixels from the text window's corner,
// and where the picture shows inside its window. Measured at the stock places.
export const GAMES = {
  emerald: { name: "Emerald", title: [26, 18], id: [139, 9], nameAt: [16, 33], rows: [57, 73, 89], left: 16, right: 127, picture: [0, 4] },
  firered: { name: "FireRed / LeafGreen", title: [16, 17], id: [142, 10], nameAt: [20, 30], rows: [56, 72, 88], left: 20, right: 135, picture: [10, 8] },
};

// Window rows are: layer, left, top, width, height, palette, first tile (2).
const row = (bytes, a) => ({ address: a, layer: bytes[a], left: bytes[a + 1], top: bytes[a + 2], width: bytes[a + 3], height: bytes[a + 4], palette: bytes[a + 5] });
const onScreen = (w) => w.width && w.height && w.left + w.width <= 30 && w.top + w.height <= 20;

/** Message window, card text window, trainer picture window, end marker. */
export function cardWindowMatches(bytes) {
  const found = [];
  for (let a = 0x200; a + 32 <= bytes.length; a += 4) {
    // Cheap tests first: palettes 15, 15 and 8, then the end of the table.
    if (bytes[a + 5] !== 15 || bytes[a + 13] !== 15 || bytes[a + 21] !== 8 || bytes[a + 24] !== 0xff) continue;
    const message = row(bytes, a), text = row(bytes, a + 8), picture = row(bytes, a + 16);
    if (![message, text, picture].every(onScreen)) continue;
    if (message.layer > 1 || message.height !== 4 || message.width < 24 || message.top < 13) continue;
    if (text.layer !== 1 || text.width < 26 || text.height < 17) continue;
    if (picture.layer !== 3 || picture.width < 8 || picture.width > 11 || picture.height < 8 || picture.height > 12) continue;
    found.push({ text, picture });
  }
  return found;
}

export function findCardWindows(bytes) {
  const found = cardWindowMatches(bytes);
  return found.length === 1 ? found[0] : null;
}

const cache = new WeakMap();

/** The card's windows, or null when they cannot be identified for certain. */
export function findTrainerCard(bytes) {
  if (cache.has(bytes)) return cache.get(bytes);
  const game = gameOf(bytes), windows = game ? findCardWindows(bytes) : null;
  const card = windows ? { game, windows } : null;
  cache.set(bytes, card);
  return card;
}

export function cardRect(card, edit, part) {
  const { left, top, width, height } = card.windows[part];
  return { left, top, width, height, ...edit?.[part] };
}

/** Keep a wanted position with the whole window on screen. */
export function clampPosition(card, part, wanted) {
  const { width, height } = card.windows[part];
  const pick = (v, hi) => Math.max(0, Math.min(hi, Math.round(v) || 0));
  return { left: pick(wanted.left, 30 - width), top: pick(wanted.top, 20 - height) };
}

export function validateTrainerCardEdits(edit) {
  if (edit === undefined) return;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (!object(edit)) throw Error("Invalid Trainer Card edits.");
  for (const [part, w] of Object.entries(edit)) {
    if (part === "badges") { validateBadgeEdits(w); continue; }
    if (!PARTS.some(([id]) => id === part) || !object(w) || !Number.isInteger(w.left) || !Number.isInteger(w.top) || w.left < 0 || w.top < 0 || w.left > 29 || w.top > 19)
      throw Error("A Trainer Card window is outside the screen.");
  }
}

export const trainerCardEditCount = (edit) => (edit ? Object.keys(edit).filter(k=>k!=="badges").length + badgeEditCount(edit.badges) : 0);

/** Write saved Trainer Card changes into a RomOutput. */
export function installTrainerCard(output, source, edit) {
  if (!trainerCardEditCount(edit)) return [];
  validateTrainerCardEdits(edit);
  const card = findTrainerCard(source);
  if (!card && PARTS.some(([id])=>edit[id])) throw Error("This ROM’s Trainer Card windows could not be identified, so they were not changed.");
  const reports = [];
  for (const [part, label] of PARTS) {
    const next = edit[part], old = card?.windows[part];
    if (!next) continue;
    if (next.left + old.width > 30 || next.top + old.height > 20) throw Error(`That ${label.toLowerCase()} position does not fit on the screen.`);
    output.write(old.address + 1, Uint8Array.of(next.left, next.top));
    reports.push(`Trainer Card ${label.toLowerCase()} position`);
  }
  reports.push(...installBadgeArt(output, source, edit.badges));
  return reports;
}

/**
 * Draw the card into `out` (240 x 160 RGBA). The card itself is a stand-in; the
 * words and picture follow the two windows. options: card, edit, glyphs.
 */
export function drawTrainerCard(out, { card, edit, glyphs, ink = "#636363", shadow = "#d6d6ce" }) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const fill = (x, y, w, h, hex) => {
    const colour = [...rgb(hex), 255];
    for (let py = Math.max(0, y); py < Math.min(HEIGHT, y + h); py++)
      for (let px = Math.max(0, x); px < Math.min(WIDTH, x + w); px++) out.set(colour, (py * WIDTH + px) * 4);
  };
  const g = GAMES[card.game], emerald = card.game === "emerald";
  fill(0, 0, WIDTH, HEIGHT, "#506878");
  fill(6, 6, 228, 148, "#d8e8e0");
  fill(10, 14, 220, 18, emerald ? "#f8f8f8" : "#487890");
  // Text is cut off at the edge of its window, as in the game.
  const print = (string, x, y, clip, colour = ink) => {
    for (const [px, py, shade] of glyphs(string).pixels) {
      const sx = x + px, sy = y + py;
      if (!clip || (sx >= clip[0] && sy >= clip[1] && sx < clip[2] && sy < clip[3])) fill(sx, sy, 1, 1, shade === 1 ? colour : shadow);
    }
  };
  // The heading is part of the card's artwork, so it never moves.
  print("TRAINER CARD", ...g.title, null, emerald ? ink : "#ffffff");
  const text = cardRect(card, edit, "text"), x = text.left * 8, y = text.top * 8;
  const clip = [x, y, x + text.width * 8, y + text.height * 8];
  print("IDNo.00001", x + g.id[0], y + g.id[1], clip);
  print("NAME: WADE", x + g.nameAt[0], y + g.nameAt[1], clip);
  [["MONEY", "₽3000"], ["POKéDEX", "12"], ["TIME", "1:05"]].forEach(([label, value], i) => {
    print(label, x + g.left, y + g.rows[i], clip);
    print(value, x + g.right - glyphs(value).width, y + g.rows[i], clip);
  });
  const picture = cardRect(card, edit, "picture"), px = picture.left * 8 + g.picture[0], py = picture.top * 8 + g.picture[1];
  // A plain figure where the player's picture goes.
  fill(px + 22, py + 8, 20, 20, "#78889c");
  fill(px + 14, py + 30, 36, 34, "#78889c");
  return out;
}
