import { uiDrawList, paintUIDrawList } from "./ui-preview.js";
import { authoring } from "./authoring-model.js";
import { makeZip } from "./zip.js";
import { uiEngineSource } from "./ui-engine-source.js";
import { readGameAssets } from "./ui-game-assets.js";
import { readRomAssets } from "./ui-rom-assets.js";
import { findTextColours, sourceTextColours, previewInks } from "./ui-text-colours.js";
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { GAMES, GAME_SCREENS, SCENE_NAMES, STAND_IN_FONT, gameScreen, paintScene, projectGame } from "./ui-gba.js";
import { CAPTURE_KINDS, backdropKind, captureLabel, readCapture, writeCapture, screenshotPNG, loadScreenImage } from "./ui-captures.js";
const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `ui-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  E = (type, x, y, w, h, text = "", binding = "") => ({
    id: uid(),
    type,
    x,
    y,
    width: w,
    height: h,
    text,
    binding,
    fill: type === "text" ? "ink" : "paper",
    stroke: "border",
    font: 10,
    visible: true,
    value: 50,
    max: 100,
  }),
  S = (name, elements) => ({ id: uid(), name, elements }),
  G = (kind) => (game = "frlg") => ({ id: uid(), ...gameScreen(kind, game, E) });
export const UI_TEMPLATES = {
  dialogue: () =>
    S("Dialogue", [
      E("window", 4, 112, 232, 44),
      E("text", 12, 120, 216, 28, "Welcome, {PLAYER}!"),
    ]),
  bag: G("bag"),
  trainer: G("trainer"),
  options: G("options"),
  party: () =>
    S("Party", [
      E("window", 4, 4, 232, 152),
      ...Array.from({ length: 6 }, (_, i) =>
        E("window", 12 + (i % 2) * 112, 14 + Math.floor(i / 2) * 44, 104, 36),
      ),
      E(
        "text",
        20,
        22,
        88,
        112,
        "BULBASAUR\nLv. 12   HP 28/28\n\nPIDGEY\nLv. 10   HP 22/22\n\nEMPTY",
      ),
      E("bar", 64, 38, 42, 4, "", "party_hp"),
    ]),
  dex: () =>
    S("Pokédex", [
      E("window", 4, 4, 232, 152),
      E("text", 14, 14, 212, 16, "POKÉDEX"),
      E("window", 12, 34, 92, 112),
      E("text", 20, 42, 76, 92, "#001 Bulbasaur\n#002 Ivysaur\n#003 Venusaur"),
      E("image", 122, 40, 92, 72),
      E("text", 118, 120, 100, 20, "Bulbasaur"),
    ]),
  battle: () =>
    S("Battle HUD", [
      E("window", 128, 8, 106, 38),
      E("text", 138, 14, 88, 12, "WILD PIDGEY  Lv5"),
      E("bar", 154, 30, 64, 5, "", "enemy_hp"),
      E("window", 6, 112, 140, 42),
      E("text", 16, 118, 110, 12, "BULBASAUR  Lv12"),
      E("bar", 56, 134, 64, 5, "", "player_hp"),
    ]),
  menu: G("menu"),
  summary: () => S("Pokémon summary", [E("window", 4, 4, 232, 152), E("image", 14, 30, 72, 72), E("text", 96, 18, 126, 102, "BULBASAUR  Lv.12\nGRASS / POISON\n\nHP  28 / 28\nATTACK  18\nDEFENSE  17\n\nOT  WADE"), E("bar", 104, 54, 104, 6, "", "summary_hp")]),
  pc: () => S("PC storage", [E("window", 4, 4, 232, 152), E("text", 16, 14, 200, 16, "BILL'S PC · BOX 1"), ...Array.from({length: 30}, (_, i) => E("window", 14 + (i % 6) * 36, 38 + Math.floor(i / 6) * 20, 28, 16)), E("text", 16, 140, 190, 12, "MOVE  SUMMARY  WITHDRAW  EXIT")]),
  target: () => S("Battle target", [E("window", 14, 12, 212, 132), E("text", 30, 24, 180, 16, "Which target?"), E("button", 34, 54, 172, 26, "BULBASAUR"), E("button", 34, 90, 172, 26, "PIDGEY")]),
  battlemenu: G("battlemenu"),
  wardrobe: () => S("Wardrobe", [E("window", 6, 6, 228, 148), E("text", 18, 18, 140, 16, "WARDROBE"), E("image", 20, 44, 76, 90), E("button", 116, 42, 96, 22, "OUTFIT"), E("button", 116, 72, 96, 22, "HAIR"), E("button", 116, 102, 96, 22, "SAVE LOOK")]),
  pokepedia: () => S("PokéPedia", [E("window", 4, 4, 232, 152), E("text", 16, 16, 180, 16, "POKÉPEDIA"), E("window", 14, 38, 86, 102), E("text", 22, 48, 72, 80, "CREATURES\nMOVES\nABILITIES\nITEMS"), E("text", 116, 48, 100, 72, "Select a topic\nto browse your\nregional guide.")]),
};
export function newUITheme() {
  return {
    version: 2,
    name: "My interface",
    colours: {
      paper: "#f8f8e8",
      ink: "#283040",
      border: "#809060",
      accent: "#b8d878",
      danger: "#d86070",
    },
    screens: [UI_TEMPLATES.dialogue()],
  };
}
export function validateUITheme(t) {
  if (
    !t ||
    !Array.isArray(t.screens) ||
    !t.screens.length ||
    t.screens.length > 32
  )
    throw Error("Use 1–32 interface screens.");
  if (
    !t.colours ||
    Object.values(t.colours).some((c) => !/^#[0-9a-f]{6}$/i.test(c))
  )
    throw Error("Use six-digit theme colours.");
  const ids = new Set();
  for (const s of t.screens) {
    if (
      !s.id ||
      ids.has(s.id) ||
      !Array.isArray(s.elements) ||
      s.elements.length > 64
    )
      throw Error("Screen IDs must be unique and have up to 64 elements.");
    ids.add(s.id);
    for (const e of s.elements) {
      if (
        !["window", "text", "bar", "button", "image"].includes(e.type) ||
        ![e.x, e.y, e.width, e.height].every(Number.isInteger) ||
        e.x < 0 ||
        e.y < 0 ||
        e.width < 1 ||
        e.height < 1 ||
        e.x + e.width > 240 ||
        e.y + e.height > 160 ||
        !Object.hasOwn(t.colours, e.fill) ||
        !Object.hasOwn(t.colours, e.stroke)
      )
        throw Error("Keep every element on the 240 × 160 screen.");
    }
  }
  return { ...t, version: 2 };
}
export function uiThemeEditor(api) {
  let theme,
    screenIndex = 0,
    selected = 0,
    history = [],
    future = [],
    drag,
    sheetOpen = false,
    sheetTab = "element",
    view = "both",
    captures = {},
    gameAssets = null,
    sourceArt = null,
    romArt = null,
    useGameAssets = true,
    useGameColours = true,
    sourceColours = null,
    romColours = null,
    bagImage = null,
    game = "frlg",
    grid = false,
    snap = false,
    opened = 0;
  const VIEWS = { both: "Game + design", game: "Game only", design: "Design only" };
  const backdrop = () => captures[backdropKind(active())];
  const gameOnly = () => view === "game" && !!backdrop();
  const loadCapture = async (kind) => {
    captures[kind] = await loadScreenImage(await readCapture(api.db?.(), api.project().id, kind));
  };
  const $ = (s) => document.querySelector(s),
    esc = api.esc,
    active = () => theme.screens[screenIndex],
    current = () => active().elements[selected];
  const save = () => {
      theme = validateUITheme(theme);
      api.change(() => {
        const a = authoring(api.project());
        a.presentation ??= { texts: {}, scenes: [], playerLooks: [] };
        a.presentation.uiTheme = structuredClone(theme);
      });
    },
    change = (fn) => {
      const b = structuredClone(theme);
      try {
        fn();
        history.push(b);
        history = history.slice(-40);
        future = [];
        save();
        render();
      } catch (err) {
        theme = b;
        api.error(err);
      }
    };
  // Attached source wins; the opened ROM fills whatever it lacks.
  const mergeAssets = () => {
    const font = sourceArt?.font || romArt?.font || null, frame = sourceArt?.frame || romArt?.frame || null;
    gameAssets = font || frame ? { font, frame } : null;
  };
  // Say exactly which parts of the preview are the game's own, and from where.
  const gameNote = () => {
    if (!gameAssets) return `The preview font, window frame and backgrounds are PokéBacon stand-ins, not the game’s own graphics. ${api.session?.() ? "They could not be identified in this ROM" : "Open a ROM"}, or attach decomp source in Engine & source, to use the game’s own.`;
    if (!useGameAssets) return "Game graphics are off, so the font, frame and backgrounds are stand-ins.";
    const from = (where, art) => [art?.font && gameAssets.font === art.font && "font", art?.frame && gameAssets.frame === art.frame && "window frame"].filter(Boolean).map((part) => `the ${part}`).join(" and ") + ` from ${where}`;
    const parts = [from("your attached source", sourceArt), from("your ROM", romArt)].filter((text) => !text.startsWith(" "));
    return `Preview uses ${parts.join(", and ")}. Everything else is a stand-in.`;
  };
  const colourNote = () => {
    if (!useGameColours) return "Game text colours are off, so this screen uses your theme colours.";
    const where = sourceColours ? "your attached source" : romColours ? "your ROM" : null;
    return `Game screens print in ${where ? `the text colours from ${where}` : "the standard FireRed and Emerald text colours"}; a theme colour you change wins. Battle windows use stand-in colours.`;
  };
  // The ROM's own font and frame, with any frame recolour saved in the project.
  async function loadRomArt() {
    const bytes = api.session?.()?.reader.bytes;
    if (!bytes) return null;
    // Searching a large ROM takes a moment, so the first draw goes ahead of it.
    await new Promise((done) => setTimeout(done, 0));
    romColours = findTextColours(bytes);
    if (!readRomAssets(bytes)) return romColours ? { font: null, frame: null } : null;
    const colours = editsFor(api.project(), await digestBytes(bytes))?.startMenu?.frames?.[0];
    return readRomAssets(bytes, colours);
  }
  function render(first = false) {
    const s = active(),
      e = current(),
      types = ["window", "text", "bar", "button", "image"],
      tabs = [["element", "Element"], ["add", "Add"], ["screen", "Screen"], ["colours", "Colours"]],
      label = (k) => (k === "dex" ? "Pokédex" : k[0].toUpperCase() + k.slice(1)),
      adds = `<div class="chip-bar">${[...types, "cursor"].map((t) => `<button type="button" data-add="${t}">+ ${t}</button>`).join("")}</div>`,
      gameKinds = GAME_SCREENS.map(([k]) => k),
      templates = (keys, names) => `<div class="chip-bar">${keys.map((k) => `<button type="button" data-template="${k}">${esc(names?.[k] || label(k))}</button>`).join("")}</div>`;
    const panels = {
      element: () =>
        e
          ? `<label>Type<select id="type">${types.map((t) => `<option ${e.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></label><div class="field-row">${["x", "y", "width", "height"].map((k) => `<label>${k}<input data-field="${k}" type="number" value="${e[k]}"></label>`).join("")}</div><label>Text<textarea id="text">${esc(e.text || "")}</textarea></label><label>Binding<input id="binding" value="${esc(e.binding || "")}" placeholder="player_hp, money, badge_count"></label>${e.type === "bar" ? `<div class="field-row"><label>Preview value<input id="value" type="number" value="${e.value || 0}"></label><label>Maximum<input id="max" type="number" value="${e.max || 100}"></label></div>` : ""}<button type="button" id="apply" class="primary">Apply</button>`
          : `<p>${s.elements.length ? "Tap something on the screen to edit it." : "This screen has no elements. Open Add to place one."}</p>`,
      add: () =>
        `<h4>Game screens</h4><div class="chip-bar ui-game-pick" role="group" aria-label="Base game">${GAMES.map(([k, name]) => `<button type="button" data-game="${k}" aria-pressed="${game === k}" class="${game === k ? "active" : ""}">${name}</button>`).join("")}</div>${templates(gameKinds, Object.fromEntries(GAME_SCREENS))}<p class="ui-note">Placed like the standard game screens, with stand-in art. Check against your own game with a captured picture.</p><h4>Other templates</h4>${templates(Object.keys(UI_TEMPLATES).filter((k) => !gameKinds.includes(k)), { pc: "PC", pokepedia: "PokéPedia" })}<h4>Element</h4>${adds}`,
      screen: () => {
        const kind = backdropKind(s);
        return `<label>Name<input id="name" value="${esc(s.name)}"></label><div class="chip-bar"><button type="button" id="rename">Rename</button><button type="button" id="copy">Duplicate screen</button><button type="button" id="remove" ${theme.screens.length === 1 ? "disabled" : ""}>Delete screen</button></div><label>Stand-in background<select id="scene"><option value="">None</option>${SCENE_NAMES.map(([k, n]) => `<option value="${k}" ${k === s.scene ? "selected" : ""}>${n}</option>`).join("")}</select></label><label>Game screen behind preview<select id="backdrop"><option value="none">None</option>${CAPTURE_KINDS.map(([k, n]) => `<option value="${k}" ${k === kind ? "selected" : ""}>${n}</option>`).join("")}</select></label>${kind ? `<p id="backdropNote">${captures[kind] ? "Showing your captured picture. It is kept on this device only." : `No picture yet. In Playtest, open that screen in the game, tap Saves, then ${captureLabel(kind)}. You can also load a screenshot.`}</p><div class="chip-bar"><button type="button" id="shotLoad">Load screenshot</button>${captures[kind] ? `<button type="button" id="shotRemove">Remove picture</button>` : ""}</div><input hidden id="shotFile" type="file" accept="image/png,image/*">` : ""}`;
      },
      colours: () =>
        `<div class="field-row">${Object.entries(theme.colours).map(([k, v]) => `<label>${esc(k)}<input type="color" data-colour="${k}" value="${v}"></label>`).join("")}</div>`,
    };
    ((!first && api.modal.replace) || api.modal)(
      "Interface designer",
      `<div class="ui-top"><select id="screens" aria-label="Screen">${theme.screens.map((v, i) => `<option value="${i}" ${i === screenIndex ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>${backdrop() ? `<button type="button" id="uiView" aria-label="Preview shows ${VIEWS[view]}. Change view" title="${VIEWS[view]}">${view === "both" ? "◩" : view === "game" ? "■" : "□"}</button>` : ""}<button type="button" id="undo" aria-label="Undo" title="Undo" ${history.length ? "" : "disabled"}>↶</button><button type="button" id="redo" aria-label="Redo" title="Redo" ${future.length ? "" : "disabled"}>↷</button>${api.bagArt && /^bag-/.test(s.scene || "") ? `<button type="button" id="uiBagArt" class="ui-bag-art">Game Bag</button>` : ""}${api.startMenu && /^start-/.test(s.scene || "") ? `<button type="button" id="uiStartMenu" class="ui-bag-art">Game menu</button>` : ""}${api.trainerCard && /^trainer-/.test(s.scene || "") ? `<button type="button" id="uiTrainerCard" class="ui-bag-art">Game card</button>` : ""}${api.optionsScreen && /^options-/.test(s.scene || "") ? `<button type="button" id="uiOptionsScreen" class="ui-bag-art">Game options</button>` : ""}${api.battleMenu && /^battle/.test(s.scene || "") ? `<button type="button" id="uiBattleMenu" class="ui-bag-art">Game battle</button>` : ""}<details class="more-drop"><summary aria-label="More interface designer actions">More ▾</summary><div class="more-drop-list">${api.menuStudio ? `<button type="button" id="uiMenuStudio">Menu Studio · donor templates</button>` : ""}${api.bagArt ? `<button type="button" id="uiBagArtMore">Edit the game’s Bag</button>` : ""}${api.startMenu ? `<button type="button" id="uiStartMenuMore">Edit the game’s Start menu</button>` : ""}${api.trainerCard ? `<button type="button" id="uiTrainerCardMore">Edit the game’s Trainer Card</button>` : ""}${api.optionsScreen ? `<button type="button" id="uiOptionsScreenMore">Edit the game’s Options screen</button>` : ""}${api.battleMenu ? `<button type="button" id="uiBattleMenuMore">Edit the game’s Battle menu</button>` : ""}${api.healthBoxes ? `<button type="button" id="uiHealthBoxesMore">Edit the game’s health boxes</button>` : ""}${api.battlePanel ? `<button type="button" id="uiBattlePanelMore">Edit the game’s battle panel</button>` : ""}${api.romCheck ? `<button type="button" id="uiRomCheckMore">Check my ROM</button>` : ""}<button type="button" id="export">Export theme</button><button type="button" id="import">Import theme</button><button type="button" id="source">Engine source</button><button type="button" id="uiGrid" aria-pressed="${grid}">8 px grid: ${grid ? "on" : "off"}</button><button type="button" id="uiSnap" aria-pressed="${snap}">Snap to grid: ${snap ? "on" : "off"}</button>${gameAssets ? `<button type="button" id="uiGameArt" aria-pressed="${useGameAssets}">Game graphics: ${useGameAssets ? "on" : "off"}</button>` : ""}${s.scene ? `<button type="button" id="uiGameColours" aria-pressed="${useGameColours}">Game text colours: ${useGameColours ? "on" : "off"}</button>` : ""}<p>Drag an element to move it, or drag its pink corner to resize. Templates add new screens without replacing your work. Engine source is for a decomp integration, not a compiled-ROM patch. To compare with the real game, capture a screen in Playtest, or load a screenshot from the Screen tab. ${esc(gameNote())}${s.scene ? ` ${esc(colourNote())}` : ""}</p></div></details></div><input hidden id="themeFile" type="file" accept="application/json,.json"><div class="ui-stage"><canvas id="preview" width="240" height="160"></canvas></div><div id="uiSheet" class="author-sheet ui-sheet"><div class="ui-sheet-row"><button type="button" id="uiSheetToggle" aria-label="${sheetOpen ? "Close" : "Open"} element sheet" aria-expanded="${sheetOpen}">${sheetOpen ? "▾" : "▴"}</button><span id="uiSheetTitle">${e ? `${esc(label(e.type) + (e.text ? " · " + e.text.split("\n")[0] : ""))} <small>${e.x}, ${e.y}</small>` : "Tap an element"}</span>${e ? `<button type="button" id="clone" aria-label="Duplicate element" title="Duplicate">⧉</button><button type="button" id="front" aria-label="Bring element forward" title="Bring forward">⤒</button><button type="button" id="delete" aria-label="Delete element" title="Delete">✕</button>` : ""}</div>${sheetOpen ? `<div class="chip-bar">${tabs.map(([k, name]) => `<button type="button" data-sheet-tab="${k}" class="${sheetTab === k ? "active" : ""}">${name}</button>`).join("")}</div><div class="ui-sheet-body">${panels[sheetTab]()}</div>` : ""}</div>`,
      null,
      "Done",
    );
    $("#uiSheetToggle").onclick = () => {
      sheetOpen = !sheetOpen;
      render();
    };
    document.querySelectorAll("[data-sheet-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          sheetTab = b.dataset.sheetTab;
          render();
        }),
    );
    const c = $("#preview");
    paint(c);
    bind(c);
    document.querySelectorAll("[data-template]").forEach(
      (b) =>
        (b.onclick = () =>
          change(() => {
            const added = UI_TEMPLATES[b.dataset.template](game);
            theme.screens.push(added);
            screenIndex = theme.screens.length - 1;
            // Game screens open clean, with nothing outlined, and the sheet closed.
            selected = added.scene ? -1 : 0;
            if (added.scene) sheetOpen = false;
          })),
    );
    document.querySelectorAll("[data-add]").forEach(
      (b) =>
        (b.onclick = () =>
          change(() => {
            const type = b.dataset.add;
            s.elements.push(
              type === "cursor"
                ? E("text", 16, 16, 6, 14, "▶")
                : E(
                    type,
                    16,
                    16,
                    type === "text" ? 100 : 72,
                    type === "text" ? 16 : 24,
                    type === "button" ? "Button" : "Text",
                  ),
            );
            selected = s.elements.length - 1;
          })),
    );
    document.querySelectorAll("[data-game]").forEach(
      (b) =>
        (b.onclick = () => {
          game = b.dataset.game;
          render();
        }),
    );
    on_("#uiGameColours", "onclick", () => {
      useGameColours = !useGameColours;
      render();
    });
    on_("#uiMenuStudio", "onclick", () => api.menuStudio().catch(api.error));
    on_("#uiBagArt", "onclick", () => api.bagArt().catch(api.error));
    on_("#uiBagArtMore", "onclick", () => api.bagArt().catch(api.error));
    on_("#uiStartMenu", "onclick", () => api.startMenu().catch(api.error));
    on_("#uiStartMenuMore", "onclick", () => api.startMenu().catch(api.error));
    on_("#uiTrainerCard", "onclick", () => api.trainerCard().catch(api.error));
    on_("#uiTrainerCardMore", "onclick", () => api.trainerCard().catch(api.error));
    on_("#uiOptionsScreen", "onclick", () => api.optionsScreen().catch(api.error));
    on_("#uiOptionsScreenMore", "onclick", () => api.optionsScreen().catch(api.error));
    on_("#uiBattleMenu", "onclick", () => api.battleMenu().catch(api.error));
    on_("#uiBattleMenuMore", "onclick", () => api.battleMenu().catch(api.error));
    on_("#uiHealthBoxesMore", "onclick", () => api.healthBoxes().catch(api.error));
    on_("#uiBattlePanelMore", "onclick", () => api.battlePanel().catch(api.error));
    on_("#uiRomCheckMore", "onclick", () => api.romCheck().catch(api.error));
    on_("#uiGrid", "onclick", () => {
      grid = !grid;
      render();
    });
    on_("#uiSnap", "onclick", () => {
      snap = !snap;
      render();
    });
    on_("#scene", "onchange", (x) => change(() => (s.scene = x.target.value)));
    on_("#uiGameArt", "onclick", () => {
      useGameAssets = !useGameAssets;
      render();
    });
    on_("#uiView", "onclick", () => {
      view = view === "both" ? "game" : view === "game" ? "design" : "both";
      render();
    });
    on_("#backdrop", "onchange", (x) => change(() => (s.backdrop = x.target.value)));
    on_("#shotLoad", "onclick", () => $("#shotFile").click());
    const setCapture = async (kind, image) => {
      await writeCapture(api.db?.(), api.project().id, kind, image);
      await loadCapture(kind);
      view = "both";
      render();
    };
    on_("#shotFile", "onchange", async (x) => {
      try {
        const file = x.target.files[0];
        if (file) await setCapture(backdropKind(s), await screenshotPNG(file));
      } catch (err) {
        api.error(err);
      }
    });
    on_("#shotRemove", "onclick", () => setCapture(backdropKind(s), "").catch(api.error));
    $("#screens").onchange = (x) => {
      screenIndex = +x.target.value;
      selected = 0;
      render();
    };
    $("#undo").onclick = () => {
      future.push(structuredClone(theme));
      theme = history.pop();
      screenIndex = Math.min(screenIndex, theme.screens.length - 1);
      selected = 0;
      save();
      render();
    };
    $("#redo").onclick = () => {
      history.push(structuredClone(theme));
      theme = future.pop();
      screenIndex = Math.min(screenIndex, theme.screens.length - 1);
      selected = 0;
      save();
      render();
    };
    const on = (id, fn) => {
      const node = $(id);
      if (node) node.onclick = fn;
    };
    if (e) {
      on("#apply", () =>
        change(() => {
          for (const n of document.querySelectorAll("[data-field]"))
            e[n.dataset.field] = +n.value;
          e.type = $("#type").value;
          e.text = $("#text").value;
          e.binding = $("#binding").value;
          if ($("#value")) {
            e.value = +$("#value").value;
            e.max = +$("#max").value;
          }
        }));
      $("#clone").onclick = () =>
        change(() => {
          s.elements.push({
            ...structuredClone(e),
            id: uid(),
            x: Math.min(239, e.x + 4),
            y: Math.min(159, e.y + 4),
          });
          selected = s.elements.length - 1;
        });
      $("#delete").onclick = () =>
        change(() => {
          s.elements.splice(selected, 1);
          selected = Math.max(0, selected - 1);
        });
      $("#front").onclick = () =>
        change(() => {
          s.elements.push(s.elements.splice(selected, 1)[0]);
          selected = s.elements.length - 1;
        });
    }
    on("#rename", () =>
      change(() => (s.name = $("#name").value.trim() || s.name)));
    on("#copy", () =>
      change(() => {
        theme.screens.push({
          ...structuredClone(s),
          id: uid(),
          name: s.name + " copy",
        });
        screenIndex = theme.screens.length - 1;
        selected = 0;
      }));
    on("#remove", () =>
      change(() => {
        theme.screens.splice(screenIndex, 1);
        screenIndex = 0;
        selected = 0;
      }));
    document
      .querySelectorAll("[data-colour]")
      .forEach(
        (n) =>
          (n.onchange = () =>
            change(() => (theme.colours[n.dataset.colour] = n.value))),
      );
    $("#export").onclick = () =>
      api.save(
        new Blob([JSON.stringify(validateUITheme(theme), null, 2)], {
          type: "application/json",
        }),
        "pokebacon-ui-theme.json",
      );
    $("#import").onclick = () => $("#themeFile").click();
    $("#themeFile").onchange = async (x) => {
      try {
        const f = x.target.files[0];
        if (!f || f.size > 1e6) throw Error("Use a theme JSON below 1 MB.");
        const parsed = validateUITheme(JSON.parse(await f.text()));
        change(() => {
          theme = parsed;
          screenIndex = 0;
          selected = 0;
        });
      } catch (err) {
        api.error(err);
      }
    };
    $("#source").onclick = () =>
      api.save(
        makeZip(uiEngineSource(validateUITheme(theme))),
        "pokebacon-ui-engine-source.zip",
      );
  }
  function on_(selector, event, fn) {
    const node = $(selector);
    if (node) node[event] = fn;
  }
  function paint(c) {
    const x = c.getContext("2d"),
      e = current(),
      s = active();
    x.fillStyle = "#182028";
    x.fillRect(0, 0, 240, 160);
    const picture = view === "design" ? null : backdrop();
    if (picture) x.drawImage(picture, 0, 0, 240, 160);
    else {
      // Emerald-style games show the 64 × 64 bag sprite at 36, 34.
      const bag = /^bag-(rse|rocket)$/.test(s.scene || "") ? bagImage : null;
      x.realBag = !!bag;
      paintScene(x, s.scene);
      if (bag) x.drawImage(bag, 36, 34);
    }
    if (!gameOnly()) {
      x.save();
      if (picture) x.globalAlpha = 0.55;
      const art = useGameAssets ? gameAssets : null;
      const pitch = art?.font?.lineHeight || (/-(rse|rocket)$/.test(s.scene || "") ? 16 : STAND_IN_FONT.lineHeight);
      const inks = useGameColours ? previewInks(s.scene, theme.colours, newUITheme().colours, sourceColours || romColours) : null;
      paintUIDrawList(x, uiDrawList(theme, s, pitch), theme.colours.ink, art, inks);
      x.restore();
      if (!picture) paintScene(x, s.scene, "over");
    }
    if (grid) {
      x.fillStyle = "rgba(255,255,255,0.28)";
      for (let i = 8; i < 240; i += 8) x.fillRect(i, 0, 1, 160);
      for (let i = 8; i < 160; i += 8) x.fillRect(0, i, 240, 1);
    }
    if (e && !gameOnly()) {
      x.strokeStyle = "#ff6090";
      x.lineWidth = 1;
      x.strokeRect(e.x + 0.5, e.y + 0.5, e.width - 1, e.height - 1);
      x.fillStyle = "#ff6090";
      x.fillRect(e.x + e.width - 3, e.y + e.height - 3, 4, 4);
    }
  }
  function bind(c) {
    const point = (v) => {
      const b = c.getBoundingClientRect(),
        scale = Math.min(b.width / 240, b.height / 160);
      return {
        x: Math.round(
          (v.clientX - b.left - (b.width - 240 * scale) / 2) / scale,
        ),
        y: Math.round(
          (v.clientY - b.top - (b.height - 160 * scale) / 2) / scale,
        ),
      };
    };
    c.onpointerdown = (v) => {
      if (gameOnly()) return;
      const p = point(v);
      let hit = false;
      for (let i = active().elements.length - 1; i >= 0; i--) {
        const q = active().elements[i];
        if (
          p.x >= q.x &&
          p.y >= q.y &&
          p.x < q.x + q.width &&
          p.y < q.y + q.height
        ) {
          hit = true;
          selected = i;
          drag = {
            from: { ...q },
            before: structuredClone(theme),
            x: p.x,
            y: p.y,
            resize: p.x > q.x + q.width - 10 && p.y > q.y + q.height - 10,
          };
          c.setPointerCapture(v.pointerId);
          paint(c);
          break;
        }
      }
      if (!hit && selected !== -1) {
        selected = -1;
        render();
      }
    };
    c.onpointermove = (v) => {
      if (!drag) return;
      const p = point(v),
        q = current(),
        dx = p.x - drag.x,
        dy = p.y - drag.y,
        step = (n) => (snap ? Math.round(n / 8) * 8 : n),
        // A tap that does not move leaves the element where it is, even with snapping on.
        move = (from, d) => (d ? step(from + d) : from);
      if (drag.resize) {
        q.width = Math.max(1, Math.min(240 - q.x, move(drag.from.width, dx)));
        q.height = Math.max(1, Math.min(160 - q.y, move(drag.from.height, dy)));
      } else {
        q.x = Math.max(0, Math.min(240 - q.width, move(drag.from.x, dx)));
        q.y = Math.max(0, Math.min(160 - q.height, move(drag.from.y, dy)));
      }
      paint(c);
    };
    c.onpointerup = () => {
      if (drag) {
        if (JSON.stringify(drag.before) !== JSON.stringify(theme)) {
          history.push(drag.before);
          future = [];
          save();
        }
        drag = null;
        render();
      }
    };
  }
  return {
    open() {
      theme = validateUITheme(
        structuredClone(
          api.project().authoring?.presentation?.uiTheme || newUITheme(),
        ),
      );
      screenIndex = 0;
      selected = 0;
      history = [];
      future = [];
      sheetOpen = false;
      sheetTab = "element";
      view = "both";
      game = projectGame(api.project());
      grid = false;
      snap = false;
      captures = {};
      gameAssets = null;
      sourceArt = null;
      romArt = null;
      useGameAssets = true;
      useGameColours = true;
      sourceColours = null;
      romColours = null;
      bagImage = null;
      const run = ++opened;
      render(true);
      // The attached source can be large, so its graphics arrive after the first draw.
      Promise.resolve(api.source?.())
        .then(async (source) => {
          if (!(await source?.attached())) return null;
          const colours = sourceTextColours(source.state.files), assets = await readGameAssets(source.state.files);
          if (run === opened) sourceColours = colours;
          return assets || (colours && { font: null, frame: null });
        })
        .then((assets) => {
          if (run !== opened || !assets || !$("#preview")) return;
          sourceArt = assets;
          mergeAssets();
          render();
        })
        .catch(api.error);
      loadRomArt()
        .then((assets) => {
          if (run !== opened || !assets || !$("#preview")) return;
          romArt = assets;
          mergeAssets();
          render();
        })
        .catch(api.error);
      // The opened ROM's own bag picture, when there is one.
      Promise.resolve(api.bagPicture?.())
        .then((image) => {
          if (run !== opened || !image || !$("#preview")) return;
          bagImage = image;
          paint($("#preview"));
        })
        .catch(() => {});
      // Pictures load from device storage after the first draw.
      Promise.all(CAPTURE_KINDS.map(([kind]) => loadCapture(kind)))
        .then(() => {
          if ($("#preview") && Object.values(captures).some(Boolean)) render();
        })
        .catch(api.error);
    },
  };
}
