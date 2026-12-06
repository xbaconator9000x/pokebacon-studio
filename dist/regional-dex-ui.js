import { ENCOUNTER_KINDS, TYPE_NAMES, applyGameDataEdits } from './game-data.js';
import { editsFor } from './game-edits.js';
import { findDexTables } from './dex-order.js';
import { biomeChoices, suggestDex, planEncounter, coverage, sortDex, importDex } from './regional-dex.js';

// "Regional dex" tab of the Game workshop: choose your region's Pokémon, then plan where they spawn.
export function regionalDexTab(api, target) {
  const $ = s => target.querySelector(s), esc = api.esc, ctx = api.context();
  const dexTables = findDexTables(ctx.reader.bytes), species = ctx.data.species.filter(s => s.id > 0 && s.name && !/^\?+$/.test(s.name));
  const byId = new Map(species.map(s => [s.id, s]));
  const queuedOrder = () => editsFor(api.project(), ctx.hash)?.dexOrder || null;
  const dex = () => api.project().regionalDex || { name: 'My regional dex', ids: [] };
  const save = fn => api.change(() => { const p = api.project(); p.regionalDex ??= { name: 'My regional dex', ids: [] }; fn(p.regionalDex); });
  const typeName = t => (TYPE_NAMES[t] || '?');
  const label = s => `${esc(s.name)} <small>#${s.id} · ${[...new Set(s.types)].map(typeName).join('/')}</small>`;
  const maps = [...ctx.reader.maps.map(m => ({ key: m.key, name: m.label })), ...api.project().maps.filter(m => m.rom?.generated).map(m => ({ key: 'map:' + m.id, name: m.name + ' · new map' }))];
  const state = { query: '', limit: 30, plan: null, seed: 1 };
  const canWrite = ctx.profile?.capabilities?.encounters !== false;

  function draw() {
    const d = dex(), chosen = new Set(d.ids), written = queuedOrder();
    const matches = species.filter(s => !state.query || s.name.toLowerCase().includes(state.query.toLowerCase()) || String(s.id) === state.query).slice(0, state.limit);
    target.innerHTML = `<p class="hint-line">Pick the Pokémon for your region, then plan where they appear. Nothing is written to a map until you accept a plan.</p>
<label>Dex name<input id="dexName" maxlength="60" value="${esc(d.name)}"></label>
<div class="smart-actions"><b>${d.ids.length} in dex</b>
<select id="dexSort" aria-label="Sort dex"><option value="">Sort…</option><option value="name">By name</option><option value="type">By type</option><option value="strength">By strength</option></select>
<button id="dexClear" type="button">Clear</button></div>
<details open><summary>Import from a spreadsheet</summary><p class="hint-line">A CSV with a <b>name</b> column (and optionally <b>regional_no</b> and <b>habitat</b>). Matched by name, so it works on any engine. Habitats guide the spawn planner.</p><input id="dexCsv" type="file" accept=".csv,text/csv" aria-label="Import dex CSV"><div id="dexImportOut"></div></details>
<details open><summary>Fill by biome</summary><div class="field-row"><label>Biome<select id="dexBiome">${biomeChoices().map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label><label>How many<input id="dexCount" type="number" min="5" max="200" value="40"></label></div><button id="dexSuggest" type="button">Add best fits</button></details>
<details open><summary>Your dex (${d.ids.length})</summary><ol class="dex-list">${d.ids.map((id, i) => `<li><span>${i + 1}. ${byId.get(id) ? label(byId.get(id)) : '#' + id}</span><span class="dex-btns"><button type="button" data-up="${i}" aria-label="Move up">↑</button><button type="button" data-down="${i}" aria-label="Move down">↓</button><button type="button" data-rm="${i}" aria-label="Remove">×</button></span></li>`).join('') || '<li><small>Empty. Add some below.</small></li>'}</ol></details>
${dexTables ? `<details><summary>Write order into the game</summary><p>Makes this list the game's own regional Pokédex order (the numbers on the summary screen and the Pokédex list). Everything not in your list keeps its existing order after it.</p><p><button type="button" id="dexWrite" ${d.ids.length ? '' : 'disabled'}>Use my ${d.ids.length} Pokémon as the in-game order</button> ${written ? '<button type="button" id="dexUnwrite">Remove from export</button><small> Queued: ' + written.length + ' Pokémon</small>' : ''}</p></details>` : ''}<details><summary>Add Pokémon</summary><input id="dexSearch" type="search" placeholder="Search by name or number" value="${esc(state.query)}" aria-label="Search Pokémon"><div class="dex-pick">${matches.map(s => `<button type="button" data-add="${s.id}" ${chosen.has(s.id) ? 'disabled' : ''}>${chosen.has(s.id) ? '✓ ' : '+ '}${label(s)}</button>`).join('')}</div>${species.length > state.limit ? '<button id="dexMore" type="button">Show more</button>' : ''}</details>
<details><summary>Plan spawns</summary>${canWrite ? '' : '<p class="callout">This ROM has no verified encounter adapter, so plans can be previewed but not saved.</p>'}<label>Map<select id="planMap">${maps.map(m => `<option value="${esc(m.key)}">${esc(m.name)}</option>`).join('')}</select></label><label>Biome<select id="planBiome">${biomeChoices().map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label><label>How far into the game: <b id="planPct">20</b>%<input id="planProgress" type="range" min="0" max="100" value="20"></label><div class="smart-actions">${ENCOUNTER_KINDS.map(k => `<label class="check"><input type="checkbox" data-kind="${k.id}" ${k.id === 'land' ? 'checked' : ''}> ${k.name}</label>`).join('')}</div><div class="smart-actions"><button id="planPreview" type="button">Preview plan</button><button id="planReroll" type="button">Re-roll</button></div>${ctx.profile?.wildTod ? '<div class="smart-actions"><b>Times of day</b>'+['morning','day','evening','night'].map((n,i)=>`<label class="check"><input type="checkbox" data-tod="${i}" checked> ${n}</label>`).join('')+'</div>' : ''}<div id="planOut"></div></details>
<details><summary>Coverage</summary><button id="dexCoverage" type="button">Check where each Pokémon appears</button><div id="covOut"></div></details>`;
    wire();
  }

  function wire() {
    $('#dexName').onchange = e => save(x => { x.name = e.target.value.trim() || 'My regional dex'; });
    $('#dexCsv').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const r = importDex(await f.text(), species);
        save(x => { x.ids = r.ids; x.habitats = r.habitats; x.name = f.name.replace(/\.csv$/i, '').replace(/_/g, ' '); });
        draw(); const out = $('#dexImportOut'); out.innerHTML = `<p class="callout"><b>${r.ids.length}</b> of ${r.total} matched this ROM.${r.missing.length ? ` Not in this ROM: ${r.missing.slice(0, 40).map(esc).join(', ')}${r.missing.length > 40 ? '…' : ''}` : ''}</p>`;
        out.closest('details').open = true;
      } catch (err) { api.error(err); }
    };
    if ($('#dexWrite')) $('#dexWrite').onclick = () => { try { applyGameDataEdits(ctx.reader.bytes, ctx.profile, { dexOrder: [...dex().ids] }, { write() {}, int() {}, allocate() { return 0x1000000; } }); } catch (e) { api.error ? api.error(e) : api.toast(e.message); return; } api.change(() => { const e = editsFor(api.project(), ctx.hash, true); e.dexOrder = [...dex().ids]; }); api.toast('Pokédex order queued for export.'); draw(); };
    if ($('#dexUnwrite')) $('#dexUnwrite').onclick = () => { api.change(() => { const e = editsFor(api.project(), ctx.hash, true); delete e.dexOrder; }); draw(); };
    $('#dexClear').onclick = () => { save(x => { x.ids = []; x.habitats = {}; }); draw(); };
    $('#dexSort').onchange = e => { if (e.target.value) { save(x => { x.ids = sortDex(x.ids, species, e.target.value); }); draw(); } };
    $('#dexSuggest').onclick = () => { const have = dex().ids, add = suggestDex({ species, biome: $('#dexBiome').value, size: +$('#dexCount').value || 40, exclude: have }); save(x => { x.ids = [...x.ids, ...add]; }); api.toast(add.length + ' Pokémon added.'); draw(); };
    target.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { save(x => { x.ids.push(+b.dataset.add); }); draw(); });
    target.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { save(x => { x.ids.splice(+b.dataset.rm, 1); }); draw(); });
    const move = (i, j) => { save(x => { if (j >= 0 && j < x.ids.length) [x.ids[i], x.ids[j]] = [x.ids[j], x.ids[i]]; }); draw(); };
    target.querySelectorAll('[data-up]').forEach(b => b.onclick = () => move(+b.dataset.up, +b.dataset.up - 1));
    target.querySelectorAll('[data-down]').forEach(b => b.onclick = () => move(+b.dataset.down, +b.dataset.down + 1));
    $('#dexSearch').oninput = e => { state.query = e.target.value; clearTimeout(state.t); state.t = setTimeout(() => { draw(); const i = $('#dexSearch'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); target.querySelector('details:nth-of-type(3)').open = true; }, 250); };
    const more = $('#dexMore'); if (more) more.onclick = () => { state.limit += 40; draw(); target.querySelector('details:nth-of-type(3)').open = true; };
    $('#planProgress').oninput = e => { $('#planPct').textContent = e.target.value; };
    $('#planPreview').onclick = () => { state.seed = 1; preview(); };
    $('#planReroll').onclick = () => { state.seed++; preview(); };
    $('#dexCoverage').onclick = showCoverage;
  }

  function preview() {
    try {
      const kinds = [...target.querySelectorAll('[data-kind]:checked')].map(c => ENCOUNTER_KINDS.find(k => k.id === c.dataset.kind));
      if (!kinds.length) throw Error('Tick at least one encounter type.');
      const biome = $('#planBiome').value, progress = +$('#planProgress').value / 100, key = $('#planMap').value;
      const tables = kinds.map(kind => ({ kind, ...planEncounter({ species, dexIds: dex().ids, biome, kind, progress, seed: state.seed, habitats: dex().habitats || {} }) }));
      state.plan = { key, tables };
      $('#planOut').innerHTML = tables.map(t => `<h4>${esc(t.kind.name)} · ${t.rate}% frequency</h4>${t.notes.map(n => `<p class="callout">${esc(n)}</p>`).join('')}<ol class="dex-list">${t.slots.map((s, i) => `<li><span>${esc(byId.get(s.species)?.name || '#' + s.species)} <small>Lv ${s.minLevel}-${s.maxLevel} · ${t.kind.weights[i]}%</small></span></li>`).join('')}</ol>`).join('') + `<button id="planApply" type="button" ${canWrite ? '' : 'disabled'}>Apply to this map</button>`;
      const apply = $('#planApply'); if (apply) apply.onclick = applyPlan;
    } catch (e) { api.error(e); }
  }

  function applyPlan() {
    const { key, tables } = state.plan;
    try {
      const tods = ctx.profile?.wildTod ? [...target.querySelectorAll('[data-tod]:checked')].map(c => +c.dataset.tod) : [null];
      if (!tods.length) throw Error('Tick at least one time of day.');
      const keys = tods.map(t => t === null ? key : key + '@' + t), testKey = key.startsWith('map:') ? '43.0' : keys[0], groups = {};
      for (const t of tables) groups[t.kind.id] = { rate: t.rate, slots: t.slots };
      applyGameDataEdits(ctx.reader.bytes, ctx.profile, { encounters: { [testKey]: groups } }, { write() {}, int() {}, allocate() { return 0x1000000; } });
      api.change(() => { const e = editsFor(api.project(), ctx.hash, true); for (const k of keys) e.encounters[k] = { ...e.encounters[k], ...groups }; });
      api.refresh(); api.toast('Spawn plan saved for this map. You can still fine-tune it in Wild Pokémon.');
    } catch (e) { api.error(e); }
  }

  function showCoverage() {
    const saved = editsFor(api.project(), ctx.hash)?.encounters || {}, rows = [];
    for (const r of ctx.data.encounters || []) rows.push({ key: r.key, groups: { ...r.groups, ...saved[r.key] } });
    for (const [key, g] of Object.entries(saved)) if (!rows.some(r => r.key === key)) rows.push({ key, groups: g });
    const c = coverage(dex().ids, rows), nm = id => esc(byId.get(id)?.name || '#' + id);
    $('#covOut').innerHTML = `<p><b>${c.rows.length - c.missing.length}/${c.rows.length}</b> dex Pokémon appear somewhere in the wild.</p>${c.missing.length ? `<p class="callout"><b>Not found in the wild:</b> ${c.missing.map(nm).join(', ')}</p>` : ''}${c.single.length ? `<p><b>Only one place:</b> ${c.single.map(nm).join(', ')}</p>` : ''}`;
  }

  draw();
}
