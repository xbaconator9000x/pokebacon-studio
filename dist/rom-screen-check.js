/* Which of the opened ROM's screens the Interface designer editors recognise.
 * Read only. The report names matches, counts and addresses; it never holds
 * pictures, text or any other game data. */
import { findBagArt } from "./bag-art.js";
import { findBagScreen } from "./bag-screen.js";
import { gameOf, findStartMenu, findWindowFrames, startMenuMatches } from "./start-menu.js";
import { findTrainerCard, cardWindowMatches } from "./trainer-card.js";
import { findOptionsScreen, optionWindowMatches } from "./options-screen.js";
import { findBattleMenu, findBattleTables } from "./battle-menu.js";
import { findHealthBoxes } from "./health-boxes.js";
import { findBattlePanel } from "./battle-panel.js";
import { readRomAssets } from "./ui-rom-assets.js";
import { findTextColours } from "./ui-text-colours.js";

const at = (...addresses) => "at " + addresses.map((a) => "0x" + a.toString(16).toUpperCase()).join(", ");
const counted = (n) => (n ? `${n} places match, so none can be trusted` : "nothing in the ROM matches");
const found = (detail) => ({ found: true, detail });
const missed = (detail = "nothing in the ROM matches, or more than one place does") => ({ found: false, detail });
const emeraldOnly = { found: null, detail: "only read on Emerald based ROMs" };

/* Each check is [id, name, test(bytes, game)]. */
export const CHECKS = [
  ["bag-art", "Bag pictures", (b) => {
    const sheets = findBagArt(b);
    return sheets.length ? found(`${sheets.length} sheet(s) ${at(...sheets.map((s) => s.address))}`) : missed("nothing in the ROM matches");
  }],
  ["bag-screen", "Bag screen", (b) => {
    const screen = findBagScreen(b);
    return screen ? found(`background ${at(screen.tiles.address)}${screen.windows ? "" : "; text windows not found"}`) : missed();
  }],
  ["start-menu", "Start menu window", (b) => (findStartMenu(b) ? found("position read from the game's code") : missed(counted(startMenuMatches(b))))],
  ["frames", "Window frames", (b, game) => {
    if (game !== "emerald") return emeraldOnly;
    const frames = findWindowFrames(b);
    return frames ? found(`${frames.length} frames ${at(frames[0].tiles)}`) : missed("no single table of twenty frames");
  }],
  ["trainer-card", "Trainer Card windows", (b) => {
    const card = findTrainerCard(b);
    return card ? found(`table ${at(card.windows.text.address - 8)}`) : missed(counted(cardWindowMatches(b).length));
  }],
  ["options", "Options windows", (b, game) => {
    const screen = findOptionsScreen(b);
    return screen ? found(`table ${at(screen.windows.title.address)}`) : missed(counted(optionWindowMatches(b, game).length));
  }],
  ["battle-menu", "Battle menu windows", (b) => {
    const screen = findBattleMenu(b);
    return screen ? found(`${screen.tables.length} table(s)`) : missed(counted(findBattleTables(b).length));
  }],
  ["health-boxes", "Health box pictures", (b) => {
    const boxes = findHealthBoxes(b);
    return boxes ? found(`${boxes.pictures.length} pictures ${at(...boxes.pictures.map((p) => p.address))}`) : missed();
  }],
  ["bars", "HP and EXP bars", (b) => {
    const boxes = findHealthBoxes(b);
    if (!boxes) return missed("needs the health boxes to be found first");
    return boxes.bars ? found(at(...boxes.bars.bars.map((bar) => bar.address))) : missed();
  }],
  ["battle-panel", "Battle panel and arrow", (b) => {
    const panel = findBattlePanel(b);
    return panel ? found(`tiles ${at(panel.tilesAddress)}`) : missed();
  }],
  ["font", "Preview font", (b) => (readRomAssets(b)?.font ? found("normal font read") : missed("no font of the expected shape; a stand-in is drawn"))],
  ["text-colours", "Preview text colours", (b) => (findTextColours(b) ? found("read from the ROM") : missed("no agreeing text palettes; standard colours are used"))],
];

export function romHeader(bytes) {
  const text = (from, to) => String.fromCharCode(...bytes.subarray(from, to)).replace(/[^\x20-\x7e]+/g, "").trim();
  return { title: text(0xa0, 0xac), code: text(0xac, 0xb0), revision: bytes[0xbc] ?? 0, size: bytes.length, game: gameOf(bytes) };
}

/** Run one check. A reader that breaks on a real ROM is reported, not thrown. */
export function runCheck(bytes, [id, name, test]) {
  try {
    return { id, name, ...test(bytes, gameOf(bytes)) };
  } catch (error) {
    return { id, name, found: false, detail: "stopped with an error: " + (error?.message || error) };
  }
}

export function reportText(header, rows) {
  const mark = (row) => (row.found === null ? "n/a" : row.found ? "FOUND" : "NOT FOUND");
  return [
    "PokéBacon ROM screen check",
    `Header: ${header.title || "(blank)"} · ${header.code || "????"} · revision ${header.revision} · ${(header.size / 1048576).toFixed(1)} MB`,
    "",
    ...(rows.length ? rows.map((row) => `${mark(row)}: ${row.name} (${row.detail})`) : ["Not a FireRed, LeafGreen or Emerald based ROM, so nothing was checked."]),
    "",
    "FOUND means the editor accepts this ROM. It does not prove the screen looks right in the game.",
  ].join("\n");
}
