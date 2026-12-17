import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverPackedLearnsetTable, discoverTrainerTable, discoverWildTable, discoverAnchoredSpecies, discoverNativeTables } from '../dist/rse-game-data.js';

const BASE = 0x08000000;
const up = s => [...s].map(c => c === ' ' ? 0 : c === '-' ? 0xae : 0xbb + c.charCodeAt(0) - 65);

test('packed level-up lists accept level 0, unordered levels and empty lists', () => {
  const b = new Uint8Array(0x20000), dv = new DataView(b.buffer), table = 0x1000, count = 30;
  let heap = 0x4000;
  for (let i = 0; i < count; i++) {
    const words = i === 4 ? [] : i === 7 ? [0 << 9 | 5, 27 << 9 | 36, 20 << 9 | 75] : [1 << 9 | 33, 5 << 9 | 45];
    dv.setUint32(table + i * 4, BASE + heap, true);
    words.forEach((w, n) => dv.setUint16(heap + n * 2, w, true));
    dv.setUint16(heap + words.length * 2, 0xffff, true);
    heap += (words.length + 1) * 2;
  }
  assert.equal(discoverPackedLearnsetTable(b, count, 400)?.table, table);
  assert.equal(discoverPackedLearnsetTable(b, count, 30), null, 'moves past the move count are refused');
});

test('trainer tables skip blank records between trainers and trim blank padding', () => {
  const b = new Uint8Array(0x40000), dv = new DataView(b.buffer), at = 0x8000, party = 0x20000;
  // Placeholder entry 0 (name starts with 0xff), then real trainers with every seventh record blank.
  b[at + 4] = 0xff;
  for (let i = 1; i <= 600; i++) {
    if (i % 7 === 0) continue;
    const a = at + i * 40;
    b[a + 1] = i % 70; b.set([...up('TRAINER'), 0xff], a + 4);
    b[a + 32] = 1; dv.setUint32(a + 36, BASE + party, true);
  }
  // A class-name table directly before the trainers.
  const classes = at - Math.ceil(70 * 13 / 4) * 4;
  for (let i = 0; i < 70; i++) b.set([...up('CLASS'), 0xff], classes + i * 13);
  const t = discoverTrainerTable(b);
  assert.ok(t, 'found');
  assert.equal(t.trainers, at);
  assert.equal(t.count, 601, 'ends at the last real trainer');
  assert.equal(t.classes, classes);
});

test('wild tables accept unused species 0 slots and report them', () => {
  const b = new Uint8Array(0x40000), dv = new DataView(b.buffer), table = 0x1000, rows = 25;
  let heap = 0x10000;
  const slots = (n, zero) => { const p = heap; for (let i = 0; i < n; i++) { b[p + i * 4] = 3; b[p + i * 4 + 1] = 5; dv.setUint16(p + i * 4 + 2, zero && i === 0 ? 0 : 10 + i, true); } heap += n * 4; return p; };
  const info = (n, zero) => { const s = slots(n, zero), p = heap; b[p] = 20; dv.setUint32(p + 4, BASE + s, true); heap += 8; return p; };
  for (let r = 0; r < rows; r++) {
    const a = table + r * 20; b[a] = 0; b[a + 1] = r + 1;
    dv.setUint32(a + 4, BASE + info(12, r === 3), true);
  }
  b[table + rows * 20] = 255; b[table + rows * 20 + 1] = 255;
  const w = discoverWildTable(b, 100, null);
  assert.equal(w?.table, table);
  assert.equal(w.count, rows);
  assert.equal(w.hasEmpty, true);
});

test('Heart & Soul style species records are found even when Venusaur has changed HP', () => {
  const S = 40, b = new Uint8Array(0x300000), stats = 0x100000, names = 0x200000, moveNames = names + 462 * 11 + 2;
  const mons = [[45, 49, 49, 45, 65, 65], [60, 62, 63, 60, 80, 80], [90, 82, 83, 80, 100, 100]];
  for (let i = 1; i < 462; i++) {
    const a = stats + i * S, m = mons[i - 1] || [30 + i % 50, 40, 40, 40, 40, 40];
    b.set(m, a); b[a + 6] = 12; b[a + 7] = 3; b[a + 8] = 45;
    const n = i === 1 ? 'BULBASAUR' : i === 2 ? 'IVYSAUR' : i === 3 ? 'VENUSAUR' : 'MON' + String.fromCharCode(65 + i % 26) + String.fromCharCode(65 + (i >> 5));
    b.set([...up(n), 0xff], names + i * 11);
  }
  b.set([0xac, 0xac, 0xac, 0xac, 0xac, 0xac, 0xac, 0xac, 0xac, 0xac, 0xff], names);
  // Move names (13 bytes, "-" then POUND) and 12-byte move records (Pound, Karate Chop).
  b.set([0xae, 0xff], moveNames); b.set([...up('POUND'), 0xff], moveNames + 13);
  for (let i = 2; i < 368; i++) b.set([...up('MOVE' + String.fromCharCode(65 + i % 26)), 0xff], moveNames + i * 13);
  const moves = 0x180000;
  for (let i = 1; i < 368; i++) { const a = moves + i * 12; b.set(i === 1 ? [0, 40, 0, 100, 35] : i === 2 ? [43, 50, 1, 100, 25] : [1, 40, 0, 100, 10], a); }
  const found = discoverAnchoredSpecies(b, 'x');
  assert.ok(found, 'species found');
  assert.equal(found.statsStride, S);
  assert.equal(found.speciesCount, 462, 'count follows the names table');
  assert.ok(found.capabilities.moves, 'moves found');
  assert.equal(found.moves, moves);
  assert.equal(found.moveNames, moveNames);
  assert.ok(discoverNativeTables(b, names, 462)?.moveCount >= 200);
});
