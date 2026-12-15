// Reads a pret-style decomp project (pokeemerald, pokeemerald-expansion, pokefirered,
// Heart & Soul) straight from its own files. Input is a Map of path -> Uint8Array, the
// same shape source-archive.js produces. Nothing here guesses at ROM offsets.
const dec = new TextDecoder();
const text = (files, path) => { const b = files.get(path); return b ? dec.decode(b) : null; };
const json = (files, path) => { const t = text(files, path); if (t == null) return null; try { return JSON.parse(t); } catch { return null; } };

export function detectDecomp(files) {
  if (!files.has('data/maps/map_groups.json') || !files.has('data/layouts/layouts.json')) return null;
  const make = text(files, 'Makefile') || '';
  const has = p => [...files.keys()].some(k => k.startsWith(p));
  let engine = 'pokeemerald';
  if (/pokefirered|firered/i.test(make) && !has('include/config/')) engine = 'pokefirered';
  else if (has('include/config/') || files.has('include/constants/expansion.h') || /expansion/i.test(make)) engine = 'pokeemerald-expansion';
  const build = /^\s*TITLE\s*[:?]?=\s*(.+)$/m.exec(make);
  return { engine, title: build ? build[1].trim() : null, hasSpeciesNames: files.has('src/data/text/species_names.h') };
}

export function readMapGroups(files) {
  const g = json(files, 'data/maps/map_groups.json'); if (!g) return [];
  const out = [];
  (g.group_order || []).forEach((label, group) => {
    (g[label] || []).forEach((name, index) => out.push({ group, index, groupLabel: label, name }));
  });
  return out;
}

export function readDecompMaps(files) {
  return readMapGroups(files).map(m => {
    const j = json(files, `data/maps/${m.name}/map.json`);
    if (!j) return { ...m, missing: true };
    return {
      ...m, id: j.id, layout: j.layout, music: j.music, section: j.region_map_section, type: j.map_type,
      weather: j.weather, connections: (j.connections || []).length,
      objects: (j.object_events || []).length, warps: (j.warp_events || []).length,
      coordEvents: (j.coord_events || []).length, signs: (j.bg_events || []).length,
    };
  });
}

export function readDecompLayouts(files) {
  const l = json(files, 'data/layouts/layouts.json'); if (!l) return [];
  return (l.layouts || []).filter(x => x && x.id).map(x => ({
    id: x.id, name: x.name, width: x.width, height: x.height,
    primaryTileset: x.primary_tileset, secondaryTileset: x.secondary_tileset,
    blockdata: x.blockdata_filepath, border: x.border_filepath,
  }));
}

// Map blocks are little-endian u16: 10 bits metatile, 2 bits collision, 4 bits elevation.
export function readLayoutBlocks(files, layout) {
  const b = files.get(layout.blockdata); if (!b) return null;
  const n = layout.width * layout.height;
  if (b.length < n * 2) return null;
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i * 2] | (b[i * 2 + 1] << 8);
  return out;
}
export const blockMetatile = v => v & 0x3ff;
export const blockCollision = v => (v >> 10) & 3;
export const blockElevation = v => v >> 12;
export function writeLayoutBlocks(files, layout, blocks) {
  const n = layout.width * layout.height;
  if (blocks.length !== n) throw new Error('Block count does not match the layout size.');
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) { out[i * 2] = blocks[i] & 255; out[i * 2 + 1] = blocks[i] >> 8; }
  const next = new Map(files); next.set(layout.blockdata, out); return next;
}

function resolveDefines(src) {
  const defs = new Map(), lines = [...src.matchAll(/^\s*#define\s+([A-Z0-9_]+)\s+(.+?)\s*(?:\/\/.*|\/\*.*)?$/gm)];
  const val = (expr, depth = 0) => {
    if (depth > 8) return null;
    const t = expr.trim().replace(/^\((.*)\)$/, '$1');
    if (/^(0x[0-9a-f]+|\d+)$/i.test(t)) return Number(t);
    if (defs.has(t)) return val(defs.get(t), depth + 1);
    const m = /^([A-Z0-9_]+)\s*([+-])\s*(0x[0-9a-f]+|\d+)$/i.exec(t);
    if (m) { const a = val(m[1], depth + 1); return a == null ? null : m[2] === '+' ? a + Number(m[3]) : a - Number(m[3]); }
    return null;
  };
  for (const [, k, v] of lines) defs.set(k, v);
  return { defs, val };
}

export function readDecompSpecies(files) {
  const names = text(files, 'src/data/text/species_names.h'), consts = text(files, 'include/constants/species.h');
  if (!names || !consts) return [];
  const { defs, val } = resolveDefines(consts);
  const byConst = new Map();
  for (const m of names.matchAll(/\[(SPECIES_[A-Z0-9_]+)\]\s*=\s*_\("((?:[^"\\]|\\.)*)"\)/g)) byConst.set(m[1], m[2]);
  const out = [];
  for (const [c, name] of byConst) {
    if (!defs.has(c)) continue;
    const id = val(defs.get(c)); if (id == null) continue;
    out.push({ id, constant: c, name });
  }
  return out.sort((a, b) => a.id - b.id);
}

export function summariseDecomp(files) {
  const d = detectDecomp(files); if (!d) return null;
  const maps = readDecompMaps(files), layouts = readDecompLayouts(files), species = readDecompSpecies(files);
  return { ...d, mapCount: maps.length, missingMaps: maps.filter(m => m.missing).length, layoutCount: layouts.length, speciesCount: species.filter(s => s.id > 0).length };
}
