// Regional dex and wild-encounter planning. Pure logic: no DOM, no ROM access.
// A dex is a list of species ids chosen by the author. Planning only proposes encounter tables;
// nothing is written until the author accepts them.

const T = { normal: 0, fighting: 1, flying: 2, poison: 3, ground: 4, rock: 5, bug: 6, ghost: 7, steel: 8, fire: 10, water: 11, grass: 12, electric: 13, psychic: 14, ice: 15, dragon: 16, dark: 17 };

// Weighted type affinity per biome. Higher = fits better.
export const BIOMES = {
  outback: { name: 'Outback / desert', land: { [T.ground]: 3, [T.rock]: 3, [T.normal]: 2, [T.fire]: 2, [T.dark]: 1, [T.poison]: 1, [T.fighting]: 1 }, water: { [T.water]: 3, [T.ground]: 2 }, rock: { [T.rock]: 3, [T.ground]: 3, [T.fighting]: 1 } },
  rainforest: { name: 'Rainforest', land: { [T.grass]: 3, [T.bug]: 3, [T.poison]: 2, [T.flying]: 2, [T.normal]: 1, [T.psychic]: 1 }, water: { [T.water]: 3, [T.grass]: 1 }, rock: { [T.rock]: 2, [T.bug]: 2, [T.grass]: 1 } },
  woodland: { name: 'Woodland / bush', land: { [T.normal]: 3, [T.grass]: 2, [T.bug]: 2, [T.flying]: 2, [T.fighting]: 1, [T.ground]: 1 }, water: { [T.water]: 3 }, rock: { [T.rock]: 2, [T.ground]: 2, [T.bug]: 1 } },
  reef: { name: 'Reef / coast', land: { [T.water]: 3, [T.flying]: 2, [T.normal]: 1, [T.rock]: 1, [T.ground]: 1 }, water: { [T.water]: 4, [T.ice]: 1, [T.electric]: 1, [T.poison]: 1 }, rock: { [T.rock]: 3, [T.water]: 2 } },
  wetland: { name: 'Wetland / river', land: { [T.water]: 3, [T.grass]: 2, [T.bug]: 2, [T.poison]: 1, [T.flying]: 1, [T.normal]: 1 }, water: { [T.water]: 4, [T.grass]: 1, [T.poison]: 1 }, rock: { [T.rock]: 2, [T.water]: 1 } },
  alpine: { name: 'Alpine / snow', land: { [T.ice]: 3, [T.rock]: 2, [T.normal]: 1, [T.fighting]: 1, [T.flying]: 1, [T.steel]: 1 }, water: { [T.water]: 2, [T.ice]: 3 }, rock: { [T.rock]: 3, [T.ice]: 2, [T.steel]: 1 } },
  urban: { name: 'City / urban', land: { [T.normal]: 3, [T.electric]: 2, [T.poison]: 2, [T.dark]: 2, [T.steel]: 1, [T.psychic]: 1, [T.fighting]: 1 }, water: { [T.water]: 3, [T.poison]: 1, [T.electric]: 1 }, rock: { [T.rock]: 2, [T.steel]: 2, [T.normal]: 1 } },
  cave: { name: 'Cave / mine', land: { [T.rock]: 3, [T.ground]: 3, [T.poison]: 2, [T.fighting]: 1, [T.ghost]: 1, [T.steel]: 1 }, water: { [T.water]: 3, [T.rock]: 1 }, rock: { [T.rock]: 4, [T.ground]: 2, [T.steel]: 1 } }
};

export function biomeChoices() { return Object.entries(BIOMES).map(([id, b]) => ({ id, name: b.name })); }

const total = s => (s.stats || []).slice(0, 6).reduce((a, b) => a + b, 0);

// 0 = unevolved, 1 = first evolution, 2 = final of a three-stage line, and so on.
export function evolutionDepth(species) {
  const parent = new Map();
  for (const s of species) for (const e of s.evolutions || []) if (e.species !== s.id && !parent.has(e.species)) parent.set(e.species, s.id);
  const depth = new Map();
  for (const s of species) { let d = 0, at = s.id, guard = 0; while (parent.has(at) && guard++ < 6) { at = parent.get(at); d++; } depth.set(s.id, d); }
  return depth;
}

export function affinity(sp, biome, kind = 'land') {
  const table = BIOMES[biome]?.[kind === 'fishing' ? 'water' : kind] || {};
  const ts = [...new Set((sp.types || []).filter(t => t !== undefined))];
  return ts.reduce((n, t) => Math.max(n, table[t] || 0), 0);
}

// Seeded generator so the same plan always comes out the same until the author re-rolls it.
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296; }; }

// Rank species for a biome so the author can fill a dex quickly. Does not change anything by itself.
export function suggestDex({ species, biome, size = 60, exclude = [] }) {
  const skip = new Set(exclude);
  return species.filter(s => s.id > 0 && s.name && !skip.has(s.id) && !/^\?+$/.test(s.name))
    .map(s => ({ id: s.id, score: affinity(s, biome, 'land') * 10 + affinity(s, biome, 'water') * 3 }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score || a.id - b.id).slice(0, size).map(x => x.id);
}

// Propose one encounter table (the same shape the Wild Pokémon editor saves).
// progress: 0 at the start of the game, 1 at the end. kind comes from ENCOUNTER_KINDS.
export function planEncounter({ species, dexIds, biome, kind, progress = 0, seed = 1, rate }) {
  const dex = new Set(dexIds), pool = species.filter(s => dex.has(s.id));
  if (!pool.length) throw Error('Add some Pokémon to the regional dex first.');
  const depth = evolutionDepth(species), maxDepth = progress < 0.35 ? 0 : progress < 0.7 ? 1 : 2;
  const want = progress * 420 + 190;
  const scored = pool.map(s => ({ s, fit: affinity(s, biome, kind.id), d: depth.get(s.id) || 0 }));
  let cand = scored.filter(x => x.fit > 0 && x.d <= maxDepth);
  if (cand.length < Math.min(4, kind.count)) cand = scored.filter(x => x.d <= maxDepth + 1);
  if (cand.length < 2) cand = scored;
  cand.sort((a, b) => Math.abs(total(a.s) - want) - Math.abs(total(b.s) - want) || a.s.id - b.s.id);
  cand = cand.slice(0, Math.max(kind.count, Math.min(cand.length, 12)));
  cand.sort((a, b) => total(a.s) - total(b.s));
  const r = rng(seed * 2654435761 + kind.count), used = new Map(), maxW = Math.max(...kind.weights), notes = [];
  const slots = kind.weights.map((w, i) => {
    const rarity = 1 - w / maxW, centre = rarity * (cand.length - 1);
    let best = null, bestScore = Infinity;
    for (let j = 0; j < cand.length; j++) {
      const taken = used.get(cand[j].s.id) || 0, score = Math.abs(j - centre) + taken * 2.2 + r() * 1.4;
      if (score < bestScore) { bestScore = score; best = cand[j]; }
    }
    used.set(best.s.id, (used.get(best.s.id) || 0) + 1);
    const base = Math.round(2 + progress * 46), min = Math.max(2, Math.min(95, base + Math.round(rarity * 2))), max = Math.min(100, min + 2 + Math.round(rarity * 2));
    return { species: best.s.id, minLevel: min, maxLevel: max };
  });
  if (cand.every(x => x.fit === 0)) notes.push('No dex Pokémon match this biome closely, so the table uses the nearest fits. Add more Pokémon of this biome to the dex.');
  return { rate: rate ?? Math.round(18 + (1 - progress) * 4), slots, notes };
}

// Which dex entries are placed in the wild, and which are missing or one-off.
export function coverage(dexIds, tables) {
  const seen = new Map(dexIds.map(id => [id, new Set()]));
  for (const t of tables) for (const kind of Object.values(t.groups || {})) for (const s of kind?.slots || []) seen.get(s.species)?.add(t.key);
  const rows = dexIds.map(id => ({ id, places: seen.get(id).size }));
  return { missing: rows.filter(r => !r.places).map(r => r.id), single: rows.filter(r => r.places === 1).map(r => r.id), rows };
}

// Order helpers for the dex list.
export function sortDex(ids, species, how = 'manual') {
  const by = new Map(species.map(s => [s.id, s])), copy = [...ids];
  if (how === 'name') return copy.sort((a, b) => (by.get(a)?.name || '').localeCompare(by.get(b)?.name || ''));
  if (how === 'type') return copy.sort((a, b) => (by.get(a)?.types?.[0] ?? 99) - (by.get(b)?.types?.[0] ?? 99) || a - b);
  if (how === 'strength') return copy.sort((a, b) => total(by.get(a) || {}) - total(by.get(b) || {}));
  return copy;
}
