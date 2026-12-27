/* Trainer Card editor: move the opened ROM's own card text and trainer picture. */
import { digestBytes } from "./playtest-core.js";
import { editsFor } from "./game-edits.js";
import { gameOf } from "./start-menu.js";
import { glyphSource } from "./start-menu-ui.js";
import { findTextColours } from "./ui-text-colours.js";
import { findBadgeArt, badgeFrame, badgeColours, badgeEditCount, gbaBadgeColour, badgeRecess, matchingBadgeRecess } from "./trainer-badges.js";
import {
  WIDTH, HEIGHT, GAMES, PARTS, cardRect, clampPosition, drawTrainerCard, findTrainerCard, installTrainerCard, trainerCardEditCount,
} from "./trainer-card.js";

/** Save a ROM copy holding only the Trainer Card changes. */
export async function saveTrainerCardROM(api, reader, name, edit) {
  if (!trainerCardEditCount(edit)) throw Error("Change something first.");
  const { RomOutput } = await import("./rom-writer.js");
  const output = new RomOutput(reader.bytes);
  installTrainerCard(output, reader.bytes, edit);
  const end = Math.max(reader.bytes.length, ...output.allocations.map(a=>a.address+a.length));
  await api.save(new Blob([output.bytes.slice(0, end)], { type: "application/octet-stream" }), name.replace(/\.gba$/i, "") + " trainer card.gba");
}

export function trainerCardEditor(api) {
  let rom = null,
    part = "picture", mode = "layout", badge = 0, badgeColour = 5, badgeStroke = null, recessMode=false,
    grid = false,
    drag = null,
    undo = [],
    redo = [];
  const $ = (s) => document.querySelector(s);
  const saved = () => editsFor(api.project(), rom.hash)?.trainerCard;
  const edit = () => structuredClone(saved() || {});

  async function load(session) {
    const bytes = session.reader.bytes, card = findTrainerCard(bytes);
    const base = { reader: session.reader, game: gameOf(bytes), card, badges: findBadgeArt(bytes) };
    if (!card && !base.badges) return base;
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
    for (const [id] of PARTS) if (rom.card && next[id] && next[id].left === rom.card.windows[id].left && next[id].top === rom.card.windows[id].top) delete next[id];
    if (next.badges) {
      const art=rom.badges, b=next.badges;
      if(art){
        for(const [i,frame] of Object.entries(b.frames||{}))if(frame.every((v,j)=>v===art.frames[i][j]))delete b.frames[i];
        for(const [i,frame] of Object.entries(b.recesses||{}))if(art.recesses&&frame.every((v,j)=>v===art.recesses[i][j]))delete b.recesses[i];
        if(b.recesses&&!Object.keys(b.recesses).length)delete b.recesses;
        for(const [i,c] of Object.entries(b.colours||{}))if(c===art.colours[i])delete b.colours[i];
        if(b.frames&&!Object.keys(b.frames).length)delete b.frames;
        if(b.colours&&!Object.keys(b.colours).length)delete b.colours;
      }
      if(!badgeEditCount(b))delete next.badges;
    }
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
    if(mode==="badges")return renderBadges();
    const { card } = rom, body = $("#dialogBody")?.scrollTop;
    const fields = PARTS.map(([id, label]) => {
      const r = cardRect(card, saved(), id);
      const field = (key, name, max) =>
        `<label>${name}<input type="number" inputmode="numeric" data-card="${id}.${key}" value="${r[key]}" min="0" max="${max}" ${max ? "" : "disabled"}></label>`;
      return `<fieldset><legend>${label}</legend>${field("left", "Across", 30 - r.width)}${field("top", "Down", 20 - r.height)}</fieldset>`;
    }).join("");
    api.modal.replace(
      "Trainer Card",
      `<div class="bag-art screen-editor layout-font-editor">
<div class="layout-preview-column"><div class="screen-stage"><div class="screen-frame"><canvas id="cardCanvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Trainer Card window positions from your ROM"></canvas><canvas id="cardOverlay" width="960" height="640" data-tool="windows"></canvas></div></div>
<div class="bag-tools"><button type="button" id="cardUndo" aria-label="Undo" ${undo.length ? "" : "disabled"}>↶</button><button type="button" id="cardRedo" aria-label="Redo" ${redo.length ? "" : "disabled"}>↷</button><button type="button" id="cardGrid" aria-pressed="${grid}" class="${grid ? "active" : ""}">8 px grid</button></div></div><div class="layout-controls-column"><div class="chip-bar"><button type="button" id="cardBadges">Edit badges</button></div>
<div class="chip-bar"><select id="cardPart" aria-label="Window to drag">${PARTS.map(([id, label]) => `<option value="${id}" ${id === part ? "selected" : ""}>Drag: ${label}</option>`).join("")}</select></div>
<div class="screen-windows">${fields}<p class="ui-note">Numbers are in 8-pixel tiles. The card text moves as one block and has very little room to move.</p></div>
<div class="chip-bar"><button type="button" id="cardReset" ${trainerCardEditCount(saved()) ? "" : "disabled"}>Restore original</button></div>
<button type="button" id="cardSaveROM" class="primary">Save ROM copy with my card</button>
<p class="ui-note">The two positions come from your ROM. The card artwork, heading and player picture are stand-ins, and the words are placed as on the standard ${GAMES[card.game].name} card, in ${rom.text ? "your ROM’s" : "the standard"} text colours.${rom.font.own ? "" : " The lettering is a stand-in because this ROM’s font could not be read."} Check the result in Playtest.</p></div></div>`,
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
    click("#cardBadges", () => { mode="badges"; render(); });
  }

  function renderBadges(){
    const art=rom.badges, entry=edit().badges||{}, scrollTop=$("#dialogBody")?.scrollTop;
    if(!art){
      api.modal.replace("Trainer Card badges",'<p>The badge art is not verified for this ROM. The editor currently supports the reviewed stock English GBA game revisions and verified native layouts. Nothing has been changed.</p><button type="button" id="badgeBack">Back to card layout</button>',null,"Done");
      $("#badgeBack").onclick=()=>{mode="layout";render();};
      return;
    }
    const colours=recessMode?art.recessColours:badgeColours(art,entry),names=art.names;
    const users=badgeColour?names.filter((_,i)=>badgeFrame(art,entry,i).includes(badgeColour)):[];
    api.modal.replace("Trainer Card badges",`<div class="bag-art">
<div class="chip-bar"><button type="button" id="badgeBack" ${rom.card?"":"disabled"}>Card layout</button><button type="button" id="badgeUndo" aria-label="Undo badge edit" ${undo.length?"":"disabled"}>↶</button><button type="button" id="badgeRedo" aria-label="Redo badge edit" ${redo.length?"":"disabled"}>↷</button></div>
<p>${art.game} badges · original game art (16 × 16 each)</p>
${art.recesses?`<div class="chip-bar" role="group" aria-label="Badge art type"><button id="badgeEarned" type="button" aria-pressed="${!recessMode}" class="${!recessMode?"active":""}">Earned badge</button><button id="badgeEmpty" type="button" aria-pressed="${recessMode}" class="${recessMode?"active":""}">Empty recess</button><button id="badgeMatch" type="button">Match recess to badge silhouette</button></div>`:"<p>Empty recess editing unavailable on this layout.</p>"}
<canvas id="badgeStrip" width="128" height="16" aria-label="All eight native badges" style="width:100%;max-width:512px;image-rendering:pixelated;display:block"></canvas>
<div class="chip-bar" role="group" aria-label="Badge to edit">${names.map((name,i)=>`<button type="button" data-badge="${i}" aria-pressed="${i===badge}" class="${i===badge?"active":""}">${name}</button>`).join("")}</div>
<div class="bag-stage"><canvas id="badgeCanvas" width="16" height="16" aria-label="Draw ${names[badge]} badge" style="width:min(100%,256px);height:auto;aspect-ratio:1;image-rendering:pixelated;touch-action:none"></canvas></div>
<div class="bag-palette" role="group" aria-label="Badge colours">${colours.map((c,i)=>`<button type="button" data-badge-colour="${i}" aria-label="${i?"Badge colour "+i:"Transparent eraser"}" aria-pressed="${i===badgeColour}" class="${i===badgeColour?"active":""}${i?"":" clear"}" style="--swatch:${i?c:"transparent"}"></button>`).join("")}<label class="bag-colour">Change<input type="color" id="badgeColour" value="${colours[badgeColour]}" ${badgeColour&&!recessMode?"":"disabled"}></label></div>
<p class="ui-note">Tap a colour to paint. Index 0 erases.</p>${recessMode?`<p class="ui-note">Draw with existing Trainer Card palette indices. The shared card palette is read-only here, so other card artwork keeps its colours.</p>`:`<p class="ui-note">This palette colour is used by: <b>${users.length?users.join(", "):"none currently"}</b>.</p><p class="ui-note">Changing it affects every badge listed above, not the Trainer Card.</p>`}
<div class="chip-bar"><button type="button" id="badgeResetFrame" ${(recessMode?entry.recesses?.[badge]:entry.frames?.[badge])?"":"disabled"}>Restore ${recessMode?"this recess":"this badge"}</button><button type="button" id="badgeResetColours" ${Object.keys(entry.colours||{}).length?"":"disabled"}>Restore badge colours</button><button type="button" id="badgeResetAll" ${badgeEditCount(entry)?"":"disabled"}>Restore all badges</button></div>
<button type="button" id="badgeSaveROM" class="primary">Save ROM copy with my card</button>
<p class="ui-note">Your source ROM stays untouched. Badge edits are saved with the project, included in Export, and can be checked in Playtest. This does not award badges or alter progression flags.</p></div>`,null,"Done");
    const paint=(canvas,p,w,h)=>{
      const ctx=canvas.getContext("2d"), im=ctx.createImageData(w,h);
      for(let i=0;i<p.length;i++){
        const v=p[i], c=v?colours[v]:null;
        const rgb=c?[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)):(((i%w>>1)+(Math.floor(i/w)>>1))&1?[60,64,72]:[40,44,52]);
        im.data.set([...rgb,255],i*4);
      }
      ctx.putImageData(im,0,0);
    };
    const strip=new Uint8Array(2048);
    for(let b=0;b<8;b++){const frame=recessMode?badgeRecess(art,entry,b):badgeFrame(art,entry,b);for(let i=0;i<256;i++)strip[(i>>4)*128+b*16+(i&15)]=frame[i];}
    paint($("#badgeStrip"),strip,128,16);
    const canvas=$("#badgeCanvas"), pixels=recessMode?badgeRecess(art,entry,badge):badgeFrame(art,entry,badge);
    if(scrollTop!==undefined)$("#dialogBody").scrollTop=scrollTop;
    paint(canvas,pixels,16,16);
    const point=event=>{
      const r=canvas.getBoundingClientRect(), x=Math.floor((event.clientX-r.left)*16/r.width), y=Math.floor((event.clientY-r.top)*16/r.height);
      return x>=0&&x<16&&y>=0&&y<16?[x,y]:null;
    };
    const stroke=(a,b)=>{
      const n=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),1);
      for(let i=0;i<=n;i++)pixels[Math.round(a[1]+(b[1]-a[1])*i/n)*16+Math.round(a[0]+(b[0]-a[0])*i/n)]=badgeColour;
      paint(canvas,pixels,16,16);
    };
    canvas.onpointerdown=event=>{
      const p=point(event);if(!p)return;
      event.preventDefault();canvas.setPointerCapture(event.pointerId);badgeStroke={pointer:event.pointerId,last:p};stroke(p,p);
    };
    canvas.onpointermove=event=>{
      if(!badgeStroke||badgeStroke.pointer!==event.pointerId)return;
      const p=point(event);if(!p)return;stroke(badgeStroke.last,p);badgeStroke.last=p;
    };
    canvas.onpointerup=event=>{
      if(!badgeStroke||badgeStroke.pointer!==event.pointerId)return;
      badgeStroke=null;const next=edit();next.badges??={};const kind=recessMode?"recesses":"frames";next.badges[kind]??={};next.badges[kind][badge]=pixels;commit(next);
    };
    canvas.onpointercancel=()=>{badgeStroke=null;render();};
    const bind=(id,fn)=>{$(id).onclick=()=>Promise.resolve().then(fn).catch(api.error);};
    bind("#badgeBack",()=>{if(rom.card){mode="layout";render();}});
    if(art.recesses){
      bind("#badgeEarned",()=>{recessMode=false;render();});
      bind("#badgeEmpty",()=>{recessMode=true;badgeColour=art.profile.recessInk;render();});
      bind("#badgeMatch",()=>{const next=edit();next.badges??={};next.badges.recesses??={};next.badges.recesses[badge]=matchingBadgeRecess(art,entry,badge);recessMode=true;badgeColour=art.profile.recessInk;commit(next);});
    }
    bind("#badgeUndo",()=>step(undo,redo));bind("#badgeRedo",()=>step(redo,undo));
    document.querySelectorAll("[data-badge]").forEach(el=>el.onclick=()=>{badge=Number(el.dataset.badge);render();});
    document.querySelectorAll("[data-badge-colour]").forEach(el=>el.onclick=()=>{badgeColour=Number(el.dataset.badgeColour);render();});
    $("#badgeColour").onchange=event=>{
      if(!badgeColour||recessMode)return;const next=edit();next.badges??={};next.badges.colours??={};next.badges.colours[badgeColour]=gbaBadgeColour(event.target.value);commit(next);
    };
    bind("#badgeResetFrame",()=>{const next=edit();delete next.badges?.[recessMode?"recesses":"frames"]?.[badge];commit(next);});
    bind("#badgeResetColours",()=>{const next=edit();if(next.badges)delete next.badges.colours;commit(next);});
    bind("#badgeResetAll",()=>{const next=edit();delete next.badges;commit(next);});
    bind("#badgeSaveROM",()=>saveTrainerCardROM(api,rom.reader,rom.name,saved()));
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
      part = "picture"; mode = rom.card?"layout":"badges"; badge=0; badgeColour=5;recessMode=false;
      undo = [];
      redo = [];
    }
    if (!rom.card&&!rom.badges) {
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
