/* Stand-in GBA graphics and game screen layouts for the Interface designer.
 * The pixel font, window frame and backgrounds here are drawn for PokéBacon; no
 * game artwork is included. Positions follow the standard FireRed and Emerald
 * screens (240 × 160, 8 px tiles). Attached source swaps in the game's own font
 * and frame, and a captured screen replaces the stand-in background. */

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
  "…": at(10, "ll"),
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
const SCENES = {
  "start-frlg": field,
  "start-rse": field,
  "battle-frlg": battle,
  "battle-rse": battle,
  "battlemenu-frlg": (x) => { battle(x); box(x, 120, 112, 120, 48, "#f8f8f8", "#607080"); },
  "battlemenu-rse": (x) => { battle(x); box(x, 120, 112, 120, 48, "#f8f8f8", "#607080"); },
  "bag-frlg": (x) => {
    stripes(x, "#f0c878", "#e8b868");
    flat(x, "#c86848", 8, 8, 72, 16);
    box(x, 86, 6, 148, 100, "#f8f8e8", "#a86840");
    box(x, 18, 44, 48, 52, "#c85850", "#683030"); box(x, 30, 36, 24, 12, "#e8b868", "#683030");
    flat(x, "#385878", 0, 112, 240, 48); flat(x, "#88a8c8", 0, 112, 240, 2);
  },
  "bag-rse": (x) => {
    stripes(x, "#a8d0b0", "#98c0a0");
    flat(x, "#387860", 32, 8, 64, 16);
    box(x, 46, 36, 46, 44, "#c85850", "#683030"); box(x, 58, 28, 22, 12, "#a8d0b0", "#683030");
    box(x, 110, 14, 124, 132, "#f8f8e8", "#407058");
    box(x, 0, 104, 112, 52, "#f8f8e8", "#407058");
  },
  "trainer-frlg": (x) => {
    flat(x, "#486088");
    box(x, 4, 4, 232, 152, "#b8d0f0", "#283858");
    flat(x, "#7898c8", 8, 8, 224, 20);
    for (let i = 0; i < 8; i++) box(x, 32 + i * 24, 128, 16, 16, "#90a8d0", "#586890");
  },
  "trainer-rse": (x) => {
    flat(x, "#487060");
    box(x, 4, 4, 232, 152, "#c0e0c8", "#284838");
    flat(x, "#80b898", 8, 8, 224, 20);
    for (let i = 0; i < 8; i++) box(x, 32 + i * 24, 120, 16, 16, "#98c0a8", "#587860");
  },
  "options-frlg": (x) => { flat(x, "#8898c0"); flat(x, "#284060", 0, 0, 240, 16); },
  "options-rse": (x) => flat(x, "#6890a8"),
};
// The options screens dim every row except the selected one.
const dim = (x, X, Y, W, H) => flat(x, "rgba(16,24,40,0.22)", X, Y, W, H);
const OVERLAYS = {
  "options-frlg": (x) => { dim(x, 16, 72, 208, 80); },
  "options-rse": (x) => { dim(x, 16, 57, 208, 95); },
};

export const SCENE_NAMES = Object.keys(SCENES).map((id) => {
  const [screen, game] = id.split("-");
  const label = { start: "Overworld", battle: "Battle", battlemenu: "Battle menu", bag: "Bag", trainer: "Trainer Card", options: "Options" }[screen];
  return [id, `${label} · ${game === "rse" ? "Emerald" : "FireRed"}`];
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

const LAYOUTS = {
  menu(b, rse) {
    const items = rse ? ["POKéDEX", "POKéMON", "BAG", "POKéNAV", "WADE", "SAVE", "OPTION", "EXIT"] : ["POKéDEX", "POKéMON", "BAG", "WADE", "SAVE", "OPTION", "EXIT"];
    // Window at tile 22,1 and 7 tiles wide; the frame adds one tile on each side.
    b.add("window", 168, 0, 72, rse ? 160 : 120);
    const top = rse ? 17 : 8, pitch = rse ? 16 : 15;
    items.forEach((item, i) => b.text(184, top + i * pitch, item));
    b.cursor(176, top);
    return ["Start menu", "start"];
  },
  bag(b, rse) {
    const items = ["POTION", "ANTIDOTE", "PARLYZ HEAL", "ESCAPE ROPE"];
    const [listX, top, countX] = rse ? [120, 17, 206] : [97, 10, 204];
    b.text(rse ? 49 : 29, 8, "ITEMS", "paper");
    items.forEach((item, i) => {
      b.text(listX, top + i * 16, item);
      b.text(countX, top + i * 16, `× ${[3, 2, 1, 1][i]}`);
    });
    b.text(listX, top + items.length * 16, rse ? "CLOSE BAG" : "CANCEL");
    b.cursor(listX - 8, top);
    if (rse) {
      b.add("image", 8, 72, 32, 32);
      ["Restores the HP", "of a POKéMON by", "20 points."].forEach((line, i) => b.text(4, 107 + i * 15, line));
    } else {
      b.add("image", 6, 124, 32, 32);
      ["Restores the HP of a", "POKéMON by 20 points."].forEach((line, i) => b.text(42, 115 + i * 16, line, "paper"));
    }
    return ["Bag", "bag"];
  },
  trainer(b, rse) {
    b.text(16, 11, "TRAINER CARD", "paper");
    b.text(148, 11, "IDNo.00001", "paper");
    const rows = rse ? [41, 65, 81, 97] : [37, 64, 80, 96];
    b.text(28, rows[0], "NAME: WADE");
    [["MONEY", "¥3000"], ["POKéDEX", "12"], ["TIME", "1:05"]].forEach(([label, value], i) => {
      b.text(28, rows[i + 1], label);
      b.text(128 - textWidth(value), rows[i + 1], value);
    });
    b.add("image", 152, 40, 64, 72);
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
      [["SLOW", "MID", "FAST"], ["ON", "OFF"], ["SHIFT", "SET"], ["MONO", "STEREO"], ["NORMAL", "LR", "L=A"], ["TYPE 1"]].forEach((choices, i) => {
        const chosen = i === 0 ? 1 : 0, last = choices.length - 1;
        choices.forEach((value, j) => {
          const x = j === 0 ? 120 : j === last ? 214 - textWidth(value) : 160;
          b.text(x, y(i), value, j === chosen ? "danger" : "ink");
        });
      });
    } else {
      b.text(150, 1, "A OK  B CANCEL", "paper");
      b.add("window", 8, 16, 224, 32);
      b.add("window", 8, 48, 224, 112);
      b.text(24, 25, "OPTION");
      const values = ["MID", "ON", "SHIFT", "MONO", "HELP", "TYPE1"];
      labels.forEach((label, i) => {
        b.text(24, 58 + i * 13, label);
        if (values[i]) b.text(146, 58 + i * 13, values[i], "danger");
      });
    }
    return ["Options", "options"];
  },
  battlemenu(b) {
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
  const rse = game === "rse", b = builder(make), [name, scene] = LAYOUTS[kind](b, rse);
  return { name, scene: `${scene}-${rse ? "rse" : "frlg"}`, elements: b.out };
}

// Which standard layouts to offer first for this project.
export const projectGame = (project) =>
  project?.sourceEngine?.engine === "pokeemerald" || (!project?.sourceEngine && project?.maps?.some((m) => m.rom?.engine === "rse")) ? "rse" : "frlg";
