/* Bag screen editor: draw on the opened ROM's own Bag screen and move its
 * text windows. The preview is built the way the game builds it. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { findBagArt, findPocketNames, readBagSheet, nearestIndex, installBagArt } from "./bag-art.js";
import {
  WIDTH, HEIGHT, WINDOW_NAMES, cellBank, cellPixels, chooseFonts, encodeBackground, findBagScreen, findGameFonts,
  installBagScreen, lockedCells, paletteColours, renderBagScreen, screenEditCount, windowRects,
} from "./bag-screen.js";

const SAMPLE = [["Ability Capsule", 61], ["Ability Patch", 7], ["Max Repel", 78], ["Black Flute", 1], ["Blue Flute", 1], ["Red Flute", 1], ["White Flute", 1], ["Yellow Flute", 1]];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const gbaColour = (hex) => "#" + rgb(hex).map((v) => Math.round((Math.round((v * 31) / 255) * 255) / 31).toString(16).padStart(2, "0")).join("");
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Save a ROM copy holding only the Bag changes. */
export async function saveBagROM(api, reader, name, edits) {
  if (!screenEditCount(edits?.bagScreen) && !Object.keys(edits?.bag || {}).length) throw Error("Change something first.");
  const { RomOutput, findPackedPointerSites } = await import("./rom-writer.js");
  api.toast("Finding room in the ROM…");
  const output = new RomOutput(reader.bytes, { packedPointerSites: await findPackedPointerSites(reader) });
  if (edits.bag) installBagArt(output, reader.bytes, edits.bag);
  installBagScreen(output, reader.bytes, edits.bagScreen);
  const end = Math.max(reader.bytes.length, ...output.allocations.map((a) => a.address + a.length));
  await api.save(new Blob([output.bytes.slice(0, end)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " bag.gba");
}

export function bagScreenEditor(api, { openPictures }) {
  let rom = null,
    tool = "draw",
    colour = 11, // 0-31: two rows of sixteen
    pocket = 0,
    zoom = false,
    grid = false,
    words = true,
    stroke = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.bagScreen;
  const edit = () => structuredClone(saved() || {});
  const colours = (e = saved()) => e?.palette || paletteColours(rom.screen);

  async function load(session) {
    const bytes = session.reader.bytes;
    const screen = findBagScreen(bytes);
    if (!screen) return { reader: session.reader, screen: null };
    const sheets = findBagArt(bytes);
    const sheet = sheets.reduce((a, s) => (s.frames > a.frames ? s : a));
    const pockets = sheet.frames - 1;
    return {
      reader: session.reader,
      hash: await digestBytes(bytes),
      name: session.reader.filename || "game.gba",
      screen,
      fonts: chooseFonts(findGameFonts(bytes)),
      sheet,
      art: readBagSheet(bytes, sheet),
      pockets,
      names: findPocketNames(bytes, pockets) || Array.from({ length: pockets }, (_, i) => "Pocket " + (i + 1)),
      locked: lockedCells(screen, pockets),
    };
  }

  function bagPicture() {
    const art = editsFor(api.project(), rom.hash)?.bag?.[rom.sheet.row];
    const frame = rom.sheet.pocketFrames?.[pocket] ?? pocket + 1;
    return { pixels: art?.frames?.[frame] || rom.art.frames[frame], colours: art?.palette || rom.art.palette };
  }
  function image(e = saved(), withText = words) {
    return renderBagScreen(rom.reader.bytes, rom.screen, e, {
      pockets: rom.pockets,
      pocket,
      pocketName: rom.names[pocket],
      items: SAMPLE,
      description: "Changes a\nPokémon’s Ability.",
      fonts: rom.fonts,
      bag: bagPicture(),
      text: withText,
    });
  }

  function draw(e = saved()) {
    const canvas = $("#screenCanvas");
    if (!canvas) return;
    const x = canvas.getContext("2d");
    x.putImageData(new ImageData(image(e), WIDTH, HEIGHT), 0, 0);
    const overlay = $("#screenOverlay"), o = overlay.getContext("2d"), s = overlay.width / WIDTH;
    o.clearRect(0, 0, overlay.width, overlay.height);
    if (grid) {
      o.strokeStyle = "rgba(255,255,255,.28)";
      o.lineWidth = 1;
      o.beginPath();
      for (let i = 0; i <= WIDTH; i += 8) o.moveTo(i * s + 0.5, 0), o.lineTo(i * s + 0.5, overlay.height);
      for (let i = 0; i <= HEIGHT; i += 8) o.moveTo(0, i * s + 0.5), o.lineTo(overlay.width, i * s + 0.5);
      o.stroke();
    }
    if (tool === "windows")
      windowRects(rom.screen, e).forEach((w, i) => {
        o.strokeStyle = o.fillStyle = ["#ff6f61", "#4cc9f0", "#9ef01a"][i];
        o.lineWidth = 3;
        o.strokeRect(w.left * 8 * s, w.top * 8 * s, w.width * 8 * s, w.height * 8 * s);
        o.font = "bold 18px Inter, sans-serif";
        o.fillText(WINDOW_NAMES[i], w.left * 8 * s + 6, w.top * 8 * s + 20);
      });
  }

  /* Stored changes only keep what differs from the ROM. */
  function write(next) {
    const original = paletteColours(rom.screen);
    for (const [cell, p] of Object.entries(next.cells || {})) if (same(p, cellPixels(rom.screen, +cell))) delete next.cells[cell];
    if (next.palette && same(next.palette, original)) delete next.palette;
    for (const [i, w] of Object.entries(next.windows || {})) {
      const o = rom.screen.windows[i];
      if (["left", "top", "width", "height"].every((k) => o[k] === w[k])) delete next.windows[i];
    }
    for (const key of ["cells", "windows"]) if (next[key] && !Object.keys(next[key]).length) delete next[key];
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      if (screenEditCount(next)) all.bagScreen = next;
      else delete all.bagScreen;
    });
  }
  function commit(next) {
    encodeBackground(rom.screen, next); // refuse a drawing the game cannot hold
    undo.push(edit());
    undo = undo.slice(-40);
    redo = [];
    write(next);
    render();
  }
  function step(from, to) {
    const entry = from.pop();
    if (!entry) return;
    to.push(edit());
    write(entry);
    render();
  }

  /* A cell can only use its own row of sixteen colours. */
  function valueFor(cell, wanted, list) {
    const bank = cellBank(rom.screen, cell);
    if (Math.floor(wanted / 16) === bank) return wanted % 16;
    const target = rgb(list[wanted]);
    return nearestIndex(list.slice(bank * 16, bank * 16 + 16), target);
  }
  function setPixel(e, x, y, wanted, list) {
    const cell = (y >> 3) * 30 + (x >> 3);
    if (rom.locked.has(cell)) return;
    e.cells ??= {};
    const p = (e.cells[cell] ??= cellPixels(rom.screen, cell));
    p[(y & 7) * 8 + (x & 7)] = valueFor(cell, wanted, list);
  }
  function keyAt(e, x, y) {
    const cell = (y >> 3) * 30 + (x >> 3);
    const value = (e.cells?.[cell] || cellPixels(rom.screen, cell))[(y & 7) * 8 + (x & 7)];
    return value ? cellBank(rom.screen, cell) * 16 + value : 0;
  }
  function fill(x, y) {
    const e = edit(), list = colours(e), from = keyAt(e, x, y), seen = new Uint8Array(WIDTH * HEIGHT), queue = [[x, y]];
    while (queue.length) {
      const [px, py] = queue.pop();
      if (px < 0 || py < 0 || px >= WIDTH || py >= HEIGHT || seen[py * WIDTH + px]) continue;
      seen[py * WIDTH + px] = 1;
      if (keyAt(e, px, py) !== from) continue;
      setPixel(e, px, py, colour, list);
      queue.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    commit(e);
  }

  async function importPNG(file) {
    const picture = await createImageBitmap(file);
    try {
      if (picture.width !== WIDTH || picture.height !== HEIGHT) throw Error("Choose a 240 × 160 picture.");
      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const x = canvas.getContext("2d", { willReadFrequently: true });
      x.drawImage(picture, 0, 0);
      const data = x.getImageData(0, 0, WIDTH, HEIGHT).data, e = edit(), list = colours(e);
      e.cells = {};
      for (let cell = 0; cell < 600; cell++) {
        if (rom.locked.has(cell)) continue;
        const bank = cellBank(rom.screen, cell), row = list.slice(bank * 16, bank * 16 + 16), p = [];
        for (let i = 0; i < 64; i++) {
          const at = (((cell / 30) | 0) * 8 + (i >> 3)) * WIDTH * 4 + ((cell % 30) * 8 + (i & 7)) * 4;
          p.push(data[at + 3] < 128 ? 0 : nearestIndex(row, [data[at], data[at + 1], data[at + 2]]));
        }
        e.cells[cell] = p;
      }
      commit(e);
      api.toast("Picture matched to the Bag screen’s colours.");
    } finally {
      picture.close();
    }
  }
  function exportPNG() {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const data = renderBagScreen(rom.reader.bytes, rom.screen, saved(), { pockets: rom.pockets, pocket, text: false });
    canvas.getContext("2d").putImageData(new ImageData(data, WIDTH, HEIGHT), 0, 0);
    canvas.toBlob((blob) => api.save(blob, "bag-screen.png").catch?.(api.error), "image/png");
  }

  const tabs = () => `<div class="chip-bar" role="group" aria-label="Bag editor"><button type="button" class="active" aria-pressed="true">Screen</button><button type="button" id="screenPictures" aria-pressed="false">Pocket pictures</button></div>`;

  function render() {
    const list = colours(), windows = windowRects(rom.screen, saved()), scroll = $(".screen-stage");
    const at = scroll ? [scroll.scrollLeft, scroll.scrollTop] : [0, 0], body = $("#dialogBody")?.scrollTop;
    const tools = [["draw", "Draw"], ["fill", "Fill"], ["pick", "Pick"], ...(rom.screen.windows ? [["windows", "Windows"]] : []), ...(zoom ? [["hand", "Scroll"]] : [])];
    const swatches = (from) => list.slice(from, from + 16).map((c, i) => `<button type="button" data-screen-colour="${from + i}" aria-label="Colour ${from + i + 1}" aria-pressed="${from + i === colour}" class="${from + i === colour ? "active" : ""}" style="--swatch:${c}"></button>`).join("");
    api.modal.replace(
      "Bag screen",
      `<div class="bag-art screen-editor">${tabs()}
<div class="screen-stage${zoom ? " zoomed" : ""}"><div class="screen-frame"><canvas id="screenCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Bag screen from your ROM"></canvas><canvas id="screenOverlay" width="960" height="640" data-tool="${tool}"></canvas></div></div>
<div class="bag-tools">${tools.map(([k, n]) => `<button type="button" data-screen-tool="${k}" aria-pressed="${tool === k}" class="${tool === k ? "active" : ""}">${n}</button>`).join("")}<button type="button" id="screenUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="screenRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button></div>
<div class="chip-bar"><button type="button" id="screenZoom" aria-pressed="${zoom}" class="${zoom ? "active" : ""}">Zoom</button><button type="button" id="screenGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button>${rom.fonts ? `<button type="button" id="screenText" aria-pressed="${words}" class="${words ? "active" : ""}">Sample text</button>` : ""}<select id="screenPocket" aria-label="Pocket shown">${rom.names.map((n, i) => `<option value="${i}" ${i === pocket ? "selected" : ""}>${api.esc(n)}</option>`).join("")}</select></div>
${
  tool === "windows"
    ? `<div class="screen-windows">${windows
        .map((w, i) => `<fieldset><legend>${WINDOW_NAMES[i]}</legend>${[["left", "Across"], ["top", "Down"], ["width", "Wide"], ["height", "Tall"]].map(([k, n]) => `<label>${n}<input type="number" inputmode="numeric" data-window="${i}" data-side="${k}" value="${w[k]}" min="${k === "width" || k === "height" ? 1 : 0}"></label>`).join("")}</fieldset>`)
        .join("")}<p class="ui-note">Numbers are in 8-pixel tiles. Drag a box on the screen to move its text. A window can be made smaller, but not bigger than the original.</p></div>`
    : `<div class="bag-palette" role="group" aria-label="Panel colours">${swatches(0)}</div><div class="bag-palette" role="group" aria-label="Text and dot colours">${swatches(16)}</div><div class="chip-bar"><label class="bag-colour">Change this colour<input type="color" id="screenColour" value="${list[colour]}"></label></div>`
}
<div class="chip-bar"><button type="button" id="screenImport">Import 240 × 160 PNG</button><button type="button" id="screenExport">Export PNG</button><button type="button" id="screenReset" ${screenEditCount(saved()) ? "" : "disabled"}>Restore original</button><input type="file" id="screenFile" accept="image/png" hidden></div>
<button type="button" id="screenSaveROM" class="primary">Save ROM copy with my Bag</button>
<p class="ui-note">This is your ROM’s Bag screen, drawn from its own graphics${rom.fonts ? " and font" : ""}. The item icon and the small arrows are added by the game on top. Changes are saved in your project and included in Export.${rom.fonts ? "" : " This ROM’s font could not be read, so text is not shown."}</p></div>`,
      null,
      "Done",
    );
    draw();
    bind();
    const stage = $(".screen-stage");
    stage.scrollLeft = at[0];
    stage.scrollTop = at[1];
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const overlay = $("#screenOverlay");
    const point = (event) => {
      const r = overlay.getBoundingClientRect();
      const x = Math.floor(((event.clientX - r.left) / r.width) * WIDTH), y = Math.floor(((event.clientY - r.top) / r.height) * HEIGHT);
      return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT ? [x, y] : null;
    };
    const line = ([x0, y0], [x1, y1]) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), list = colours(stroke.edit);
      for (let i = 0; i <= n; i++) setPixel(stroke.edit, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), colour, list);
    };
    overlay.onpointerdown = (event) => {
      const p = point(event);
      if (!p || tool === "hand") return;
      event.preventDefault();
      try {
        const e = edit();
        if (tool === "pick") {
          colour = keyAt(e, p[0], p[1]);
          tool = "draw";
          return render();
        }
        if (tool === "fill") return fill(p[0], p[1]);
        if (tool === "windows") {
          const rects = windowRects(rom.screen, e), tx = p[0] >> 3, ty = p[1] >> 3;
          // The smallest box under the finger wins, so inner ones stay reachable.
          const hit = rects.map((w, i) => ({ ...w, i })).filter((w) => tx >= w.left && tx < w.left + w.width && ty >= w.top && ty < w.top + w.height).sort((a, b) => a.width * a.height - b.width * b.height)[0];
          if (!hit) return;
          stroke = { edit: e, window: hit, from: [tx, ty] };
        } else {
          stroke = { edit: e, last: p };
          line(p, p);
          draw(stroke.edit);
        }
        overlay.setPointerCapture(event.pointerId);
      } catch (error) {
        api.error(error);
      }
    };
    overlay.onpointermove = (event) => {
      const p = stroke && point(event);
      if (!p) return;
      if (stroke.window) {
        const w = stroke.window;
        stroke.edit.windows ??= {};
        stroke.edit.windows[w.i] = {
          left: Math.max(0, Math.min(30 - w.width, w.left + (p[0] >> 3) - stroke.from[0])),
          top: Math.max(0, Math.min(20 - w.height, w.top + (p[1] >> 3) - stroke.from[1])),
          width: w.width,
          height: w.height,
        };
      } else {
        line(stroke.last, p);
        stroke.last = p;
      }
      draw(stroke.edit);
    };
    overlay.onpointerup = overlay.onpointercancel = () => {
      if (!stroke) return;
      const done = stroke.edit;
      stroke = null;
      try {
        commit(done);
      } catch (error) {
        api.error(error);
        render();
      }
    };
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.onclick = () => Promise.resolve().then(fn).catch(api.error);
    };
    document.querySelectorAll("[data-screen-tool]").forEach((b) => (b.onclick = () => ((tool = b.dataset.screenTool), render())));
    document.querySelectorAll("[data-screen-colour]").forEach((b) => (b.onclick = () => ((colour = +b.dataset.screenColour), render())));
    document.querySelectorAll("[data-window]").forEach(
      (input) =>
        (input.onchange = () => {
          const i = +input.dataset.window, side = input.dataset.side, e = edit();
          const old = rom.screen.windows[i], w = { ...windowRects(rom.screen, e)[i] };
          const size = side === "width" || side === "height";
          const most = size ? old[side] : side === "left" ? 30 - w.width : 20 - w.height;
          w[side] = Math.max(size ? 1 : 0, Math.min(most, Math.round(+input.value) || 0));
          w.left = Math.min(w.left, 30 - w.width);
          w.top = Math.min(w.top, 20 - w.height);
          (e.windows ??= {})[i] = w;
          commit(e);
        }),
    );
    const change = $("#screenColour");
    if (change)
      change.onchange = () => {
        const e = edit();
        e.palette = colours(e).slice();
        e.palette[colour] = gbaColour(change.value);
        commit(e);
      };
    $("#screenPocket").onchange = (event) => ((pocket = +event.target.value), render());
    click("#screenPictures", openPictures);
    click("#screenUndo", () => step(undo, redo));
    click("#screenRedo", () => step(redo, undo));
    click("#screenZoom", () => {
      zoom = !zoom;
      if (!zoom && tool === "hand") tool = "draw";
      render();
    });
    click("#screenGrid", () => ((grid = !grid), render()));
    click("#screenText", () => ((words = !words), render()));
    click("#screenReset", () => commit({}));
    click("#screenImport", () => $("#screenFile").click());
    $("#screenFile").onchange = (event) => event.target.files[0] && importPNG(event.target.files[0]).catch(api.error);
    click("#screenExport", exportPNG);
    click("#screenSaveROM", () => saveBagROM(api, rom.reader, rom.name, editsFor(api.project(), rom.hash)));
  }

  async function ready() {
    const session = api.session();
    if (!session) return false;
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      pocket = 0;
      undo = [];
      redo = [];
    }
    return !!rom.screen;
  }

  async function open() {
    if (!api.session()) {
      api.modal("Bag screen", `<p>Open your GBA ROM first. Its own Bag screen loads here.</p><button type="button" id="bagOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#bagOpenROM").onclick = () => api.pickROM("bag");
      return;
    }
    api.modal("Bag screen", "<p>Reading the Bag screen…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (!(await ready())) {
      api.modal.replace("Bag screen", `<div class="bag-art">${tabs()}<p>This ROM’s Bag screen is arranged differently, so it cannot be edited yet. Emerald style Bags are supported. The pocket pictures may still work.</p></div>`, null, "Done");
      $("#screenPictures").onclick = () => Promise.resolve(openPictures()).catch(api.error);
      return;
    }
    render();
  }

  /** The screen as a canvas, with saved changes, for the interface preview. */
  async function picture() {
    if (!(await ready())) return null;
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.getContext("2d").putImageData(new ImageData(image(saved(), true), WIDTH, HEIGHT), 0, 0);
    return canvas;
  }

  return { open, picture };
}
