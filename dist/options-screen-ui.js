/* Options screen editor: move the opened ROM's own Options text windows. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { findStartMenu, findWindowFrames, frameColours, framePixels, gameOf } from "./start-menu.js";
import { glyphSource } from "./start-menu-ui.js";
import { STAND_IN_FRAME } from "./ui-gba.js";
import { STANDARD, findTextColours } from "./ui-text-colours.js";
import {
  WIDTH, HEIGHT, GAMES, clampPosition, drawOptionsScreen, findOptionsScreen, installOptionsScreen, optionsEditCount, optionsRect,
} from "./options-screen.js";

/** Save a ROM copy holding only the Options screen changes. */
export async function saveOptionsROM(api, reader, name, edit) {
  if (!optionsEditCount(edit)) throw Error("Change something first.");
  const { RomOutput } = await import("./rom-writer.js");
  const output = new RomOutput(reader.bytes);
  installOptionsScreen(output, reader.bytes, edit);
  await api.save(new Blob([output.bytes.slice(0, reader.bytes.length)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " options screen.gba");
}

export function optionsScreenEditor(api) {
  let rom = null,
    part = "list",
    grid = false,
    drag = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.options;
  const edit = () => structuredClone(saved() || {});

  const parts = () => GAMES[rom.screen.game].parts;

  async function load(session) {
    const bytes = session.reader.bytes, screen = findOptionsScreen(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), screen };
    if (!screen) return base;
    let labels;
    try {
      const { readEngineTexts } = await import("./engine-text.js");
      const rows = readEngineTexts(session.reader, session.id).filter((row) => row.group === "Options");
      if (rows.length >= 7) labels = rows.slice(0, 7).map((row) => row.text);
    } catch {
      /* the stock wording is shown instead */
    }
    // Emerald's first selectable frame is the one a new game uses.
    const frames = screen.game === "emerald" ? findStartMenu(bytes)?.frames || findWindowFrames(bytes) : null;
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", labels, frame: frames?.[0], font: glyphSource(bytes), text: findTextColours(bytes) };
  }

  function frameFor() {
    if (!rom.frame) return { pixels: STAND_IN_FRAME.sheet.pixels, colours: STAND_IN_FRAME.sheet.palette, pad: 4 };
    // Frame colours changed in the Start menu editor show here too.
    const changed = editsFor(api.project(), rom.hash)?.startMenu?.frames?.[0];
    return { pixels: framePixels(rom.reader.bytes, rom.frame), colours: changed || frameColours(rom.reader.bytes, rom.frame) };
  }

  function colours() {
    const c = rom.text || STANDARD;
    return { ink: c.ink, shadow: c.shadow, chosen: c.red, chosenShadow: c.redShadow };
  }

  function draw(e = saved()) {
    const canvas = $("#optionsCanvas");
    if (!canvas) return;
    const picture = drawOptionsScreen(new Uint8ClampedArray(WIDTH * HEIGHT * 4), { screen: rom.screen, edit: e, labels: rom.labels, frame: frameFor(), glyphs: rom.font.glyphs, ...colours() });
    canvas.getContext("2d").putImageData(new ImageData(picture, WIDTH, HEIGHT), 0, 0);
    const overlay = $("#optionsOverlay"), o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    if (grid) {
      o.strokeStyle = "rgba(255,255,255,.35)";
      o.lineWidth = 1;
      o.beginPath();
      for (let i = 0; i <= WIDTH; i += 8) o.moveTo(i * s + 0.5, 0), o.lineTo(i * s + 0.5, overlay.height);
      for (let i = 0; i <= HEIGHT; i += 8) o.moveTo(0, i * s + 0.5), o.lineTo(overlay.width, i * s + 0.5);
      o.stroke();
    }
    const r = optionsRect(rom.screen, e, part);
    o.strokeStyle = "#ffcc33";
    o.lineWidth = 4;
    o.strokeRect(r.left * 8 * s + 2, r.top * 8 * s + 2, r.width * 8 * s - 4, r.height * 8 * s - 4);
  }

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    for (const [id] of parts()) if (next[id] && next[id].left === rom.screen.windows[id].left && next[id].top === rom.screen.windows[id].top) delete next[id];
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (optionsEditCount(next)) all.options = next;
      else delete all.options;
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
      const r = optionsRect(screen, saved(), id);
      const field = (key, name, max) =>
        `<label>${name}<input type="number" inputmode="numeric" data-options="${id}.${key}" value="${r[key]}" min="0" max="${max}" ${max ? "" : "disabled"}></label>`;
      return `<fieldset><legend>${label}</legend>${field("left", "Across", 30 - r.width)}${field("top", "Down", 20 - r.height)}</fieldset>`;
    }).join("");
    api.modal.replace(
      "Options screen",
      `<div class="bag-art screen-editor layout-font-editor">
<div class="layout-preview-column"><div class="screen-stage"><div class="screen-frame"><canvas id="optionsCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Options screen window positions from your ROM"></canvas><canvas id="optionsOverlay" width="960" height="640" data-tool="windows"></canvas></div></div>
<div class="bag-tools"><button type="button" id="optionsUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="optionsRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="optionsGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button></div></div><div class="layout-controls-column">
<div class="chip-bar"><select id="optionsPart" aria-label="Window to drag">${parts().map(([id, label]) => `<option value="${id}" ${id === part ? "selected" : ""}>Drag: ${label}</option>`).join("")}</select></div>
<div class="screen-windows">${fields}<p class="ui-note">Numbers are in 8-pixel tiles. Only the text windows move. The game draws the frames around them from its code, so a moved window can cover part of a frame.</p></div>
<div class="chip-bar"><button type="button" id="optionsReset" ${optionsEditCount(saved()) ? "" : "disabled"}>Restore original</button></div>
<button type="button" id="optionsSaveROM" class="primary">Save ROM copy with my Options screen</button>
<p class="ui-note">The window positions come from your ROM. The background, frame places and choices are as on the standard ${GAMES[screen.game].name} screen, with ${rom.text ? "text colours from your ROM" : "the standard text colours"}.${rom.font.own ? "" : " The lettering is a stand-in because this ROM’s font could not be read."}${rom.frame ? "" : " The frame border is a stand-in."} Check the result in Playtest.</p></div></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#optionsOverlay");
    const tile = (event) => {
      const r = overlay.getBoundingClientRect();
      return [Math.floor(((event.clientX - r.left) / r.width) * 30), Math.floor(((event.clientY - r.top) / r.height) * 20)];
    };
    overlay.onpointerdown = (event) => {
      const [x, y] = tile(event), w = optionsRect(rom.screen, saved(), part);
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
    document.querySelectorAll("[data-options]").forEach(
      (input) =>
        (input.onchange = () => {
          const [id, key] = input.dataset.options.split("."), e = edit();
          part = id;
          e[id] = clampPosition(rom.screen, id, { ...optionsRect(rom.screen, e, id), [key]: +input.value });
          commit(e);
        }),
    );
    $("#optionsPart").onchange = (event) => ((part = event.target.value), render());
    click("#optionsUndo", () => step(undo, redo));
    click("#optionsRedo", () => step(redo, undo));
    click("#optionsGrid", () => ((grid = !grid), render()));
    click("#optionsReset", () => commit({}));
    click("#optionsSaveROM", () => saveOptionsROM(api, rom.reader, rom.name, saved()));
  }

  async function open() {
    if (!api.session()) {
      api.modal("Options screen", `<p>Open your GBA ROM first. Its own Options screen positions load here.</p><button type="button" id="optionsOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#optionsOpenROM").onclick = () => api.pickROM("optionsscreen");
      return;
    }
    api.modal("Options screen", "<p>Reading the Options screen…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      part = "list";
      undo = [];
      redo = [];
    }
    if (!rom.screen) {
      api.modal.replace(
        "Options screen",
        `<p>${rom.game ? `This ROM looks like ${GAMES[rom.game].name}, but its Options screen is set up differently, so it cannot be edited safely. Nothing has been changed.` : "Options screen editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
