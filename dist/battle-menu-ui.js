/* Battle menu editor: move the opened ROM's own battle text windows. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { gameOf } from "./start-menu.js";
import { glyphSource } from "./start-menu-ui.js";
import { BOX_WIDTH, boxPixels, findHealthBoxes } from "./health-boxes.js";
import { findBattlePanel } from "./battle-panel.js";
import {
  WIDTH, HEIGHT, GAMES, PARTS, VIEWS, battleMenuEditCount, battleRect, clampPosition, drawBattleMenu, findBattleMenu, installBattleMenu, messageInks,
} from "./battle-menu.js";

/** Save a ROM copy holding only the battle menu changes. */
export async function saveBattleMenuROM(api, reader, name, edit) {
  if (!battleMenuEditCount(edit)) throw Error("Change something first.");
  const { RomOutput } = await import("./rom-writer.js");
  const output = new RomOutput(reader.bytes);
  installBattleMenu(output, reader.bytes, edit);
  await api.save(new Blob([output.bytes.slice(0, reader.bytes.length)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " battle menu.gba");
}

export function battleMenuEditor(api) {
  let rom = null,
    part = "actions",
    view = "action",
    grid = false,
    drag = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.battleMenu;
  const edit = () => structuredClone(saved() || {});

  const parts = () => PARTS.filter((p) => p[2] === view);

  // The ROM's own health boxes, with any saved drawing, for the preview.
  function boxes() {
    const found = findHealthBoxes(rom.reader.bytes);
    if (!found) return null;
    const changes = editsFor(api.project(), rom.hash)?.healthBoxes;
    const one = (id) => ({ width: BOX_WIDTH, pixels: changes?.pictures?.[id] || boxPixels(found.pictures.find((p) => p.id === id)), palette: changes?.palette || found.palette });
    return { foe: one("foe"), player: one("player") };
  }

  // The ROM's own panel and arrow, with any saved drawing.
  function art() {
    const panel = findBattlePanel(rom.reader.bytes);
    return panel && { panel, edit: editsFor(api.project(), rom.hash)?.battlePanel };
  }

  async function load(session) {
    const bytes = session.reader.bytes, screen = findBattleMenu(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), screen };
    if (!screen) return base;
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", font: glyphSource(bytes) };
  }

  function draw(e = saved()) {
    const canvas = $("#battleCanvas");
    if (!canvas) return;
    const picture = drawBattleMenu(new Uint8ClampedArray(WIDTH * HEIGHT * 4), { screen: rom.screen, edit: e, view, glyphs: rom.font.glyphs, boxes: boxes(), art: art() });
    canvas.getContext("2d").putImageData(new ImageData(picture, WIDTH, HEIGHT), 0, 0);
    const overlay = $("#battleOverlay"), o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    if (grid) {
      o.strokeStyle = "rgba(255,255,255,.35)";
      o.lineWidth = 1;
      o.beginPath();
      for (let i = 0; i <= WIDTH; i += 8) o.moveTo(i * s + 0.5, 0), o.lineTo(i * s + 0.5, overlay.height);
      for (let i = 0; i <= HEIGHT; i += 8) o.moveTo(0, i * s + 0.5), o.lineTo(overlay.width, i * s + 0.5);
      o.stroke();
    }
    const r = battleRect(rom.screen, e, part);
    o.strokeStyle = "#ffcc33";
    o.lineWidth = 4;
    o.strokeRect(r.left * 8 * s + 2, r.top * 8 * s + 2, r.width * 8 * s - 4, r.height * 8 * s - 4);
  }

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    for (const [id] of PARTS) if (next[id] && next[id].left === rom.screen.windows[id].left && next[id].top === rom.screen.windows[id].top) delete next[id];
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (battleMenuEditCount(next)) all.battleMenu = next;
      else delete all.battleMenu;
    });
  }
  function commit(next) {
    const before = edit();
    write(next);
    if (JSON.stringify(before) !== JSON.stringify(edit())) {
      undo.push(before);
      undo = undo.slice(-40);
      redo = [];
    }
    render();
  }
  function step(from, to) {
    const entry = from.pop();
    if (!entry) return;
    to.push(edit());
    write(entry);
    render();
  }

  function render() {
    const { screen } = rom, body = $("#dialogBody")?.scrollTop;
    const fields = parts().map(([id, label]) => {
      const r = battleRect(screen, saved(), id);
      const field = (key, name, max) =>
        `<label>${name}<input type="number" inputmode="numeric" data-battle="${id}.${key}" value="${r[key]}" min="0" max="${max}" ${max ? "" : "disabled"}></label>`;
      return `<fieldset><legend>${label}</legend>${field("left", "Across", 30 - r.width)}${field("top", "Down", 20 - r.height)}</fieldset>`;
    }).join("");
    api.modal.replace(
      "Battle menu",
      `<div class="bag-art screen-editor">
<div class="chip-bar" role="group" aria-label="Battle view">${VIEWS.map(([id, label]) => `<button type="button" data-view="${id}" aria-pressed="${id === view}" class="${id === view ? "active" : ""}">${label}</button>`).join("")}</div>
<div class="screen-stage"><div class="screen-frame"><canvas id="battleCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Battle menu window positions from your ROM"></canvas><canvas id="battleOverlay" width="960" height="640" data-tool="windows"></canvas></div></div>
<div class="bag-tools"><button type="button" id="battleUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="battleRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="battleGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button></div>
<div class="chip-bar"><select id="battlePart" aria-label="Window to drag">${parts().map(([id, label]) => `<option value="${id}" ${id === part ? "selected" : ""}>Drag: ${label}</option>`).join("")}</select></div>
<div class="screen-windows">${fields}<p class="ui-note">Numbers are in 8-pixel tiles. Only the text moves. The panel, its frames and the selection arrow stay where the game draws them, so moved text can cover them or leave the arrow behind.</p></div>
<div class="chip-bar"><button type="button" id="battleReset" ${battleMenuEditCount(saved()) ? "" : "disabled"}>Restore original</button>${api.healthBoxes ? `<button type="button" id="battleBoxes">Health box pictures</button>` : ""}${api.battlePanel ? `<button type="button" id="battlePanel">Panel and arrow pictures</button>` : ""}</div>
<button type="button" id="battleSaveROM" class="primary">Save ROM copy with my battle menu</button>
<p class="ui-note">The window positions come from your ROM. ${!art() ? "The scene, panel, colours and arrow are stand-ins for" : messageInks(screen, art()) ? "The panel, arrow and message lettering colours are from your ROM. The scene and the choice and move lettering colours are stand-ins for" : "The panel and arrow are from your ROM. The scene and text colours are stand-ins for"} the standard ${GAMES[screen.game].name} battle screen. ${boxes() ? "The health box pictures are from your ROM, placed roughly." : "The health boxes are stand-ins too."}${rom.font.own ? "" : " The lettering is a stand-in because this ROM’s font could not be read."} Health boxes cannot be moved yet. Check the result in Playtest.</p></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#battleOverlay");
    const tile = (event) => {
      const r = overlay.getBoundingClientRect();
      return [Math.floor(((event.clientX - r.left) / r.width) * 30), Math.floor(((event.clientY - r.top) / r.height) * 20)];
    };
    overlay.onpointerdown = (event) => {
      const [x, y] = tile(event), w = battleRect(rom.screen, saved(), part);
      if (x < w.left || x >= w.left + w.width || y < w.top || y >= w.top + w.height) return;
      event.preventDefault();
      drag = { edit: edit(), window: w, from: [x, y] };
      overlay.setPointerCapture(event.pointerId);
    };
    overlay.onpointermove = (event) => {
      if (!drag) return;
      const [x, y] = tile(event), w = drag.window;
      drag.edit[part] = clampPosition(rom.screen, part, { left: w.left + x - drag.from[0], top: w.top + y - drag.from[1] });
      draw(drag.edit);
    };
    overlay.onpointerup = overlay.onpointercancel = () => {
      if (!drag) return;
      const done = drag.edit;
      drag = null;
      commit(done);
    };
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.onclick = () => Promise.resolve().then(fn).catch(api.error);
    };
    document.querySelectorAll("[data-battle]").forEach(
      (input) =>
        (input.onchange = () => {
          const [id, key] = input.dataset.battle.split("."), e = edit();
          part = id;
          e[id] = clampPosition(rom.screen, id, { ...battleRect(rom.screen, e, id), [key]: +input.value });
          commit(e);
        }),
    );
    $("#battlePart").onchange = (event) => ((part = event.target.value), render());
    document.querySelectorAll("[data-view]").forEach(
      (button) =>
        (button.onclick = () => {
          view = button.dataset.view;
          part = view === "action" ? "actions" : parts()[0][0];
          render();
        }),
    );
    click("#battleUndo", () => step(undo, redo));
    click("#battleRedo", () => step(redo, undo));
    click("#battleGrid", () => ((grid = !grid), render()));
    click("#battleReset", () => commit({}));
    click("#battleBoxes", () => api.healthBoxes());
    click("#battlePanel", () => api.battlePanel());
    click("#battleSaveROM", () => saveBattleMenuROM(api, rom.reader, rom.name, saved()));
  }

  async function open() {
    if (!api.session()) {
      api.modal("Battle menu", `<p>Open your GBA ROM first. Its own battle menu positions load here.</p><button type="button" id="battleOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#battleOpenROM").onclick = () => api.pickROM("battlescreen");
      return;
    }
    api.modal("Battle menu", "<p>Reading the battle menu…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      part = "actions";
      view = "action";
      undo = [];
      redo = [];
    }
    if (!rom.screen) {
      api.modal.replace(
        "Battle menu",
        `<p>${rom.game ? `This ROM looks like ${GAMES[rom.game].name}, but its battle menu is set up differently, so it cannot be edited safely. Nothing has been changed.` : "Battle menu editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
