/* Bag art: draw the opened ROM's Bag pictures, one per pocket. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { BAG_SCHEMES, applyScheme, BAG_TEMPLATES, FRAME_PIXELS, arrangeByPocket, findBagArt, findPocketNames, readBagSheet, templateFrames, nearestIndex, installBagArt } from "./bag-art.js";
import { fillPixels } from "./sprite-workbench.js";
import { installBagScreen } from "./bag-screen.js";
import { addToLibrary, bagFromROM, libraryFor, loadLibrary, removeFromLibrary } from "./bag-library.js";

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const toColour = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// The console stores five bits per channel; show exactly what will be written.
const gbaColour = (hex) => "#" + toColour(hex).map((v) => Math.round((Math.round((v * 31) / 255) * 255) / 31).toString(16).padStart(2, "0")).join("");

export function bagArtEditor(api) {
  let rom = null, // { bytes, hash, name, sheets, pictures: Map(row -> original), names: Map(row -> labels) }
    sheet = null,
    frame = 1,
    tool = "draw",
    colour = 1,
    pixels = null,
    stroke = null,
    undo = [],
    redo = [],
    timer = null;
  const $ = (s) => document.querySelector(s);

  const edits = () => editsFor(api.project(), rom.hash)?.bag || {};
  const original = (s = sheet) => rom.pictures.get(s.row);
  const framePixels = (i, s = sheet) => Array.from(edits()[s.row]?.frames?.[i] || original(s).frames[i]);
  const palette = () => (edits()[sheet.row]?.palette || original().palette).slice();
  // Picture numbers in the order the game's pockets use them.
  const order = () => sheet.pocketFrames || Array.from({ length: sheet.frames - 1 }, (_, i) => i + 1);
  const label = (picture) => {
    if (picture === 0) return "Closed";
    const pocket = order().indexOf(picture);
    return sheet.pocketFrames ? rom.names.get(sheet.row)?.[pocket] || "Pocket " + (pocket + 1) : "Picture " + picture;
  };

  const library = () => loadLibrary();
  function store(mutate) {
    api.change(() => {
      const all = editsFor(api.project(), rom.hash, true);
      all.bag ??= {};
      mutate(all.bag);
      for (const [row, edit] of Object.entries(all.bag)) {
        if (edit.frames && !Object.keys(edit.frames).length) delete edit.frames;
        if (!edit.frames && !edit.palette) delete all.bag[row];
      }
      if (!Object.keys(all.bag).length) delete all.bag;
    });
  }
  function writeFrames(changes) {
    store((bag) => {
      const edit = (bag[sheet.row] ??= {});
      edit.frames ??= {};
      for (const [i, p] of changes) {
        if (same(p, original().frames[i])) delete edit.frames[i];
        else edit.frames[i] = Array.from(p); // plain arrays survive saving
      }
    });
  }
  // One undo step may cover several pictures (a template fills them all).
  function apply(changes) {
    const before = changes.map(([i]) => [i, framePixels(i)]);
    writeFrames(changes);
    undo.push({ before, after: changes });
    undo = undo.slice(-40);
    redo = [];
    pixels = framePixels(frame);
    render();
  }
  function step(from, to, side) {
    const entry = from.pop();
    if (!entry) return;
    writeFrames(entry[side]);
    to.push(entry);
    pixels = framePixels(frame);
    render();
  }

  function paint(canvas, data, colours, background = null) {
    const x = canvas.getContext("2d"), image = x.createImageData(64, 64);
    for (let i = 0; i < FRAME_PIXELS; i++) {
      const v = data[i];
      if (!v && !background) continue;
      const [r, g, b] = v ? toColour(colours[v]) : background((i % 64) | 0, (i / 64) | 0);
      image.data.set([r, g, b, 255], i * 4);
    }
    x.putImageData(image, 0, 0);
  }
  const checker = (X, Y) => (((X >> 2) + (Y >> 2)) & 1 ? [52, 54, 64] : [40, 42, 50]);
  const redraw = () => paint($("#bagCanvas"), pixels, palette(), checker);

  function stopPreview() {
    clearInterval(timer);
    timer = null;
  }
  function preview() {
    if (timer) return (stopPreview(), render());
    let pocket = 0;
    const show = () => {
      const canvas = $("#bagCanvas");
      if (!canvas) return stopPreview();
      const i = order()[pocket];
      paint(canvas, framePixels(i), palette(), checker);
      $("#bagShowing").textContent = label(i);
      // The game gives the bag a small shake each time the pocket changes.
      canvas.animate?.([{ transform: "rotate(-3deg)" }, { transform: "rotate(3deg)" }, { transform: "none" }], { duration: 220 });
      pocket = (pocket + 1) % order().length;
    };
    timer = setInterval(show, 800);
    $("#bagPlay").textContent = "■ Stop";
    show();
  }

  async function importPNG(file) {
    const image = await createImageBitmap(file);
    try {
      const whole = image.width === 64 && image.height === 64 * sheet.frames;
      if (!whole && (image.width !== 64 || image.height !== 64)) throw Error(`Choose a 64 × 64 picture, or a 64 × ${64 * sheet.frames} strip with every picture.`);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const x = canvas.getContext("2d", { willReadFrequently: true });
      x.drawImage(image, 0, 0);
      const data = x.getImageData(0, 0, canvas.width, canvas.height).data, colours = palette();
      const cut = (n) =>
        Array.from({ length: FRAME_PIXELS }, (_, i) => {
          const at = (n * FRAME_PIXELS + i) * 4;
          return data[at + 3] < 128 ? 0 : nearestIndex(colours, [data[at], data[at + 1], data[at + 2]]);
        });
      apply(whole ? Array.from({ length: sheet.frames }, (_, i) => [i, cut(i)]) : [[frame, cut(0)]]);
      api.toast("Picture matched to the Bag’s 16 colours.");
    } finally {
      image.close();
    }
  }
  function exportPNG() {
    const strip = document.createElement("canvas"), one = document.createElement("canvas");
    strip.width = one.width = one.height = 64;
    strip.height = 64 * sheet.frames;
    for (let i = 0; i < sheet.frames; i++) {
      one.getContext("2d").clearRect(0, 0, 64, 64);
      paint(one, framePixels(i), palette());
      strip.getContext("2d").drawImage(one, 0, i * 64);
    }
    strip.toBlob((blob) => api.save(blob, "bag-pictures.png").catch?.(api.error), "image/png");
  }
  async function saveROM() {
    if (!edits() || !Object.keys(edits()).length) throw Error("Change a picture first.");
    const { RomOutput, findPackedPointerSites } = await import("./rom-writer.js");
    api.toast("Finding room in the ROM…");
    const output = new RomOutput(rom.bytes, { packedPointerSites: await findPackedPointerSites(rom.reader) });
    installBagArt(output, rom.bytes, edits());
    installBagScreen(output, rom.bytes, editsFor(api.project(), rom.hash)?.bagScreen);
    const end = Math.max(rom.bytes.length, ...output.allocations.map((a) => a.address + a.length));
    await api.save(new Blob([output.bytes.slice(0, end)], { type: "application/octet-stream" }), rom.name.replace(/\.gba$/i, "") + " bag art.gba");
  }

  function render() {
    stopPreview();
    const colours = palette(), changed = edits()[sheet.row]?.frames || {};
    const shared = rom.sheets.filter((s) => s.paletteRow === sheet.paletteRow).length > 1;
    const tools = [["draw", "Draw"], ["erase", "Erase"], ["fill", "Fill"], ["pick", "Pick"]];
    api.modal.replace(
      "Bag art",
      `<div class="bag-art">${api.bagScreen ? `<div class="chip-bar" role="group" aria-label="Bag editor"><button type="button" id="bagScreenTab" aria-pressed="false">Screen</button><button type="button" class="active" aria-pressed="true">Pocket pictures</button></div>` : ""}${rom.sheets.length > 1 ? `<select id="bagSheet" aria-label="Which bag">${rom.sheets.map((s, i) => `<option value="${s.row}" ${s === sheet ? "selected" : ""}>Bag ${i + 1} · ${s.frames - 1} pockets</option>`).join("")}</select>` : ""}
<div class="chip-bar bag-pockets" role="group" aria-label="Picture">${[0, ...order()].map((i) => `<button type="button" data-frame="${i}" aria-pressed="${i === frame}" class="${i === frame ? "active" : ""}">${api.esc(label(i))}${changed[i] ? " •" : ""}</button>`).join("")}</div>
<div class="bag-stage"><canvas id="bagCanvas" width="64" height="64" aria-label="Pixel editor for ${api.esc(label(frame))}"></canvas><span id="bagShowing">${api.esc(label(frame))}</span></div>
<div class="bag-tools">${tools.map(([k, n]) => `<button type="button" data-bag-tool="${k}" aria-pressed="${tool === k}" class="${tool === k ? "active" : ""}">${n}</button>`).join("")}<button type="button" id="bagUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="bagRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="bagPlay">▶ Pockets</button></div>
<div class="bag-palette" role="group" aria-label="Colours">${colours.map((c, i) => `<button type="button" data-colour-index="${i}" aria-label="${i ? "Colour " + i : "Transparent"}" aria-pressed="${i === colour}" class="${i === colour ? "active" : ""}${i ? "" : " clear"}" style="--swatch:${i ? c : "transparent"}"></button>`).join("")}<label class="bag-colour">Change<input type="color" id="bagColour" value="${colours[colour] || "#000000"}" ${colour ? "" : "disabled"}></label></div>
<h4>Start from a template</h4><div class="chip-bar"><select id="bagTemplate" aria-label="Template"><optgroup label="Drawn for PokéBacon">${BAG_TEMPLATES.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</optgroup>${library().length ? `<optgroup label="From my ROMs">${library().map((e) => `<option value="lib:${api.esc(e.id)}">${api.esc(e.label)}</option>`).join("")}</optgroup>` : ""}</select><select id="bagScheme" aria-label="Template colours">${BAG_SCHEMES.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select><button type="button" id="bagTemplateAll">All pictures</button><button type="button" id="bagTemplateOne">This one</button></div>
<div class="chip-bar"><button type="button" id="bagLibAdd">Add this ROM's bag to my library</button><button type="button" id="bagLibImport">Add from another ROM…</button><button type="button" id="bagLibRemove" ${library().length ? "" : "disabled"}>Remove picked bag</button><input type="file" id="bagLibFile" accept=".gba,.bin" hidden></div>
<h4>This picture</h4><div class="chip-bar"><button type="button" id="bagCopyClosed" ${frame ? "" : "disabled"}>Copy closed bag</button><button type="button" id="bagReset" ${changed[frame] ? "" : "disabled"}>Restore original</button><button type="button" id="bagImport">Import PNG</button><button type="button" id="bagExport">Export PNG</button><input type="file" id="bagFile" accept="image/png" hidden></div>
<button type="button" id="bagSaveROM" class="primary">Save ROM copy with this bag</button>
<p class="ui-note">Each pocket in the game shows its own picture here. Changes are saved in your project and are also included in Export.${shared ? " Both bags share these colours." : ""} “Save ROM copy” contains only the bag changes.</p></div>`,
      null,
      "Done",
    );
    redraw();
    bind();
  }

  function bind() {
    const canvas = $("#bagCanvas");
    const at = (event) => {
      const r = canvas.getBoundingClientRect();
      const X = Math.floor(((event.clientX - r.left) / r.width) * 64), Y = Math.floor(((event.clientY - r.top) / r.height) * 64);
      return X >= 0 && X < 64 && Y >= 0 && Y < 64 ? [X, Y] : null;
    };
    const line = ([x0, y0], [x1, y1], value) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) pixels[Math.round(y0 + ((y1 - y0) * i) / n) * 64 + Math.round(x0 + ((x1 - x0) * i) / n)] = value;
    };
    canvas.onpointerdown = (event) => {
      const p = at(event);
      if (!p) return;
      event.preventDefault();
      stopPreview();
      pixels = framePixels(frame);
      if (tool === "pick") {
        colour = pixels[p[1] * 64 + p[0]];
        tool = "draw";
        return render();
      }
      if (tool === "fill") return apply([[frame, Array.from(fillPixels(pixels, 64, 64, p[0], p[1], colour))]]);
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
      if (!same(pixels, framePixels(frame))) apply([[frame, pixels.slice()]]);
    };
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.onclick = () => Promise.resolve().then(fn).catch(api.error);
    };
    const pick = $("#bagSheet");
    if (pick)
      pick.onchange = () => {
        sheet = rom.sheets.find((s) => s.row === +pick.value);
        frame = order()[0];
        undo = [];
        redo = [];
        pixels = framePixels(frame);
        render();
      };
    document.querySelectorAll("[data-frame]").forEach((b) => (b.onclick = () => ((frame = +b.dataset.frame), (pixels = framePixels(frame)), render())));
    document.querySelectorAll("[data-bag-tool]").forEach((b) => (b.onclick = () => ((tool = b.dataset.bagTool), render())));
    document.querySelectorAll("[data-colour-index]").forEach((b) => (b.onclick = () => ((colour = +b.dataset.colourIndex), render())));
    $("#bagColour").onchange = (event) => {
      const next = palette();
      next[colour] = gbaColour(event.target.value);
      store((bag) => {
        for (const s of rom.sheets.filter((s) => s.paletteRow === sheet.paletteRow)) {
          const edit = (bag[s.row] ??= {});
          if (same(next, original(s).palette)) delete edit.palette;
          else edit.palette = next.slice();
        }
      });
      render();
    };
    // A colour scheme puts its colours in the shared Bag palette first, then draws with them.
    // The choices are read before saving, because saving redraws this panel.
    const fill = (all) => {
      const kind = $("#bagTemplate").value, name = $("#bagScheme").value;
      if (kind.startsWith("lib:")) return fillFromLibrary(kind.slice(4), all);
      if (name !== "game") {
        const next = applyScheme(palette(), name);
        store((bag) => {
          for (const s of rom.sheets.filter((s) => s.paletteRow === sheet.paletteRow)) {
            const edit = (bag[s.row] ??= {});
            if (same(next, original(s).palette)) delete edit.palette;
            else edit.palette = next.slice();
          }
        });
      }
      const pictures = arrangeByPocket(templateFrames(kind, palette(), sheet.frames, name), sheet.pocketFrames);
      apply(all ? pictures.map((p, i) => [i, p]) : [[frame, pictures[frame]]]);
    };
    // A bag from the library brings its own colours, so the pictures show exactly as drawn.
    const fillFromLibrary = (id, all) => {
      const entry = library().find((e) => e.id === id);
      if (!entry) return api.error(new Error("That bag is no longer in your library."));
      const out = libraryFor(entry, rom.sheets.indexOf(sheet), order(), sheet.frames);
      store((bag) => {
        for (const s of rom.sheets.filter((s) => s.paletteRow === sheet.paletteRow)) {
          const edit = (bag[s.row] ??= {});
          if (same(out.palette, original(s).palette)) delete edit.palette;
          else edit.palette = out.palette.slice();
        }
      });
      apply(all ? out.frames.map((p, i) => [i, p]) : [[frame, out.frames[frame]]]);
      if (out.matched < out.pockets) api.toast(`${entry.label} has ${out.matched} pocket pictures; the other ${out.pockets - out.matched} repeat them.`);
    };
    const addBag = (bytes, label) => {
      addToLibrary(bagFromROM(bytes, label));
      render();
    };
    click("#bagLibAdd", () => { try { addBag(rom.bytes, (rom.name || "This ROM").replace(/\.[^.]+$/, "")); } catch (e) { api.error(e); } });
    click("#bagLibImport", () => $("#bagLibFile").click());
    $("#bagLibFile").onchange = async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try { addBag(new Uint8Array(await file.arrayBuffer()), file.name.replace(/\.[^.]+$/, "")); } catch (e) { api.error(e); }
    };
    click("#bagLibRemove", () => { const v = $("#bagTemplate").value; if (v.startsWith("lib:")) { removeFromLibrary(v.slice(4)); render(); } });
    click("#bagScreenTab", () => (stopPreview(), api.bagScreen()));
    click("#bagUndo", () => step(undo, redo, "before"));
    click("#bagRedo", () => step(redo, undo, "after"));
    click("#bagPlay", preview);
    click("#bagTemplateAll", () => fill(true));
    click("#bagTemplateOne", () => fill(false));
    click("#bagCopyClosed", () => apply([[frame, framePixels(0)]]));
    click("#bagReset", () => apply([[frame, original().frames[frame].slice()]]));
    click("#bagImport", () => $("#bagFile").click());
    $("#bagFile").onchange = (event) => event.target.files[0] && importPNG(event.target.files[0]).catch(api.error);
    click("#bagExport", exportPNG);
    click("#bagSaveROM", saveROM);
  }

  async function load(session) {
    const bytes = session.reader.bytes;
    const sheets = findBagArt(bytes);
    if (!sheets.length) throw Error("No Bag pictures were found in this ROM. Emerald and FireRed style Bags are supported.");
    const pictures = new Map(sheets.map((s) => [s.row, readBagSheet(bytes, s)]));
    const names = new Map(sheets.map((s) => [s.row, findPocketNames(bytes, s.frames - 1)]));
    return { bytes, reader: session.reader, hash: await digestBytes(bytes), name: session.reader.filename || "game.gba", sheets, pictures, names };
  }

  async function open() {
    const session = api.session();
    if (!session) {
      api.modal("Bag art", `<p>Open your GBA ROM first. Its own bag pictures load here, one for each pocket.</p><button type="button" id="bagOpenROM" class="primary">Choose GBA ROM</button>`);
      $("#bagOpenROM").onclick = () => api.pickROM("bag");
      return;
    }
    api.modal("Bag art", "<p>Reading the bag pictures…</p>");
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      // Start on the bag with the most pockets.
      sheet = rom.sheets.reduce((a, s) => (s.frames > a.frames ? s : a));
      frame = order()[0];
      undo = [];
      redo = [];
    }
    pixels = framePixels(frame);
    render();
  }

  /** Pocket 1 of the opened ROM's bag, with saved edits, for the interface preview. */
  async function picture() {
    const session = api.session();
    if (!session) return null;
    if (rom?.reader !== session.reader) {
      rom = await load(session);
      sheet = rom.sheets.reduce((a, s) => (s.frames > a.frames ? s : a));
      frame = order()[0];
      undo = [];
      redo = [];
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    paint(canvas, framePixels(order()[0]), palette());
    return canvas;
  }

  return { open, picture };
}
