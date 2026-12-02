import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverAnchoredSpecies } from '../dist/rse-game-data.js';

const up = s => [...s].map(c => c === ' ' ? 0 : 0xbb + c.charCodeAt(0) - 65);
function rom({ upper, gap, S = 268, count = 120 }) {
  const b = new Uint8Array(0x200000), start = 0x100000, name = upper ? s => up(s.toUpperCase()) : s => [...s].map((c, i) => i === 0 ? 0xbb + c.charCodeAt(0) - 65 : 0xd5 + c.charCodeAt(0) - 97);
  const stats = [[45, 49, 49, 45, 65, 65], [60, 62, 63, 60, 80, 80], [80, 82, 83, 80, 100, 100]];
  for (let i = 1; i < count; i++) {
    if (gap && i >= 60 && i < 60 + gap) continue;
    const a = start + i * S, st = stats[i - 1] || [30 + i % 50, 40, 40, 40, 40, 40];
    b.set(st, a); b[a + 6] = 13; b[a + 7] = 4;
    const nm = i === 1 ? 'Bulbasaur' : i === 2 ? 'Ivysaur' : i === 3 ? 'Venusaur' : 'Mon' + String.fromCharCode(97 + i % 26) + String.fromCharCode(97 + (i >> 5));
    b.set([...name(nm), 0xff], a + 44);
  }
  return b;
}
test('mixed-case species names are found', () => {
  const r = discoverAnchoredSpecies(rom({ upper: false }), 'x');
  assert.ok(r); assert.equal(r.statsStride, 268); assert.equal(r.speciesCount, 120);
});
test('upper-case species names (Heart & Soul) are found', () => {
  const r = discoverAnchoredSpecies(rom({ upper: true }), 'x');
  assert.ok(r); assert.equal(r.speciesCount, 120);
});
test('a run of 50 blank ids does not end the table early', () => {
  const r = discoverAnchoredSpecies(rom({ upper: true, gap: 50, count: 200 }), 'x');
  assert.ok(r); assert.equal(r.speciesCount, 200);
});
