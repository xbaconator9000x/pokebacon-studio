/* Battle panel editor: draw the opened ROM's own battle boxes and selection arrow. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { gameOf } from "./start-menu.js";
import { PARTS, VIEWS, battleRect, findBattleMenu } from "./battle-menu.js";
import {
  ARROW_TILES, BAND, WIDTH, arrowPixels, battlePanelEditCount, drawPanel, findBattlePanel, installBattlePanel, panelCell,
  panelPalette, seeThroughTiles, tilePixels,
} from "./battle-panel.js";

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const toColour = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// The console stores five bits per channel; show exactly what will be written.
const gbaColour = (hex) => "#" + toColour(hex).map((v) => Math.round((Math.round((v * 31) / 255) * 255) / 31).toString(16).padStart(2, "0")).join("");

/** Save a ROM copy holding only the battle panel changes. */
export async function saveBattlePanelROM(api, reader, name, edit) {
  if (!battlePanelEditCount(edit)) throw Error("Change something first.");
  const { RomOutput, findPackedPointerSites } = await import("./rom-writer.js");
  api.toast("Finding room in the ROM…");
  const output = new RomOutput(reader.bytes, { packedPointerSites: await findPackedPointerSites(reader) });
  installBattlePanel(output, reader.bytes, edit);
  const end = Math.max(reader.bytes.length, ...output.allocations.map((a) => a.address + a.length));
  await api.save(new Blob([output.bytes.slice(0, end)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " battle panel.gba");
}

export function battlePanelEditor(api) {
  let rom = null,
    view = "action",
    tool = "draw",
    zoom = false,
    colour = 1,
    bank = 0,
    stroke = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.battlePanel;
  const edit = () => structuredClone(saved() || {});

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    for (const [tile, pixels] of Object.entries(next.tiles || {})) if (same(pixels, tilePixels(rom.panel, null, +tile))) delete next.tiles[tile];
    if (next.tiles && !Object.keys(next.tiles).length) delete next.tiles;
    if (next.palette && same(next.palette, rom.panel.palette)) delete next.palette;
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (battlePanelEditCount(next)) all.battlePanel = next;
      else delete all.battlePanel;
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

  const size = () => (view === "arrow" ? [8, 16] : [WIDTH, BAND]);

  function draw(e = saved()) {
    const canvas = $("#panelCanvas");
    if (!canvas) return;
    const [w, h] = size(), picture = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) picture.set((((i % w) >> 2) + ((i / w / 4) | 0)) & 1 ? [52, 54, 64, 255] : [40, 42, 50, 255], i * 4);
    if (view === "arrow") {
      const colours = panelPalette(rom.panel, e);
      arrowPixels(rom.panel, e).forEach((v, i) => v && picture.set([...toColour(colours[v]), 255], i * 4));
    } else drawPanel(picture, rom.panel, e, view);
    canvas.getContext("2d").putImageData(new ImageData(picture, w, h), 0, 0);
    const overlay = $("#panelOverlay");
    if (view === "arrow" || !rom.screen) return;
    // Where the game writes text: drawing there is covered.
    const o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    o.strokeStyle = "#ffcc33";
    o.lineWidth = 2;
    o.setLineDash([10, 8]);
    for (const [id, , at] of PARTS) {
      if (at !== view) continue;
      const r = battleRect(rom.screen, editsFor(api.project(), rom.hash)?.battleMenu, id);
      o.strokeRect(r.left * 8 * s + 1, (r.top - 14) * 8 * s + 1, r.width * 8 * s - 2, r.height * 8 * s - 2);
    }
  }

  function render() {
    const colours = panelPalette(rom.panel, saved()), body = $("#dialogBody")?.scrollTop, arrow = view === "arrow";
    const set = arrow ? 0 : bank;
    const views = [...VIEWS, ["arrow", "Selection arrow"]];
    const tools = [["draw", "Draw"], ["pick", "Pick"], ...(arrow ? [] : [["hand", "Move"]])];
    api.modal.replace(
      "Battle panel",
      `<div class="bag-art screen-editor">
<div class="chip-bar" role="group" aria-label="Picture">${views.map(([id, label]) => `<button type="button" data-panel-view="${id}" aria-pressed="${id === view}" class="${id === view ? "active" : ""}">${label}</button>`).join("")}</div>
<div class="screen-stage ${zoom && !arrow ? "zoomed" : ""}"><div class="screen-frame panel-frame${arrow ? " arrow" : ""}"><canvas id="panelCanvas" width="${size()[0]}" height="${size()[1]}" aria-label="Pixel editor for the battle ${arrow ? "selection arrow" : "panel"}"></canvas><canvas id="panelOverlay" width="960" height="192" data-tool="${tool}"></canvas></div></div>
<div class="bag-tools">${tools.map(([k, n]) => `<button type="button" data-panel-tool="${k}" aria-pressed="${tool === k}" class="${tool === k ? "active" : ""}">${n}</button>`).join("")}${arrow ? "" : `<button type="button" id="panelZoom" aria-pressed="${zoom}" class="${zoom ? "active" : ""}">Zoom</button>`}<button type="button" id="panelUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="panelRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button></div>
${arrow ? "" : `<div class="chip-bar" role="group" aria-label="Colour set">${[0, 1].map((n) => `<button type="button" data-panel-bank="${n}" aria-pressed="${n === bank}" class="${n === bank ? "active" : ""}">Colour set ${n + 1}</button>`).join("")}</div>`}
<div class="bag-palette" role="group" aria-label="Colours">${colours.slice(set * 16, set * 16 + 16).map((c, i) => `<button type="button" data-colour-index="${i}" aria-label="${i ? "Colour " + i : "Transparent"}" aria-pressed="${i === colour}" class="${i === colour ? "active" : ""}${i ? "" : " clear"}" style="--swatch:${i ? c : "transparent"}"></button>`).join("")}<label class="bag-colour">Change<input type="color" id="panelColour" value="${colours[set * 16 + colour]}" ${colour ? "" : "disabled"}></label></div>
<div class="chip-bar"><button type="button" id="panelReset" ${battlePanelEditCount(saved()) ? "" : "disabled"}>Restore original</button></div>
<button type="button" id="panelSaveROM" class="primary">Save ROM copy with my battle panel</button>
<p class="ui-note">${arrow ? "This is the arrow beside the highlighted choice, with the box colour behind it." : "These are the boxes from your ROM. The game builds them from small repeated squares, so one change can show in several places. Each square uses one of the two colour sets. Text covers the dashed areas."} Check the result in Playtest.</p></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#panelOverlay"), [w, h] = size();
    const at = (event) => {
      const r = overlay.getBoundingClientRect();
      const x = Math.floor(((event.clientX - r.left) / r.width) * w), y = Math.floor(((event.clientY - r.top) / r.height) * h);
      return x >= 0 && x < w && y >= 0 && y < h ? [x, y] : null;
    };
    const cell = ([x, y]) => (view === "arrow" ? { tile: ARROW_TILES[y >> 3], bank: 0, pixel: (y & 7) * 8 + x } : panelCell(rom.panel, view, x, y));
    const dot = (p) => {
      const c = cell(p);
      if (rom.locked.has(c.tile)) return false;
      stroke.edit.tiles ??= {};
      stroke.edit.tiles[c.tile] ??= Array.from(tilePixels(rom.panel, null, c.tile));
      stroke.edit.tiles[c.tile][c.pixel] = colour;
      return true;
    };
    const line = ([x0, y0], [x1, y1]) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) dot([Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)]);
    };
    overlay.onpointerdown = (event) => {
      const p = tool !== "hand" && at(event);
      if (!p) return;
      event.preventDefault();
      const c = cell(p);
      if (tool === "pick") {
        colour = tilePixels(rom.panel, saved(), c.tile)[c.pixel];
        bank = c.bank;
        tool = "draw";
        return render();
      }
      if (rom.locked.has(c.tile)) return api.toast("That square is also the see-through part of the battle screen, so it cannot be drawn on.");
      bank = c.bank;
      stroke = { edit: edit(), last: p };
      overlay.setPointerCapture(event.pointerId);
      dot(p);
      draw(stroke.edit);
    };
    overlay.onpointermove = (event) => {
      const p = stroke && at(event);
      if (!p) return;
      line(stroke.last, p);
      stroke.last = p;
      draw(stroke.edit);
    };
    overlay.onpointerup = overlay.onpointercancel = () => {
      if (!stroke) return;
      const done = stroke.edit;
      stroke = null;
      commit(done);
    };
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.onclick = () => Promise.resolve().then(fn).catch(api.error);
    };
    const each = (name, fn) => document.querySelectorAll(`[data-${name}]`).forEach((b) => (b.onclick = () => (fn(b), render())));
    each("panel-view", (b) => ((view = b.dataset.panelView), (tool = "draw")));
    each("panel-tool", (b) => (tool = b.dataset.panelTool));
    each("panel-bank", (b) => (bank = +b.dataset.panelBank));
    each("colour-index", (b) => (colour = +b.dataset.colourIndex));
    $("#panelColour").onchange = (event) => {
      const next = edit();
      next.palette = panelPalette(rom.panel, next).slice();
      next.palette[(view === "arrow" ? 0 : bank) * 16 + colour] = gbaColour(event.target.value);
      commit(next);
    };
    click("#panelZoom", () => ((zoom = !zoom), render()));
    click("#panelUndo", () => step(undo, redo));
    click("#panelRedo", () => step(redo, undo));
    click("#panelReset", () => commit({}));
    click("#panelSaveROM", () => saveBattlePanelROM(api, rom.reader, rom.name, saved()));
  }

  async function load(session) {
    const bytes = session.reader.bytes, panel = findBattlePanel(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), panel };
    if (!panel) return base;
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", screen: findBattleMenu(bytes), locked: seeThroughTiles(panel) };
  }

  async function open() {
    if (!api.session()) {
      api.modal("Battle panel", `<p>Open your GBA ROM first. Its own battle boxes and arrow load here.</p><button type="button" id="panelOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#panelOpenROM").onclick = () => api.pickROM("battlepanel");
      return;
    }
    api.modal("Battle panel", "<p>Reading the battle panel…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      view = "action";
      tool = "draw";
      undo = [];
      redo = [];
    }
    if (!rom.panel) {
      api.modal.replace(
        "Battle panel",
        `<p>${rom.game ? "The battle panel in this ROM could not be identified for certain, so it cannot be edited safely. Nothing has been changed." : "Battle panel editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
