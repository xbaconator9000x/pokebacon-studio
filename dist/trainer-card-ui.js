/* Trainer Card editor: move the opened ROM's own card text and trainer picture. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { gameOf } from "./start-menu.js";
import { glyphSource } from "./start-menu-ui.js";
import { findTextColours } from "./ui-text-colours.js";
import {
  WIDTH, HEIGHT, GAMES, PARTS, cardRect, clampPosition, drawTrainerCard, findTrainerCard, installTrainerCard, trainerCardEditCount,
} from "./trainer-card.js";

/** Save a ROM copy holding only the Trainer Card changes. */
export async function saveTrainerCardROM(api, reader, name, edit) {
  if (!trainerCardEditCount(edit)) throw Error("Change something first.");
  const { RomOutput } = await import("./rom-writer.js");
  const output = new RomOutput(reader.bytes);
  installTrainerCard(output, reader.bytes, edit);
  await api.save(new Blob([output.bytes.slice(0, reader.bytes.length)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " trainer card.gba");
}

export function trainerCardEditor(api) {
  let rom = null,
    part = "picture",
    grid = false,
    drag = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.trainerCard;
  const edit = () => structuredClone(saved() || {});

  async function load(session) {
    const bytes = session.reader.bytes, card = findTrainerCard(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), card };
    if (!card) return base;
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", font: glyphSource(bytes), text: findTextColours(bytes) };
  }

  function draw(e = saved()) {
    const canvas = $("#cardCanvas");
    if (!canvas) return;
    const picture = drawTrainerCard(new Uint8ClampedArray(WIDTH * HEIGHT * 4), { card: rom.card, edit: e, glyphs: rom.font.glyphs, ...rom.text && { ink: rom.text.ink, shadow: rom.text.shadow } });
    canvas.getContext("2d").putImageData(new ImageData(picture, WIDTH, HEIGHT), 0, 0);
    const overlay = $("#cardOverlay"), o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    if (grid) {
      o.strokeStyle = "rgba(255,255,255,.35)";
      o.lineWidth = 1;
      o.beginPath();
      for (let i = 0; i <= WIDTH; i += 8) o.moveTo(i * s + 0.5, 0), o.lineTo(i * s + 0.5, overlay.height);
      for (let i = 0; i <= HEIGHT; i += 8) o.moveTo(0, i * s + 0.5), o.lineTo(overlay.width, i * s + 0.5);
      o.stroke();
    }
    const r = cardRect(rom.card, e, part);
    o.strokeStyle = "#ffcc33";
    o.lineWidth = 4;
    o.strokeRect(r.left * 8 * s + 2, r.top * 8 * s + 2, r.width * 8 * s - 4, r.height * 8 * s - 4);
  }

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    for (const [id] of PARTS) if (next[id] && next[id].left === rom.card.windows[id].left && next[id].top === rom.card.windows[id].top) delete next[id];
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (trainerCardEditCount(next)) all.trainerCard = next;
      else delete all.trainerCard;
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
    const { card } = rom, body = $("#dialogBody")?.scrollTop;
    const fields = PARTS.map(([id, label]) => {
      const r = cardRect(card, saved(), id);
      const field = (key, name, max) =>
        `<label>${name}<input type="number" inputmode="numeric" data-card="${id}.${key}" value="${r[key]}" min="0" max="${max}" ${max ? "" : "disabled"}></label>`;
      return `<fieldset><legend>${label}</legend>${field("left", "Across", 30 - r.width)}${field("top", "Down", 20 - r.height)}</fieldset>`;
    }).join("");
    api.modal.replace(
      "Trainer Card",
      `<div class="bag-art screen-editor">
<div class="screen-stage"><div class="screen-frame"><canvas id="cardCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Trainer Card window positions from your ROM"></canvas><canvas id="cardOverlay" width="960" height="640" data-tool="windows"></canvas></div></div>
<div class="bag-tools"><button type="button" id="cardUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="cardRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="cardGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button></div>
<div class="chip-bar"><select id="cardPart" aria-label="Window to drag">${PARTS.map(([id, label]) => `<option value="${id}" ${id === part ? "selected" : ""}>Drag: ${label}</option>`).join("")}</select></div>
<div class="screen-windows">${fields}<p class="ui-note">Numbers are in 8-pixel tiles. The card text moves as one block and has very little room to move.</p></div>
<div class="chip-bar"><button type="button" id="cardReset" ${trainerCardEditCount(saved()) ? "" : "disabled"}>Restore original</button></div>
<button type="button" id="cardSaveROM" class="primary">Save ROM copy with my card</button>
<p class="ui-note">The two positions come from your ROM. The card artwork, heading and player picture are stand-ins, and the words are placed as on the standard ${GAMES[card.game].name} card, in ${rom.text ? "your ROM’s" : "the standard"} text colours.${rom.font.own ? "" : " The lettering is a stand-in because this ROM’s font could not be read."} Check the result in Playtest.</p></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#cardOverlay");
    const tile = (event) => {
      const r = overlay.getBoundingClientRect();
      return [Math.floor(((event.clientX - r.left) / r.width) * 30), Math.floor(((event.clientY - r.top) / r.height) * 20)];
    };
    overlay.onpointerdown = (event) => {
      const [x, y] = tile(event), w = cardRect(rom.card, saved(), part);
      if (x < w.left || x >= w.left + w.width || y < w.top || y >= w.top + w.height) return;
      event.preventDefault();
      drag = { edit: edit(), window: w, from: [x, y] };
      overlay.setPointerCapture(event.pointerId);
    };
    overlay.onpointermove = (event) => {
      if (!drag) return;
      const [x, y] = tile(event), w = drag.window;
      drag.edit[part] = clampPosition(rom.card, part, { left: w.left + x - drag.from[0], top: w.top + y - drag.from[1] });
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
    document.querySelectorAll("[data-card]").forEach(
      (input) =>
        (input.onchange = () => {
          const [id, key] = input.dataset.card.split("."), e = edit();
          part = id;
          e[id] = clampPosition(rom.card, id, { ...cardRect(rom.card, e, id), [key]: +input.value });
          commit(e);
        }),
    );
    $("#cardPart").onchange = (event) => ((part = event.target.value), render());
    click("#cardUndo", () => step(undo, redo));
    click("#cardRedo", () => step(redo, undo));
    click("#cardGrid", () => ((grid = !grid), render()));
    click("#cardReset", () => commit({}));
    click("#cardSaveROM", () => saveTrainerCardROM(api, rom.reader, rom.name, saved()));
  }

  async function open() {
    if (!api.session()) {
      api.modal("Trainer Card", `<p>Open your GBA ROM first. Its own Trainer Card positions load here.</p><button type="button" id="cardOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#cardOpenROM").onclick = () => api.pickROM("trainercard");
      return;
    }
    api.modal("Trainer Card", "<p>Reading the Trainer Card…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      part = "picture";
      undo = [];
      redo = [];
    }
    if (!rom.card) {
      api.modal.replace(
        "Trainer Card",
        `<p>${rom.game ? `This ROM looks like ${GAMES[rom.game].name}, but its Trainer Card is set up differently, so it cannot be edited safely. Nothing has been changed.` : "Trainer Card editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
