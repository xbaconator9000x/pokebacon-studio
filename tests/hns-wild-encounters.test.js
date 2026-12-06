import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverTodWildTable, TOD_WILD, discoverAnchoredAbilities } from '../dist/rse-game-data.js';
import { readGameData, applyGameDataEdits, discoverGameData } from '../dist/game-data.js';
import { RomOutput } from '../dist/rom-writer.js';

const BASE = 0x08000000, S = 268, up = s => [...s].map(c => c === ' ' ? 0 : 0xbb + c.charCodeAt(0) - 65);
function build() {
  const b = new Uint8Array(0x400000), dv = new DataView(b.buffer), start = 0x100000, count = 200;
  const stats = [[45, 49, 49, 45, 65, 65], [60, 62, 63, 60, 80, 80], [80, 82, 83, 80, 100, 100]];
  for (let i = 1; i < count; i++) {
    const a = start + i * S; b.set(stats[i - 1] || [30 + i % 50, 40, 40, 40, 40, 40], a); b[a + 6] = 13; b[a + 7] = 4;
    b.set([...up(i === 1 ? 'BULBASAUR' : i === 2 ? 'IVYSAUR' : i === 3 ? 'VENUSAUR' : 'MON' + String.fromCharCode(65 + i % 26) + String.fromCharCode(65 + (i >> 5))), 0xff], a + 44);
  }
  // 30 headers, 84 bytes each, at 0x300000. Day (1) and night (3) blocks hold land tables.
  const table = 0x300000; let heap = 0x340000;
  const slots = (n, base) => { const p = heap; for (let i = 0; i < n; i++) { b[p + i * 4] = 3; b[p + i * 4 + 1] = 5; dv.setUint16(p + i * 4 + 2, base + i, true); } heap += n * 4; return p; };
  const info = (n, base) => { const s = slots(n, base), p = heap; b[p] = 20; dv.setUint32(p + 4, BASE + s, true); heap += 8; return p; };
  for (let h = 0; h < 30; h++) {
    const a = table + h * 84; b[a] = 0; b[a + 1] = h + 1;
    dv.setUint32(a + 4 + (1 * 5 + 0) * 4, BASE + info(12, 10 + h), true);
    dv.setUint32(a + 4 + (3 * 5 + 0) * 4, BASE + info(12, 50 + h), true);
  }
  b[table + 30 * 84] = 255; b[table + 30 * 84 + 1] = 255;
  dv.setUint32(0x200000, BASE + table, true); // reference to the table
  return b;
}

test('time-of-day wild tables are discovered by structure', () => {
  const r = discoverTodWildTable(build(), 200, null);
  assert.ok(r); assert.equal(r.table, 0x300000); assert.equal(r.count, 30);
  assert.equal(TOD_WILD.stride, 84);
});
test('rows are split per time of day and edits round-trip', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  assert.ok(profile?.capabilities.encounters, 'encounters found');
  const rows = readGameData(b, profile).encounters;
  assert.equal(rows.length, 60);
  const row = rows.find(r => r.key === '0.5@1'); assert.equal(row.time, 'day'); assert.equal(row.groups.land.slots[0].species, 14);
  const g = structuredClone(row.groups.land); g.slots[0].species = 99; g.rate = 33;
  const out = new RomOutput(b); applyGameDataEdits(b, profile, { encounters: { '0.5@1': { land: g } } }, out);
  const p2 = await discoverGameData({ bytes: out.bytes, maps: [], byKey: () => null }, { sourceSha256: 'y' });
  const after = readGameData(out.bytes, p2).encounters;
  assert.equal(after.find(r => r.key === '0.5@1').groups.land.slots[0].species, 99);
  assert.equal(after.find(r => r.key === '0.5@3').groups.land.slots[0].species, 54);
});
test('a time-of-day key is refused on a classic table', async () => {
  const b = build(), profile = await discoverGameData({ bytes: b, maps: [], byKey: () => null }, { sourceSha256: 'x' });
  profile.wildTod = false;
  assert.throws(() => applyGameDataEdits(b, profile, { encounters: { '0.5@1': { land: { rate: 1, slots: Array(12).fill({ minLevel: 1, maxLevel: 2, species: 5 }) } } } }, new RomOutput(b)), /Invalid encounter map key/);
});

test('species rename on a record with an inline name is not overwritten by the record write', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { species: { 1: { name: 'BACONSAUR' }, 2: { name: 'RENAMED', stats: [61, 62, 63, 60, 80, 80] } } }, o);
  const after = readGameData(o.bytes, profile).species;
  assert.equal(after[1].name.toUpperCase(), 'BACONSAUR');
  assert.equal(after[2].name.toUpperCase(), 'RENAMED');
  assert.equal(after[2].stats[0], 61);
});

test('expansion-layout species types are editable and named with the expansion enum', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  assert.equal(profile.typeNames[11], 'Fire');
  assert.equal(profile.typeNames[13], 'Grass');
  assert.ok(profile.speciesFields.includes('types'));
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { species: { 1: { types: [11, 8] } } }, o);
  assert.deepEqual(readGameData(o.bytes, profile).species[1].types, [11, 8]);
  assert.throws(() => applyGameDataEdits(b, profile, { species: { 1: { types: [21, 1] } } }, new RomOutput(b)), /types/);
});

test('268-byte species records expose gender ratio, egg cycles and friendship', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  if (profile.speciesLayout.stride !== 268) return;
  assert.ok(profile.speciesFields.includes('genderRatio'));
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { species: { 1: { genderRatio: 255, eggCycles: 25, friendship: 200 } } }, o);
  const s = readGameData(o.bytes, profile).species[1];
  assert.deepEqual([s.genderRatio, s.eggCycles, s.friendship], [255, 25, 200]);
});

test('268-byte species records edit u16 ability ids', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  if (profile.speciesLayout.stride !== 268) return;
  assert.ok(profile.speciesFields.includes('abilities'));
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { species: { 1: { abilities: [22, 300] } } }, o);
  assert.deepEqual(readGameData(o.bytes, profile).species[1].abilities, [22, 300]);
  assert.throws(() => applyGameDataEdits(b, profile, { species: { 1: { abilities: [5000, 1] } } }, new RomOutput(b)), /Ability/);
});

test('268-byte species records read and write the per-record level-up learnset pointer', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  if (profile.speciesLayout.stride !== 268) return;
  assert.ok(profile.speciesFields.includes('learnset'));
  profile.moveCount = 900; // the synthetic ROM has no move table
  const o = new RomOutput(b);
  const learnset = [{ level: 1, move: 33 }, { level: 1, move: 52 }, { level: 5, move: 89 }];
  applyGameDataEdits(b, profile, { species: { 1: { learnset } } }, o);
  assert.deepEqual(readGameData(o.bytes, profile).species[1].learnset, learnset.map(e => ({ move: e.move, level: e.level })));
  assert.throws(() => applyGameDataEdits(b, profile, { species: { 1: { learnset: [{ level: 9, move: 33 }, { level: 2, move: 33 }] } } }, new RomOutput(b)), /ordered/);
});

test('268-byte species records read and write expansion evolution lists', async () => {
  const b = build(), dv = new DataView(b.buffer), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  if (profile.speciesLayout.stride !== 268) return;
  assert.ok(profile.speciesFields.includes('evolutions'));
  assert.equal(profile.evolutionUi.defaultMethod, 1);
  profile.speciesCount = 200; profile.itemCount = 500;
  // species 1 evolves into 2 at level 16 with a conditions pointer that must survive an unrelated edit
  const list = 0x1f0000, rec = profile.baseStats + 1 * 268;
  dv.setUint16(list, 1, true); dv.setUint16(list + 2, 16, true); dv.setUint16(list + 4, 2, true); dv.setUint32(list + 8, 0x08123456, true); dv.setUint16(list + 12, 0xffff, true);
  dv.setUint32(rec + 164, 0x08000000 + list, true);
  assert.deepEqual(readGameData(b, profile).species[1].evolutions, [{ method: 1, param: 16, species: 2 }]);
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { species: { 1: { evolutions: [{ method: 1, param: 16, species: 2 }, { method: 3, param: 20, species: 3 }] } } }, o);
  const out = readGameData(o.bytes, profile).species[1].evolutions;
  assert.deepEqual(out, [{ method: 1, param: 16, species: 2 }, { method: 3, param: 20, species: 3 }]);
  const at = new DataView(o.bytes.buffer, o.bytes.byteOffset).getUint32(rec + 164, true) - 0x08000000;
  assert.equal(new DataView(o.bytes.buffer, o.bytes.byteOffset).getUint32(at + 8, true), 0x08123456);
  assert.throws(() => applyGameDataEdits(b, profile, { species: { 1: { evolutions: [{ method: 5, param: 0, species: 3 }] } } }, new RomOutput(b)), /editable/);
});

test('expansion move records edit type and rename through text pointers', async () => {
  const b = build(), reader = { bytes: b, maps: [], byKey: () => null }, profile = await discoverGameData(reader, { sourceSha256: 'x' });
  const at = 0x180000, dv = new DataView(b.buffer);
  b.set([...up('TACKLE'), 0xff], 0x1c0000);
  for (let i = 1; i < 60; i++) dv.setUint32(at + i * 68, 0x08000000 + 0x1c0000, true);
  profile.capabilities = { ...profile.capabilities, moves: true };
  profile.moves = at; profile.moveCount = 60;
  profile.moveLayout = { stride: 68, namePtr: 0, fields: { power: { at: 8, sh: 23, bits: 9 }, accuracy: { at: 9, sh: 24, bits: 7 }, pp: { at: 11, sh: 24, bits: 8 }, type: { at: 7, sh: 24, bits: 5 } } };
  const o = new RomOutput(b);
  applyGameDataEdits(b, profile, { moves: { 33: { name: 'BACON BASH', type: 11, power: 200 } } }, o);
  const m = readGameData(o.bytes, profile).moves[33];
  assert.equal(m.name, 'BACON BASH'); assert.equal(m.type, 11); assert.equal(m.power, 200);
  assert.equal(readGameData(o.bytes, profile).moves[34].name, 'TACKLE');
});

test('expansion ability names are found by their inline records', () => {
  const b = new Uint8Array(0x20000), S = 28, base = 0x8000, names = { 0: '-------', 1: 'STENCH', 2: 'DRIZZLE', 3: 'SPEED BOOST', 22: 'INTIMIDATE', 34: 'CHLOROPHYLL', 65: 'OVERGROW' };
  const enc = t => [...t].map(c => c === ' ' ? 0 : c === '-' ? 0xae : 0xbb + c.charCodeAt(0) - 65);
  for (let i = 0; i < 70; i++) { const n = names[i] || 'ABILITY' + String.fromCharCode(65 + i % 26); b.set([...enc(n), 0xff], base + i * S); new DataView(b.buffer).setUint32(base + i * S + 20, 0x08100000, true); }
  const r = discoverAnchoredAbilities(b);
  assert.equal(r.abilityNames, base); assert.equal(r.abilityNameLength, S); assert.equal(r.abilityCount, 70);
});
