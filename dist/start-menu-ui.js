/* Start menu editor: move or narrow the opened ROM's own start menu and, for
 * Emerald, recolour its window frames. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { findGameFonts, chooseFonts, glyphCode } from "./bag-screen.js";
import { STAND_IN_FONT, STAND_IN_FRAME } from "./ui-gba.js";
import { findTextColours } from "./ui-text-colours.js";
import {
  WIDTH, HEIGHT, GAMES, clampRect, drawStartMenu, findStartMenu, frameColours, framePixels, gameOf,
  installStartMenu, limits, startMenuEditCount, windowRect,
} from "./start-menu.js";

const gbaColour = (hex) => "#" + [1, 3, 5].map((i) => Math.round((Math.round((parseInt(hex.slice(i, i + 2), 16) * 31) / 255) * 255) / 31).toString(16).padStart(2, "0")).join("");

/** Save a ROM copy holding only the start menu changes. */
export async function saveStartMenuROM(api, reader, name, edit) {
  if (!startMenuEditCount(edit)) throw Error("Change something first.");
  const { RomOutput } = await import("./rom-writer.js");
  const output = new RomOutput(reader.bytes);
  installStartMenu(output, reader.bytes, edit);
  await api.save(new Blob([output.bytes.slice(0, reader.bytes.length)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " start menu.gba");
}

// The game's own glyphs when the ROM stores them in a form we read, otherwise
// the stand-in pixel font.
export function glyphSource(bytes) {
  const fonts = chooseFonts(findGameFonts(bytes));
  if (fonts) {
    const font = fonts.heading || fonts.body;
    return {
      own: true,
      glyphs(text) {
        const pixels = [];
        let left = 0;
        for (const c of text) {
          const glyph = glyphCode(c), width = bytes[font.address + glyph];
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < width; x++) {
              const at = font.address + 0x200 + glyph * 64 + (y >> 3) * 32 + (x >> 3) * 16 + (y & 7) * 2;
              const v = ((bytes[at] | (bytes[at + 1] << 8)) >>> (14 - 2 * (x & 7))) & 3;
              if (v === 1 || v === 2) pixels.push([left + x, y, v === 1 ? 1 : 2]);
            }
          left += width;
        }
        return { width: left, pixels };
      },
    };
  }
  return {
    own: false,
    glyphs(text) {
      const pixels = [], { sheet, widths, charmap } = STAND_IN_FONT;
      let left = 0;
      for (const c of text) {
        const code = charmap.get(c) ?? charmap.get("?");
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < widths[code]; x++) {
            const v = sheet.pixels[(((code / 16) | 0) * 16 + y) * sheet.width + (code % 16) * 16 + x];
            if (v) pixels.push([left + x, y, v]);
          }
        left += widths[code];
      }
      return { width: left, pixels };
    },
  };
}

// A plain stand-in for the map behind the menu.
function backdrop(game) {
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const bar = game === "firered" && y >= 120;
      const colour = bar ? [0, 123, 198] : y >= 80 && y < 112 ? [216, 200, 144] : (x & 15) < 8 === (y & 15) < 8 ? [120, 192, 112] : [112, 184, 104];
      out.set([...colour, 255], (y * WIDTH + x) * 4);
    }
  return out;
}

export function startMenuEditor(api) {
  let rom = null,
    frame = 0,
    colour = 1,
    grid = false,
    drag = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.startMenu;
  const edit = () => structuredClone(saved() || {});

  async function load(session) {
    const bytes = session.reader.bytes, menu = findStartMenu(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), menu };
    if (!menu) return base;
    let items = GAMES[menu.game].labels;
    try {
      const { readEngineTexts } = await import("./engine-text.js");
      const rows = readEngineTexts(session.reader, session.id).filter((row) => row.group === "START menu");
      if (rows.length >= items.length) items = rows.slice(0, items.length).map((row) => row.text.replaceAll("{PLAYER}", "PLAYER"));
    } catch {
      /* the stock wording is shown instead */
    }
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", items, font: glyphSource(bytes), text: findTextColours(bytes) };
  }

  function frameFor(e) {
    const found = rom.menu.frames?.[frame];
    if (!found) return { pixels: STAND_IN_FRAME.sheet.pixels, colours: STAND_IN_FRAME.sheet.palette, pad: 4 };
    return { pixels: framePixels(rom.reader.bytes, found), colours: e?.frames?.[frame] || frameColours(rom.reader.bytes, found) };
  }

  function draw(e = saved()) {
    const canvas = $("#startCanvas");
    if (!canvas) return;
    const { game } = rom.menu, rect = windowRect(rom.menu, e);
    const picture = drawStartMenu(backdrop(game), game, { rect, items: rom.items, frame: frameFor(e), glyphs: rom.font.glyphs, ...rom.text && { ink: rom.text.ink, shadow: rom.text.shadow } });
    canvas.getContext("2d").putImageData(new ImageData(picture, WIDTH, HEIGHT), 0, 0);
    const overlay = $("#startOverlay"), o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    if (grid) {
      o.strokeStyle = "rgba(255,255,255,.35)";
      o.lineWidth = 1;
      o.beginPath();
      for (let i = 0; i <= WIDTH; i += 8) o.moveTo(i * s + 0.5, 0), o.lineTo(i * s + 0.5, overlay.height);
      for (let i = 0; i <= HEIGHT; i += 8) o.moveTo(0, i * s + 0.5), o.lineTo(overlay.width, i * s + 0.5);
      o.stroke();
    }
  }

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    if (next.window && ["left", "top", "width"].every((k) => next.window[k] === rom.menu.window[k])) delete next.window;
    for (const [i, colours] of Object.entries(next.frames || {})) if (colours.join() === frameColours(rom.reader.bytes, rom.menu.frames[+i]).join()) delete next.frames[i];
    if (next.frames && !Object.keys(next.frames).length) delete next.frames;
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (startMenuEditCount(next)) all.startMenu = next;
      else delete all.startMenu;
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

  // A value the code does not store on its own stays where the game put it.
  function move(e, wanted) {
    const next = clampRect(rom.menu, wanted);
    for (const key of ["left", "top", "width"]) if (rom.menu.window.sites[key] === null) next[key] = rom.menu.window[key];
    e.window = next;
  }

  function render() {
    const { menu } = rom, rect = windowRect(menu, saved()), range = limits(menu), body = $("#dialogBody")?.scrollTop;
    const colours = menu.frames ? frameFor(saved()).colours : null;
    const field = (key, label) => {
      const locked = menu.window.sites[key] === null || range[key][0] === range[key][1];
      return `<label>${label}<input type="number" inputmode="numeric" data-start="${key}" value="${rect[key]}" min="${range[key][0]}" max="${range[key][1]}" ${locked ? "disabled" : ""}></label>`;
    };
    api.modal.replace(
      "Start menu",
      `<div class="bag-art screen-editor">
<div class="screen-stage"><div class="screen-frame"><canvas id="startCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Start menu from your ROM"></canvas><canvas id="startOverlay" width="960" height="640" data-tool="windows"></canvas></div></div>
<div class="bag-tools"><button type="button" id="startUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="startRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="startGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button></div>
<div class="screen-windows"><fieldset><legend>Menu window</legend>${field("left", "Across")}${field("top", "Down")}${field("width", "Wide")}</fieldset><p class="ui-note">Numbers are in 8-pixel tiles. Drag the menu to move it; its text and cursor move with it. It can be made narrower but not wider.${GAMES[menu.game].tall === 18 ? " The full Emerald menu fills the screen’s height, so it cannot move down." : ""}</p></div>
${
  colours
    ? `<div class="chip-bar"><select id="startFrame" aria-label="Window frame">${menu.frames.map((_, i) => `<option value="${i}" ${i === frame ? "selected" : ""}>Frame ${i + 1}</option>`).join("")}</select><label class="bag-colour">Change this colour<input type="color" id="startColour" value="${colours[colour]}"></label></div>
<div class="bag-palette" role="group" aria-label="Frame colours">${colours.map((c, i) => (i ? `<button type="button" data-start-colour="${i}" aria-label="Colour ${i + 1}" aria-pressed="${i === colour}" class="${i === colour ? "active" : ""}" style="--swatch:${c}"></button>` : "")).join("")}</div>
<p class="ui-note">The game uses whichever frame the player picks in Options (Frame 1 at the start). New colours show on every window drawn with that frame.</p>`
    : ""
}
<div class="chip-bar"><button type="button" id="startReset" ${startMenuEditCount(saved()) ? "" : "disabled"}>Restore original</button></div>
<button type="button" id="startSaveROM" class="primary">Save ROM copy with my menu</button>
<p class="ui-note">The position comes from your ROM’s own code. The map behind is a stand-in, and ${rom.text ? "the text colours are from your ROM" : "the text colours are the standard ones"}.${rom.font.own ? "" : " The lettering is a stand-in because this ROM’s font could not be read."}${menu.frames ? "" : " The window border is a stand-in."} Check the result in Playtest.</p></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#startOverlay");
    const tile = (event) => {
      const r = overlay.getBoundingClientRect();
      return [Math.floor(((event.clientX - r.left) / r.width) * 30), Math.floor(((event.clientY - r.top) / r.height) * 20)];
    };
    overlay.onpointerdown = (event) => {
      const [x, y] = tile(event), w = windowRect(rom.menu, saved());
      if (x < w.left - 1 || x > w.left + w.width || y < w.top - 1 || y > w.top + GAMES[rom.menu.game].tall) return;
      event.preventDefault();
      drag = { edit: edit(), window: w, from: [x, y] };
      overlay.setPointerCapture(event.pointerId);
    };
    overlay.onpointermove = (event) => {
      if (!drag) return;
      const [x, y] = tile(event), w = drag.window;
      move(drag.edit, { left: w.left + x - drag.from[0], top: w.top + y - drag.from[1], width: w.width });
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
    document.querySelectorAll("[data-start]").forEach(
      (input) =>
        (input.onchange = () => {
          const e = edit();
          move(e, { ...windowRect(rom.menu, e), [input.dataset.start]: +input.value });
          commit(e);
        }),
    );
    document.querySelectorAll("[data-start-colour]").forEach((b) => (b.onclick = () => ((colour = +b.dataset.startColour), render())));
    if ($("#startFrame")) $("#startFrame").onchange = (event) => ((frame = +event.target.value), render());
    const change = $("#startColour");
    if (change)
      change.onchange = () => {
        const e = edit(), colours = frameFor(e).colours.slice();
        colours[colour] = gbaColour(change.value);
        (e.frames ??= {})[frame] = colours;
        commit(e);
      };
    click("#startUndo", () => step(undo, redo));
    click("#startRedo", () => step(redo, undo));
    click("#startGrid", () => ((grid = !grid), render()));
    click("#startReset", () => commit({}));
    click("#startSaveROM", () => saveStartMenuROM(api, rom.reader, rom.name, saved()));
  }

  async function open() {
    if (!api.session()) {
      api.modal("Start menu", `<p>Open your GBA ROM first. Its own start menu loads here.</p><button type="button" id="startOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#startOpenROM").onclick = () => api.pickROM("startmenu");
      return;
    }
    api.modal("Start menu", "<p>Reading the start menu…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      frame = 0;
      colour = 1;
      undo = [];
      redo = [];
    }
    if (!rom.menu) {
      api.modal.replace(
        "Start menu",
        `<p>${rom.game ? `This ROM looks like ${GAMES[rom.game].name}, but its start menu is built differently, so it cannot be edited safely. Nothing has been changed.` : "Start menu editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
