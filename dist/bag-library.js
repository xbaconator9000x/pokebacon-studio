/* A small library of Bag pictures taken from ROMs the person opened themselves.
 * Nothing from any game ships with the app: the pictures are read from the person's own
 * ROM, kept in this browser, and can then be used as a starting point in any other ROM. */
import { findBagArt, readBagSheet, FRAME_PIXELS } from "./bag-art.js";

const KEY = "pokebacon.bagLibrary.v1", LIMIT = 8;

// 4096 palette indexes (0 to 15) packed two per byte, as base64.
export function packFrame(pixels) {
  const out = new Uint8Array(FRAME_PIXELS / 2);
  for (let i = 0; i < out.length; i++) out[i] = (pixels[i * 2] & 15) | ((pixels[i * 2 + 1] & 15) << 4);
  let text = "";
  for (let i = 0; i < out.length; i += 0x400) text += String.fromCharCode(...out.subarray(i, i + 0x400));
  return btoa(text);
}
export function unpackFrame(text) {
  const raw = atob(text);
  if (raw.length !== FRAME_PIXELS / 2) throw Error("A saved Bag picture is damaged.");
  const out = new Array(FRAME_PIXELS);
  for (let i = 0; i < raw.length; i++) {
    const v = raw.charCodeAt(i);
    out[i * 2] = v & 15;
    out[i * 2 + 1] = v >> 4;
  }
  return out;
}

/** Everything a later ROM needs from this ROM's Bag: pictures, colours and pocket order. */
export function bagFromROM(bytes, label) {
  const sheets = findBagArt(bytes);
  if (!sheets.length) throw Error("No Bag pictures were found in this ROM.");
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    label: String(label || "Bag").slice(0, 40),
    sheets: sheets.map((sheet) => {
      const { frames, palette } = readBagSheet(bytes, sheet);
      return {
        frames: frames.map(packFrame),
        palette,
        order: sheet.pocketFrames || Array.from({ length: frames.length - 1 }, (_, i) => i + 1),
      };
    }),
  };
}

export function validEntry(entry) {
  return !!entry && typeof entry.id === "string" && typeof entry.label === "string" && Array.isArray(entry.sheets) && entry.sheets.length > 0
    && entry.sheets.length <= 4 && entry.sheets.every((s) => Array.isArray(s.frames) && s.frames.length >= 2 && s.frames.length <= 16
      && s.frames.every((f) => typeof f === "string") && Array.isArray(s.palette) && s.palette.length === 16
      && s.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)) && Array.isArray(s.order) && s.order.length > 0
      && s.order.every((n) => Number.isInteger(n) && n >= 1 && n < s.frames.length));
}

export function loadLibrary(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter(validEntry) : [];
  } catch {
    return [];
  }
}
export function saveLibrary(list, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
}
/** Add an entry; a bag with the same label replaces the older one. */
export function addToLibrary(entry, storage = globalThis.localStorage) {
  const list = [entry, ...loadLibrary(storage).filter((e) => e.label !== entry.label)].slice(0, LIMIT);
  saveLibrary(list, storage);
  return list;
}
export function removeFromLibrary(id, storage = globalThis.localStorage) {
  const list = loadLibrary(storage).filter((e) => e.id !== id);
  saveLibrary(list, storage);
  return list;
}

/**
 * This library bag's pictures laid out for a ROM whose Bag has `frames` pictures and
 * shows pockets in `order`. The closed bag goes to picture 0; each target pocket takes the
 * source pocket in the same position, wrapping when the source has fewer pockets.
 * Returns { frames: [pixels...], palette } where the palette matches the picture colours.
 */
export function libraryFor(entry, sheetIndex, targetOrder, frames) {
  const source = entry.sheets[Math.min(sheetIndex, entry.sheets.length - 1)];
  const pictures = Array.from({ length: frames }, (_, f) => {
    if (f === 0) return unpackFrame(source.frames[0]);
    const pocket = Math.max(0, targetOrder.indexOf(f));
    return unpackFrame(source.frames[source.order[pocket % source.order.length]]);
  });
  return { frames: pictures, palette: source.palette.slice(), matched: Math.min(source.order.length, targetOrder.length), pockets: targetOrder.length };
}
