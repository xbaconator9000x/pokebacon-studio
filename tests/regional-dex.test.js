import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, evolutionDepth, affinity, suggestDex, planEncounter, coverage, sortDex, parseCSV, importDex, habitatBiome } from '../dist/regional-dex.js';

const mk = (id, name, types, bst, evolves = []) => ({ id, name, types, stats: [bst, 0, 0, 0, 0, 0], evolutions: evolves.map(species => ({ species })) });
const species = [
  mk(1, 'ROO', [0, 0], 250, [2]), mk(2, 'BIGROO', [0, 2], 450), mk(3, 'KOALA', [0, 12], 300), mk(4, 'DINGO', [0, 4], 290),
  mk(5, 'CROC', [11, 17], 380, [6]), mk(6, 'SALTY', [11, 17], 560), mk(7, 'FRILL', [4, 4], 330), mk(8, 'SNOWY', [15, 15], 300),
  mk(9, 'FLY', [6, 2], 260), mk(10, 'BAT', [3, 2], 280), mk(11, 'POSSUM', [0, 0], 240), mk(12, 'TAZ', [0, 17], 400)
];
const land = { id: 'land', count: 12, weights: [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1] };

test('evolution depth follows the lines', () => {
  const d = evolutionDepth(species);
  assert.equal(d.get(1), 0); assert.equal(d.get(2), 1); assert.equal(d.get(6), 1);
});
test('affinity prefers matching types', () => {
  assert.ok(affinity(species[3], 'outback') > affinity(species[7], 'outback'));
  assert.equal(affinity(species[7], 'outback'), 0);
});
test('suggestDex ranks biome fits first and skips excluded', () => {
  const ids = suggestDex({ species, biome: 'outback', size: 5, exclude: [4] });
  assert.ok(!ids.includes(4)); assert.ok(ids.includes(7));
});
test('planEncounter fills every slot from the dex, deterministically', () => {
  const dexIds = [1, 3, 4, 7, 11, 12, 9, 10];
  const a = planEncounter({ species, dexIds, biome: 'woodland', kind: land, progress: 0.1, seed: 5 }), b = planEncounter({ species, dexIds, biome: 'woodland', kind: land, progress: 0.1, seed: 5 });
  assert.equal(a.slots.length, 12); assert.deepEqual(a, b);
  for (const s of a.slots) { assert.ok(dexIds.includes(s.species)); assert.ok(s.minLevel <= s.maxLevel); assert.ok(s.minLevel >= 2 && s.maxLevel <= 100); }
});
test('early routes avoid evolved forms; levels rise with progress', () => {
  const dexIds = [1, 2, 3, 4, 5, 6, 7];
  const early = planEncounter({ species, dexIds, biome: 'outback', kind: land, progress: 0.05 }), late = planEncounter({ species, dexIds, biome: 'outback', kind: land, progress: 0.9 });
  assert.ok(!early.slots.some(s => [2, 6].includes(s.species)));
  assert.ok(Math.min(...late.slots.map(s => s.minLevel)) > Math.max(...early.slots.map(s => s.maxLevel)));
});
test('rare slots get stronger Pokémon than common ones', () => {
  const t = planEncounter({ species, dexIds: [1, 3, 4, 7, 11, 12, 9, 10], biome: 'woodland', kind: land, progress: 0.3 });
  const bst = id => species.find(s => s.id === id).stats[0];
  assert.ok(bst(t.slots[11].species) >= bst(t.slots[0].species));
});
test('empty dex is refused with a plain message', () => {
  assert.throws(() => planEncounter({ species, dexIds: [], biome: 'urban', kind: land }), /regional dex/);
});
test('coverage reports missing and single-use entries', () => {
  const c = coverage([1, 2, 3], [{ key: 'a', groups: { land: { slots: [{ species: 1 }, { species: 3 }] } } }, { key: 'b', groups: { land: { slots: [{ species: 3 }] } } }]);
  assert.deepEqual(c.missing, [2]); assert.deepEqual(c.single, [1]);
});
test('sortDex orders by name', () => {
  assert.deepEqual(sortDex([3, 1, 2], species, 'name'), [2, 3, 1]);
});
test('every biome has all three tables', () => {
  for (const b of Object.values(BIOMES)) assert.ok(b.land && b.water && b.rock);
});

const CSV = '\uFEFFregional_no,national_no,name,habitat,note\r\n2,3,Koala,"Rainforest & woodland","has, comma"\r\n1,1,Roo,Bushland & grassland,\r\n3,99,Mystery,Alpine & highlands,\r\n';
test('csv parser handles BOM, quotes and CRLF', () => {
  const r = parseCSV(CSV); assert.equal(r.length, 3); assert.equal(r[0].note, 'has, comma'); assert.equal(r[0].name, 'Koala');
});
test('importDex matches by name, keeps sheet order, reports misses and habitats', () => {
  const r = importDex(CSV, species);
  assert.deepEqual(r.ids, [1, 3]); assert.deepEqual(r.missing, ['Mystery']);
  assert.equal(r.habitats[3], 'rainforest'); assert.equal(r.habitats[1], 'bushland');
});
test('importDex refuses a sheet with no name column', () => {
  assert.throws(() => importDex('a,b\n1,2\n', species), /name/);
});
test('habitat labels map to planner biomes', () => {
  assert.equal(habitatBiome('Great Barrier Reef & ocean'), 'reef'); assert.equal(habitatBiome('nope'), null);
});
test('habitats steer the planner', () => {
  const dexIds = [1, 3, 4, 7, 11, 12], habitats = { 1: 'bushland', 3: 'rainforest', 4: 'outback', 7: 'outback', 11: 'bushland', 12: 'rainforest' };
  const t = planEncounter({ species, dexIds, biome: 'outback', kind: land, progress: 0.2, habitats });
  const set = new Set(t.slots.map(s => s.species));
  assert.ok(set.has(4) || set.has(7)); assert.ok(!set.has(3));
});
