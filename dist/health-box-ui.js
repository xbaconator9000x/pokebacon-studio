/* Health box editor: draw the opened ROM's own battle health boxes. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { gameOf } from "./start-menu.js";
import { fillPixels } from "./sprite-workbench.js";
import { nearestIndex } from "./bag-art.js";
import { BOX_WIDTH, boxPixels, findHealthBoxes, healthBoxEditCount, installHealthBoxes } from "./health-boxes.js";

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const toColour = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// The console stores five bits per channel; show exactly what will be written.
const gbaColour = (hex) => "#" + toColour(hex).map((v) => Math.round((Math.round((v * 31) / 255) * 255) / 31).toString(16).padStart(2, "0")).join("");

/** Save a ROM copy holding only the health box changes. */
export async function saveHealthBoxROM(api, reader, name, edit) {
  if (!healthBoxEditCount(edit)) throw Error("Change something first.");
  const { RomOutput, findPackedPointerSites } = await import("./rom-writer.js");
  api.toast("Finding room in the ROM…");
  const output = new RomOutput(reader.bytes, { packedPointerSites: await findPackedPointerSites(reader) });
  installHealthBoxes(output, reader.bytes, edit);
  const end = Math.max(reader.bytes.length, ...output.allocations.map((a) => a.address + a.length));
  await api.save(new Blob([output.bytes.slice(0, end)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " health boxes.gba");
}

export function healthBoxEditor(api) {
  let rom = null,
    box = "player",
    tool = "draw",
    colour = 1,
    pixels = null,
    stroke = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);

  const saved = () => editsFor(api.project(), rom.hash)?.healthBoxes;
  const picture = () => rom.found.pictures.find((p) => p.id === box);
  const original = (id = box) => rom.original.get(id);
  const current = (id = box) => Array.from(saved()?.pictures?.[id] || original(id));
  const palette = () => (saved()?.palette || rom.found.palette).slice();

  function store(mutate) {
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      const edit = structuredClone(all.healthBoxes || {});
      edit.pictures ??= {};
      mutate(edit);
      if (!Object.keys(edit.pictures).length) delete edit.pictures;
      if (healthBoxEditCount(edit)) all.healthBoxes = edit;
      else delete all.healthBoxes;
    });
  }
  function write(id, next) {
    store((edit) => {
      if (same(next, original(id))) delete edit.pictures[id];
      else edit.pictures[id] = Array.from(next); // plain arrays survive saving
    });
  }
  function apply(next) {
    const before = current();
    if (same(before, next)) return;
    write(box, next);
    undo.push({ id: box, before, after: next.slice() });
    undo = undo.slice(-40);
    redo = [];
    render();
  }
  function step(from, to, side) {
    const entry = from.pop();
    if (!entry) return;
    box = entry.id;
    write(entry.id, entry[side]);
    to.push(entry);
    render();
  }

  function paint(canvas, data, background = null) {
    const x = canvas.getContext("2d"), image = x.createImageData(canvas.width, canvas.height), colours = palette();
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (!v && !background) continue;
      const [r, g, b] = v ? toColour(colours[v]) : background(i % BOX_WIDTH, (i / BOX_WIDTH) | 0);
      image.data.set([r, g, b, 255], i * 4);
    }
    x.putImageData(image, 0, 0);
  }
  const checker = (X, Y) => (((X >> 2) + (Y >> 2)) & 1 ? [52, 54, 64] : [40, 42, 50]);
  const redraw = () => paint($("#boxCanvas"), pixels, checker);

  async function importPNG(file) {
    const image = await createImageBitmap(file);
    try {
      const { height } = picture();
      if (image.width !== BOX_WIDTH || image.height !== height) throw Error(`Choose a ${BOX_WIDTH} × ${height} picture.`);
      const canvas = document.createElement("canvas");
      canvas.width = BOX_WIDTH;
      canvas.height = height;
      const x = canvas.getContext("2d", { willReadFrequently: true });
      x.drawImage(image, 0, 0);
      const data = x.getImageData(0, 0, BOX_WIDTH, height).data, colours = palette();
      apply(Array.from({ length: BOX_WIDTH * height }, (_, i) => (data[i * 4 + 3] < 128 ? 0 : nearestIndex(colours, [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]))));
      api.toast("Picture matched to the health box’s 16 colours.");
    } finally {
      image.close();
    }
  }
  function exportPNG() {
    const canvas = document.createElement("canvas");
    canvas.width = BOX_WIDTH;
    canvas.height = picture().height;
    paint(canvas, current());
    canvas.toBlob((blob) => api.save(blob, `health-box-${box}.png`).catch?.(api.error), "image/png");
  }

  function render() {
    pixels = current();
    const colours = palette(), changed = saved()?.pictures || {}, body = $("#dialogBody")?.scrollTop, { height } = picture();
    const tools = [["draw", "Draw"], ["erase", "Erase"], ["fill", "Fill"], ["pick", "Pick"]];
    api.modal.replace(
      "Health boxes",
      `<div class="bag-art">
<div class="chip-bar" role="group" aria-label="Health box">${rom.found.pictures.map((p) => `<button type="button" data-box="${p.id}" aria-pressed="${p.id === box}" class="${p.id === box ? "active" : ""}">${p.label}${changed[p.id] ? " •" : ""}</button>`).join("")}</div>
<div class="bag-stage"><canvas id="boxCanvas" width="${BOX_WIDTH}" height="${height}" aria-label="Pixel editor for the health box"></canvas></div>
<div class="bag-tools">${tools.map(([k, n]) => `<button type="button" data-box-tool="${k}" aria-pressed="${tool === k}" class="${tool === k ? "active" : ""}">${n}</button>`).join("")}<button type="button" id="boxUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="boxRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button></div>
<div class="bag-palette" role="group" aria-label="Colours">${colours.map((c, i) => `<button type="button" data-colour-index="${i}" aria-label="${i ? "Colour " + i : "Transparent"}" aria-pressed="${i === colour}" class="${i === colour ? "active" : ""}${i ? "" : " clear"}" style="--swatch:${i ? c : "transparent"}"></button>`).join("")}<label class="bag-colour">Change<input type="color" id="boxColour" value="${colours[colour] || "#000000"}" ${colour ? "" : "disabled"}></label></div>
<div class="chip-bar"><button type="button" id="boxReset" ${changed[box] ? "" : "disabled"}>Restore original picture</button><button type="button" id="boxColoursReset" ${saved()?.palette ? "" : "disabled"}>Restore colours</button><button type="button" id="boxImport">Import PNG</button><button type="button" id="boxExport">Export PNG</button><input type="file" id="boxFile" accept="image/png" hidden></div>
<button type="button" id="boxSaveROM" class="primary">Save ROM copy with my health boxes</button>
<p class="ui-note">These are the box pictures from your ROM. The game writes names, levels and HP on top while you battle, so leave those spaces clear. All boxes share one set of colours. Where the boxes sit on screen cannot be changed yet. Check the result in Playtest.</p></div>`,
      null,
      "Done",
    );
    redraw();
    bind();
    if (body !== undefined) $("#dialogBody").scrollTop = body;
  }

  function bind() {
    const canvas = $("#boxCanvas"), { height } = picture();
    const at = (event) => {
      const r = canvas.getBoundingClientRect();
      const X = Math.floor(((event.clientX - r.left) / r.width) * BOX_WIDTH), Y = Math.floor(((event.clientY - r.top) / r.height) * height);
      return X >= 0 && X < BOX_WIDTH && Y >= 0 && Y < height ? [X, Y] : null;
    };
    const line = ([x0, y0], [x1, y1], value) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) pixels[Math.round(y0 + ((y1 - y0) * i) / n) * BOX_WIDTH + Math.round(x0 + ((x1 - x0) * i) / n)] = value;
    };
    canvas.onpointerdown = (event) => {
      const p = at(event);
      if (!p) return;
      event.preventDefault();
      pixels = current();
      if (tool === "pick") {
        colour = pixels[p[1] * BOX_WIDTH + p[0]];
        tool = "draw";
        return render();
      }
      if (tool === "fill") return apply(Array.from(fillPixels(pixels, BOX_WIDTH, height, p[0], p[1], colour)));
      canvas.setPointerCapture(event.pointerId);
      stroke = p;
      line(p, p, tool === "erase" ? 0 : colour);
      redraw();
    };
    canvas.onpointermove = (event) => {
      const p = stroke && at(event);
      if (!p) return;
      line(stroke, p, tool === "erase" ? 0 : colour);
      stroke = p;
      redraw();
    };
    canvas.onpointerup = canvas.onpointercancel = () => {
      if (!stroke) return;
      stroke = null;
      apply(pixels.slice());
    };
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.onclick = () => Promise.resolve().then(fn).catch(api.error);
    };
    document.querySelectorAll("[data-box]").forEach((b) => (b.onclick = () => ((box = b.dataset.box), render())));
    document.querySelectorAll("[data-box-tool]").forEach((b) => (b.onclick = () => ((tool = b.dataset.boxTool), render())));
    document.querySelectorAll("[data-colour-index]").forEach((b) => (b.onclick = () => ((colour = +b.dataset.colourIndex), render())));
    $("#boxColour").onchange = (event) => {
      const next = palette();
      next[colour] = gbaColour(event.target.value);
      store((edit) => {
        if (same(next, rom.found.palette)) delete edit.palette;
        else edit.palette = next;
      });
      render();
    };
    click("#boxUndo", () => step(undo, redo, "before"));
    click("#boxRedo", () => step(redo, undo, "after"));
    click("#boxReset", () => apply(original().slice()));
    click("#boxColoursReset", () => (store((edit) => delete edit.palette), render()));
    click("#boxImport", () => $("#boxFile").click());
    $("#boxFile").onchange = (event) => event.target.files[0] && importPNG(event.target.files[0]).catch(api.error);
    click("#boxExport", exportPNG);
    click("#boxSaveROM", () => saveHealthBoxROM(api, rom.reader, rom.name, saved()));
  }

  async function load(session) {
    const bytes = session.reader.bytes, found = findHealthBoxes(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), found };
    if (!found) return base;
    return { ...base, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", original: new Map(found.pictures.map((p) => [p.id, boxPixels(p)])) };
  }

  async function open() {
    if (!api.session()) {
      api.modal("Health boxes", `<p>Open your GBA ROM first. Its own health box pictures load here.</p><button type="button" id="boxOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#boxOpenROM").onclick = () => api.pickROM("healthbox");
      return;
    }
    api.modal("Health boxes", "<p>Reading the health boxes…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    const session = api.session();
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      box = "player";
      undo = [];
      redo = [];
    }
    if (!rom.found) {
      api.modal.replace(
        "Health boxes",
        `<p>${rom.game ? "The health box pictures in this ROM could not be identified for certain, so they cannot be edited safely. Nothing has been changed." : "Health box editing supports FireRed, LeafGreen and Emerald based ROMs. This ROM is something else, so nothing has been changed."}</p>`,
        null,
        "Done",
      );
      return;
    }
    render();
  }

  return { open };
}
