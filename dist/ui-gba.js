/* Stand-in GBA graphics and game screen layouts for the Interface designer.
 * The pixel font, window frame and backgrounds here are drawn for PokéBacon; no
 * game artwork is included. Screens are 240 × 160 on 8 px tiles. The FireRed and
 * Emerald start menu, Bag, Trainer Card and Options were measured from 240 × 160
 * screenshots of the retail games, as were the Emerald battle menu and all five
 * Rocket Edition screens from a running Emerald-based build. The FireRed battle
 * menu follows the standard layout and is not yet measured. Attached source swaps
 * in the game's own font and frame, and a captured screen replaces the stand-in
 * background. */

// Each glyph: [first row inside the 16 px cell, rows of 5 bits written in base 32, advance].
const tall = (rows, advance = 6) => [3, rows, advance];
const low = (rows, advance = 6) => [5, rows, advance];
const at = (top, rows, advance = 6) => [top, rows, advance];
const GLYPHS = {
  " ": at(0, "", 3),
  A: tall("ehhhvhhhh"), B: tall("uhhhuhhhu"), C: tall("ehggggghe"), D: tall("uhhhhhhhu"), E: tall("vgggugggv"),
  F: tall("vgggugggg"), G: tall("ehggnhhhf"), H: tall("hhhhvhhhh"), I: tall("e4444444e"), J: tall("7222222ic"),
  K: tall("hikoookih"), L: tall("ggggggggv"), M: tall("hrllhhhhh"), N: tall("hhppljjhh"), O: tall("ehhhhhhhe"),
  P: tall("uhhhugggg"), Q: tall("ehhhhhlid"), R: tall("uhhhukiih"), S: tall("fggge111u"), T: tall("v44444444"),
  U: tall("hhhhhhhhe"), V: tall("hhhhhhaa4"), W: tall("hhhhhllla"), X: tall("hhaa4aahh"), Y: tall("hhaa44444"),
  Z: tall("v122488gv"),
  0: tall("ehhjlphhe"), 1: tall("4c444444e"), 2: tall("eh11248gv"), 3: tall("eh11611he"), 4: tall("26aaiiv22"),
  5: tall("vggu111he"), 6: tall("68gguhhhe"), 7: tall("v11224444"), 8: tall("ehhhehhhe"), 9: tall("ehhhf112c"),
  a: low("e1fhhhf"), b: tall("gguhhhhhu"), c: low("ehggghe"), d: tall("11fhhhhhf"), e: low("ehhvghe"),
  f: tall("698s88888", 5), g: low("fhhhhhf1e"), h: tall("gguhhhhhh"), i: tall("80o88888s", 4), j: tall("206222222ic", 5),
  k: tall("gghikokih"), l: tall("o8888888s", 4), m: low("qllllll"), n: low("uhhhhhh"), o: low("ehhhhhe"),
  p: low("uhhhhhugg"), q: low("fhhhhhf11"), r: low("mpggggg"), s: low("fgge11u"), t: tall("88s888896", 5),
  u: low("hhhhhjd"), v: low("hhhhaa4"), w: low("hhlllla"), x: low("hha4ahh"), y: low("hhhhhhf1e"), z: low("v1248gv"),
  "é": tall("24ehhvghe"),
  ".": at(10, "oo", 3), ",": at(10, "oog", 3), ":": at(6, "oo00oo", 3), "!": tall("gggggg0gg", 3),
  "'": tall("oog", 3), "’": tall("oog", 3), "?": tall("eh1124044"), "-": at(7, "u"), "/": tall("1122488gg"),
  "(": tall("488ggg884", 4), ")": tall("g8844488g", 4), "+": at(5, "44v44"), "=": at(6, "v00v"),
  "×": at(6, "ha4ah"), "▶": at(4, "gosusog"), "¥": tall("uhhuguggg"), "₽": tall("uhhuguggg"),
  "#": at(4, "aavavaa"), "{": tall("688go8886", 5), "}": tall("o8846488o", 5), "_": at(11, "v"),
  "…": at(10, "ll"), "●": at(5, "evvve"),
};

function buildFont() {
  const chars = Object.keys(GLYPHS), height = Math.ceil(chars.length / 16) * 16;
  const sheet = { width: 256, height, pixels: new Uint8Array(256 * height) };
  const widths = [], charmap = new Map();
  chars.forEach((char, code) => {
    const [top, rows, advance] = GLYPHS[char], left = (code % 16) * 16, y0 = Math.floor(code / 16) * 16;
    const put = (x, y, index) => {
      const i = (y0 + y) * 256 + left + x;
      if (x < advance && y < 16 && sheet.pixels[i] !== 1) sheet.pixels[i] = index;
    };
    [...rows].forEach((row, r) => {
      const bits = parseInt(row, 32);
      for (let x = 0; x < 5; x++) {
        if (!(bits & (16 >> x))) continue;
        put(x, top + r, 1);
        // The game draws a one pixel shadow to the right of and below each letter.
        put(x + 1, top + r, 2);
        put(x, top + r + 1, 2);
        put(x + 1, top + r + 1, 2);
      }
    });
    widths[code] = advance;
    charmap.set(char, code);
  });
  return { sheet, widths, charmap, lineHeight: 14 };
}
export const STAND_IN_FONT = buildFont();

export const textWidth = (text, font = STAND_IN_FONT) =>
  [...String(text)].reduce((n, c) => n + font.widths[font.charmap.get(c) ?? font.charmap.get("?") ?? 0], 0);

// Nine 8 × 8 tiles, like the game's standard window frame sheet.
function buildFrame() {
  const pixels = new Uint8Array(24 * 24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const dx = Math.min(x, 23 - x), dy = Math.min(y, 23 - y), edge = Math.min(dx, dy);
      let index = edge === 1 ? 1 : edge === 2 ? 2 : edge === 3 ? 3 : 0;
      if (dx < 4 && dy < 4) index = dx + dy < 3 ? 0 : dx + dy === 3 ? 1 : dx + dy === 4 ? 2 : index;
      pixels[y * 24 + x] = index;
    }
  return { sheet: { width: 24, height: 24, pixels, palette: ["#000000", "#506078", "#98b0d0", "#d0dcec"] }, standIn: true };
}
export const STAND_IN_FRAME = buildFrame();

/* ---------- stand-in backgrounds (preview only, never part of the engine source) ---------- */
const box = (x, X, Y, W, H, fill, edge) => {
  x.fillStyle = edge || fill;
  x.fillRect(X + 1, Y, W - 2, H);
  x.fillRect(X, Y + 1, W, H - 2);
  if (edge) { x.fillStyle = fill; x.fillRect(X + 2, Y + 2, W - 4, H - 4); }
};
const flat = (x, colour, X = 0, Y = 0, W = 240, H = 160) => { x.fillStyle = colour; x.fillRect(X, Y, W, H); };
const stripes = (x, a, b) => { flat(x, a); for (let y = 0; y < 160; y += 16) flat(x, b, 0, y, 240, 8); };

function field(x) {
  // A plain overworld stand-in: grass, a path and the player.
  flat(x, "#78c070");
  for (let X = 0; X < 240; X += 16) for (let Y = 0; Y < 160; Y += 16) { flat(x, "#68b060", X + 3, Y + 4, 2, 2); flat(x, "#90d080", X + 11, Y + 11, 2, 2); }
  flat(x, "#d8c890", 0, 80, 240, 32);
  box(x, 114, 68, 12, 12, "#f0c8a0", "#384050");
  box(x, 112, 79, 16, 16, "#c04848", "#384050");
}
function battle(x) {
  flat(x, "#d8e8c8", 0, 0, 240, 112);
  for (const [X, Y, W] of [[128, 56, 96], [16, 96, 112]]) box(x, X, Y, W, 14, "#a8c880", "#88a860");
  box(x, 152, 24, 48, 40, "#b0b8c0", "#586068");
  box(x, 40, 64, 56, 48, "#88b0a0", "#486860");
  box(x, 13, 16, 100, 28, "#f8f8d8", "#405048");
  box(x, 126, 74, 106, 36, "#f8f8d8", "#405048");
  for (const [X, Y] of [[50, 33], [172, 91]]) box(x, X, Y, 52, 5, "#506050", "#405048");
  flat(x, "#283038", 0, 112, 240, 48);
  box(x, 2, 114, 236, 44, "#306870", "#c8a850");
}
// Emerald's health boxes: foe at 14,17 and the player's at 136,75.
function battleEmerald(x) {
  flat(x, "#e8f0f8", 0, 0, 240, 112);
  box(x, 112, 48, 128, 28, "#90c8f0", "#80a8e8");
  box(x, 8, 100, 112, 14, "#90c8f0", "#80a8e8");
  box(x, 156, 20, 44, 48, "#b0b8c0", "#586068");
  box(x, 48, 68, 48, 44, "#88b0a0", "#486860");
  box(x, 14, 17, 90, 23, "#f8f8d8", "#304028");
  box(x, 136, 75, 90, 31, "#f8f8d8", "#304028");
  for (const [X, Y] of [[50, 32], [172, 90]]) box(x, X, Y, 52, 5, "#506858", "#405048");
  flat(x, "#483850", 0, 112, 240, 48);
  box(x, 1, 115, 124, 42, "#68a0a0", "#d05040");
}
const actionWindow = (x) => box(x, 121, 113, 118, 46, "#f8f8f8", "#706880");
const arrow = (x, X, Y, down) => { for (let i = 0; i < 4; i++) flat(x, "#f85020", X - 1 - i * 2, down ? Y + 3 - i : Y + i, 2 + i * 4, 1); };
const ROCKET_SCENES = {
  "start-rocket": field,
  "battle-rocket": battleEmerald,
  "battlemenu-rocket": (x) => { battleEmerald(x); actionWindow(x); },
  "bag-rocket": (x) => {
    flat(x, "#181818"); for (let y = 0; y < 160; y += 4) flat(x, "#080808", 0, y, 240, 2);
    box(x, 109, 5, 127, 151, "#ffe890", "#485060"); flat(x, "#ffffd0", 112, 16, 120, 128);
    box(x, 25, 8, 78, 16, "#ffe890", "#303840");
    if (!x.realBag) { box(x, 48, 38, 42, 54, "#787890", "#303048"); flat(x, "#c85048", 54, 40, 30, 22); }
    box(x, 4, 70, 32, 28, "#ffffff", "#808080");
    box(x, 0, 100, 108, 56, "#ffffff", "#808080");
  },
  "trainer-rocket": (x) => {
    flat(x, "#000000"); box(x, 8, 8, 224, 145, "#383838", "#101010");
    for (let y = 10; y < 150; y += 2) flat(x, "#202020", 9, y, 222, 1);
    flat(x, "#ff4820", 9, 14, 222, 20); flat(x, "#ff4820", 9, 120, 222, 26);
    box(x, 136, 16, 88, 16, "#ff9c88");
    flat(x, "#802000", 24, 51, 128, 2);
    for (const y of [41, 69, 85, 101]) box(x, 16, y, 8, 7, "#ff4820");
  },
  "options-rocket": (x) => { flat(x, "#8890f8"); flat(x, "#1070e8", 0, 0, 240, 16); },
};
// FireRed's start menu keeps a help bar under the map.
function startFireRed(x) {
  field(x);
  flat(x, "#007bc6", 0, 120, 240, 40);
  flat(x, "#005273", 0, 120, 240, 1); flat(x, "#10adde", 0, 121, 240, 1);
  flat(x, "#005273", 0, 158, 240, 2);
}
const pinstripes = (x, a, b, pitch = 4) => { flat(x, a); for (let y = 0; y < 160; y += pitch) flat(x, b, 0, y, 240, pitch / 2); };
const badges = (x, Y, fill, edge) => { for (let i = 0; i < 8; i++) box(x, 32 + i * 24, Y, 16, 16, fill, edge); };
const emeraldBag = (x) => {
  pinstripes(x, "#d66bff", "#4a84ff");
  box(x, 8, 8, 96, 16, "#ffe78c", "#293942");
  for (let i = 0; i < 5; i++) flat(x, i ? "#ffffff" : "#ff0000", 42 + i * 8, 28, i ? 2 : 4, i ? 2 : 4);
  if (!x.realBag) { box(x, 44, 44, 48, 52, "#63de7b", "#3a8c4a"); box(x, 58, 36, 22, 12, "#63de7b", "#3a8c4a"); }
  box(x, 108, 2, 130, 156, "#ffe78c", "#293942");
  flat(x, "#ffffce", 112, 16, 120, 128);
  box(x, 4, 70, 32, 28, "#ffffff", "#7b7b7b");
  box(x, 0, 100, 108, 57, "#ffffff", "#7b7b7b");
};
const SCENES = {
  "start-frlg": startFireRed,
  "start-rse": field,
  "battle-frlg": battle,
  "battle-rse": battleEmerald,
  "battlemenu-frlg": (x) => { battle(x); box(x, 120, 112, 120, 48, "#f8f8f8", "#607080"); },
  "battlemenu-rse": (x) => { battleEmerald(x); actionWindow(x); },
  "bag-frlg": (x) => {
    pinstripes(x, "#6bd6c6", "#42b5a5");
    box(x, 5, 2, 78, 28, "#f7ce73", "#6b6b6b");
    flat(x, "#de8c4a", 8, 19, 72, 5);
    box(x, 80, 2, 159, 108, "#f7ce73", "#6b6b6b");
    box(x, 86, 6, 148, 100, "#ffffce", "#d6b552");
    for (let y = 24; y < 100; y += 16) for (let X = 97; X < 225; X += 9) flat(x, "#efe7ad", X, y, 6, 2);
    box(x, 20, 48, 46, 50, "#f7d66b", "#ad7b39"); box(x, 30, 40, 24, 12, "#f7d66b", "#ad7b39");
    flat(x, "#007bc6", 0, 113, 240, 47);
    flat(x, "#005273", 0, 113, 240, 2); flat(x, "#10adde", 0, 115, 240, 1);
    box(x, 6, 122, 28, 28, "#ffffff", "#10adde");
  },
  "bag-rse": emeraldBag,
  "trainer-frlg": (x) => {
    pinstripes(x, "#4acebd", "#319c94", 8);
    box(x, 6, 6, 228, 149, "#e7f7f7", "#636373");
    flat(x, "#6ba5de", 8, 14, 224, 20);
    box(x, 136, 16, 90, 17, "#d6e7f7");
    flat(x, "#fff7bd", 16, 16, 96, 1); flat(x, "#fff7bd", 16, 31, 96, 1);
    flat(x, "#84bde7", 8, 120, 224, 26);
    flat(x, "#d6e7f7", 24, 52, 128, 2);
    box(x, 168, 56, 62, 56, "#d6e7f7");
    for (const y of [41, 69, 85, 101]) box(x, 16, y, 8, 8, "#d6e7f7", "#6ba5de");
    badges(x, 128, "#84bde7", "#d6e7f7");
  },
  "trainer-rse": (x) => {
    pinstripes(x, "#6bb5d6", "#2973a5");
    box(x, 6, 6, 228, 141, "#e7ffde", "#636373");
    flat(x, "#84de73", 8, 14, 224, 20);
    box(x, 20, 19, 97, 12, "#6bbdff", "#428cc6");
    flat(x, "#84de73", 8, 112, 224, 26);
    flat(x, "#7b7b7b", 24, 55, 96, 2);
    box(x, 152, 44, 64, 64, "#94ef84");
    for (const y of [45, 69, 85, 101]) flat(x, "#84de73", 18, y, 4, 7);
    badges(x, 120, "#94ef84", "#ffffff");
  },
  "options-frlg": (x) => { flat(x, "#000000"); flat(x, "#007bc6", 0, 0, 240, 16); },
  "options-rse": (x) => flat(x, "#8c94ff"),
  ...ROCKET_SCENES,
};
// The options screens dim every row except the selected one.
const dim = (x, X, Y, W, H, alpha = 0.22) => flat(x, `rgba(16,24,40,${alpha})`, X, Y, W, H);
const OVERLAYS = {
  "options-frlg": (x) => { dim(x, 16, 71, 208, 83, 0.13); },
  "options-rse": (x) => { dim(x, 16, 56, 208, 98, 0.25); },
  "options-rocket": (x) => { dim(x, 16, 40, 208, 64); arrow(x, 120, 14); arrow(x, 120, 112, true); },
};
export const GAMES = [["frlg", "FireRed"], ["rse", "Emerald"], ["rocket", "Rocket Edition"]];

export const SCENE_NAMES = Object.keys(SCENES).map((id) => {
  const [screen, game] = id.split("-");
  const label = { start: "Overworld", battle: "Battle", battlemenu: "Battle menu", bag: "Bag", trainer: "Trainer Card", options: "Options" }[screen];
  return [id, `${label} · ${GAMES.find(([k]) => k === game)[1]}`];
});
export function paintScene(ctx, scene, layer = "under") {
  const draw = (layer === "over" ? OVERLAYS : SCENES)[scene];
  if (draw) draw(ctx);
  return !!draw;
}

/* ---------- game screen layouts ---------- */
// `make(type, x, y, w, h, text)` builds a theme element.
function builder(make) {
  const out = [];
  const add = (type, x, y, w, h, text = "", extra = {}) => out.push(Object.assign(make(type, x, y, w, h, text), extra));
  const text = (x, y, value, colour = "ink") =>
    add("text", x, y, Math.min(240 - x, textWidth(value) + 2), Math.min(14, 160 - y), value, { fill: colour });
  const cursor = (x, y) => add("text", x, y, 6, 14, "▶");
  return { out, add, text, cursor };
}

export const GAME_SCREENS = [["menu", "Start menu"], ["bag", "Bag"], ["trainer", "Trainer Card"], ["options", "Options"], ["battlemenu", "Battle menu"]];

// Screens that differ in Rocket Edition (an Emerald-based game). Names and values are placeholders.
const ROCKET = {
  menu(b) {
    b.add("window", 168, 0, 72, 128);
    ["Pokémon", "Bag", "WADE", "Save", "Options", "Exit"].forEach((item, i) => b.text(184, 17 + i * 16, item));
    b.cursor(176, 17);
    b.add("window", 0, 0, 56, 32);
    b.text(8, 8, "v.3.0.6");
    return ["Start menu", "start"];
  },
  bag(b) {
    emeraldBagLayout(b, "Items", ["Potion", "Antidote", "Max Repel", "Black Flute", "Blue Flute", "Red Flute", "White Flute", "Rare Candy"], ["Restores the HP of", "a Pokémon."], [106, 12]);
    return ["Bag", "bag"];
  },
  trainer(b) {
    b.text(22, 17, "ROCKET IDENT.", "paper");
    b.text(146, 16, "IDNo.00001", "paper");
    b.text(24, 36, "Name: WADE", "paper");
    [["Money", "3000₽", 65], ["Play Time", "1 05", 97]].forEach(([label, value, y]) => {
      b.text(24, y, label, "paper");
      b.text(135 - textWidth(value), y, value, "paper");
    });
    b.add("image", 168, 48, 48, 56);
    return ["Trainer Card", "trainer"];
  },
  options(b) {
    b.add("window", 8, 16, 224, 96);
    b.add("window", 8, 112, 224, 48);
    b.text(105, 2, "GENERAL", "paper");
    b.text(191, 2, "R OTHER", "paper");
    const y = (i) => 25 + i * 16;
    ["Text Speed", "Battle Scene", "Battle Style", "Sound", "Buttons"].forEach((label, i) => b.text(24, y(i), label));
    [[120, "●"], [151, "●●"], [190, "●●●"]].forEach(([x, value], i) => b.text(x, y(0), value, i === 2 ? "danger" : "ink"));
    [["On", "Off"], ["SWITCH", "Set"], ["Mono", "Stereo"], ["Normal", "LR", "L=A"]].forEach((choices, i) => {
      const last = choices.length - 1;
      choices.forEach((value, j) => b.text(j === 0 ? 120 : j === last ? 214 - textWidth(value) : 168, y(i + 1), value, j === 0 ? "danger" : "ink"));
    });
    ["Choose how quickly text", "appears on screen."].forEach((line, i) => b.text(24, 121 + i * 16, line));
    return ["Options", "options"];
  },
  battlemenu(b) {
    emeraldBattle(b, ["Magikarp", "Lv18"], ["Pikachu", "Lv100", "296/296"], ["What should", "Pikachu do?"], ["Fight", "Bag", "Pokémon", "Run"]);
    return ["Battle menu", "battlemenu"];
  },
};

// Emerald's Bag: pocket name centred on x 64, up to eight 16 px rows, counts right aligned.
function emeraldBagLayout(b, pocket, items, description, [top, pitch]) {
  b.text(64 - Math.floor(textWidth(pocket) / 2), 10, pocket);
  items.forEach((item, i) => {
    const y = 17 + i * 16, count = String([3, 2, 78, 1, 1, 1, 1, 15][i] ?? 1);
    b.text(120, y, item);
    if (item === "CLOSE BAG") return;
    b.text(209, y, "×");
    b.text(231 - textWidth(count), y, count);
  });
  b.cursor(112, 17);
  b.add("image", 4, 70, 32, 28);
  description.forEach((line, i) => b.text(3, top + i * pitch, line));
}

function emeraldBattle(b, [foe, foeLevel], [mine, level, hp], question, actions) {
  b.text(20, 18, foe);
  b.text(99 - textWidth(foeLevel), 18, foeLevel);
  b.add("bar", 52, 33, 48, 3, "", { fill: "accent", stroke: "accent", binding: "enemy_hp", value: 70 });
  b.text(142, 76, mine);
  b.text(220 - textWidth(level), 76, level);
  b.add("bar", 174, 91, 48, 3, "", { fill: "accent", stroke: "accent", binding: "player_hp", value: 100 });
  b.text(220 - textWidth(hp), 94, hp);
  question.forEach((line, i) => b.text(9, 121 + i * 16, line, "paper"));
  actions.forEach((label, i) => b.text(i % 2 ? 192 : 136, 121 + Math.floor(i / 2) * 16, label));
  b.cursor(128, 121);
}

const LAYOUTS = {
  menu(b, rse) {
    const items = rse ? ["POKéDEX", "POKéMON", "BAG", "POKéNAV", "WADE", "SAVE", "OPTION", "EXIT"] : ["POKéDEX", "POKéMON", "BAG", "WADE", "SAVE", "OPTION", "EXIT"];
    // Window at tile 22,1 and 7 tiles wide; the frame adds one tile on each side.
    b.add("window", 168, 0, 72, rse ? 160 : 120);
    const top = rse ? 17 : 8, pitch = rse ? 16 : 15;
    items.forEach((item, i) => b.text(184, top + i * pitch, item));
    b.cursor(176, top);
    if (!rse) ["Looks through the items you", "are carrying in your Bag."].forEach((line, i) => b.text(2, 125 + i * 15, line, "paper"));
    return ["Start menu", "start"];
  },
  bag(b, rse) {
    const items = ["POTION", "ANTIDOTE", "PARLYZ HEAL", "ESCAPE ROPE"];
    if (rse) {
      emeraldBagLayout(b, "ITEMS", [...items, "CLOSE BAG"], ["Restores the HP", "of a POKéMON by", "20 points."], [105, 16]);
    } else {
      b.text(44 - Math.floor(textWidth("ITEMS") / 2), 9, "ITEMS", "paper");
      items.forEach((item, i) => {
        b.text(97, 10 + i * 16, item);
        b.text(204, 10 + i * 16, `× ${[3, 2, 1, 1][i]}`);
      });
      b.text(97, 10 + items.length * 16, "CANCEL");
      b.cursor(89, 10);
      b.add("image", 6, 122, 28, 28);
      ["Restores the HP of a", "POKéMON by 20 points."].forEach((line, i) => b.text(40, 115 + i * 14, line, "paper"));
    }
    return ["Bag", "bag"];
  },
  trainer(b, rse) {
    if (rse) b.text(26, 18, "TRAINER CARD");
    else b.text(16, 17, "TRAINER CARD", "paper");
    b.text(rse ? 147 : 150, rse ? 17 : 18, "IDNo.00001");
    const rows = rse ? [41, 65, 81, 97] : [38, 64, 80, 96], right = rse ? 135 : 143;
    b.text(rse ? 24 : 28, rows[0], "NAME: WADE");
    [["MONEY", "₽3000"], ["POKéDEX", "12"], ["TIME", "1:05"]].forEach(([label, value], i) => {
      b.text(rse ? 24 : 28, rows[i + 1], label);
      b.text(right - textWidth(value), rows[i + 1], value);
    });
    b.add("image", rse ? 152 : 162, rse ? 44 : 48, 64, 64);
    return ["Trainer Card", "trainer"];
  },
  options(b, rse) {
    const labels = ["TEXT SPEED", "BATTLE SCENE", "BATTLE STYLE", "SOUND", "BUTTON MODE", "FRAME", "CANCEL"];
    if (rse) {
      b.add("window", 8, 0, 224, 32);
      b.add("window", 8, 32, 224, 128);
      b.text(24, 9, "OPTION");
      const y = (i) => 41 + i * 16;
      labels.forEach((label, i) => b.text(24, y(i), label));
      // The chosen value in each row is red.
      [["SLOW", "MID", "FAST"], ["ON", "OFF"], ["SHIFT", "SET"], ["MONO", "STEREO"], ["NORMAL", "LR", "L=A"]].forEach((choices, i) => {
        const chosen = i === 0 ? 1 : 0, last = choices.length - 1;
        choices.forEach((value, j) => {
          const x = j === 0 ? 120 : j === last ? 214 - textWidth(value) : i === 0 ? 158 : 168;
          b.text(x, y(i), value, j === chosen ? "danger" : "ink");
        });
      });
      // Emerald colours only the frame number.
      b.text(120, y(5), "TYPE");
      b.text(120 + textWidth("TYPE"), y(5), "1", "danger");
    } else {
      const help = "+PICK +SWITCH AB CANCEL";
      b.text(228 - textWidth(help), 1, help, "paper");
      b.add("window", 8, 16, 224, 32);
      b.add("window", 8, 48, 224, 112);
      b.text(24, 25, "OPTION");
      const values = ["MID", "ON", "SHIFT", "MONO", "HELP", "TYPE 1"];
      labels.forEach((label, i) => {
        b.text(24, 58 + i * 13, label);
        if (values[i]) b.text(146, 58 + i * 13, values[i], "danger");
      });
    }
    return ["Options", "options"];
  },
  battlemenu(b, rse) {
    if (rse) {
      emeraldBattle(b, ["PIDGEY", "Lv5"], ["BULBASAUR", "Lv12", "28/28"], ["What will", "BULBASAUR do?"], ["FIGHT", "BAG", "POKéMON", "RUN"]);
      return ["Battle menu", "battlemenu"];
    }
    // Action window at tile 17,15 (12 × 4); the cursor sits one tile to its left.
    b.text(20, 18, "PIDGEY");
    b.text(86, 18, "Lv5");
    b.add("bar", 52, 34, 48, 3, "", { fill: "accent", stroke: "accent", binding: "enemy_hp", value: 70 });
    b.text(134, 76, "BULBASAUR");
    b.text(204, 76, "Lv12");
    b.add("bar", 174, 92, 48, 3, "", { fill: "accent", stroke: "accent", binding: "player_hp", value: 100 });
    b.text(186, 96, "28/28");
    b.text(9, 121, "What will", "paper");
    b.text(9, 137, "BULBASAUR do?", "paper");
    [["FIGHT", 136, 121], ["BAG", 192, 121], ["POKéMON", 136, 137], ["RUN", 192, 137]].forEach(([label, x, y]) => b.text(x, y, label));
    b.cursor(128, 121);
    return ["Battle menu", "battlemenu"];
  },
};

export function gameScreen(kind, game, make) {
  const id = GAMES.some(([k]) => k === game) ? game : "frlg", b = builder(make);
  const [name, scene] = id === "rocket" ? ROCKET[kind](b) : LAYOUTS[kind](b, id === "rse");
  return { name, scene: `${scene}-${id}`, elements: b.out };
}

// Which standard layouts to offer first for this project.
export const projectGame = (project) =>
  project?.sourceEngine?.engine === "pokeemerald" || (!project?.sourceEngine && project?.maps?.some((m) => m.rom?.engine === "rse")) ? "rse" : "frlg";
