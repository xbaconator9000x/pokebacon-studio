import test from 'node:test';
import assert from 'node:assert/strict';
import { findDexTables, readDexOrder, dexOrderWrites, DEX_SPECIES } from '../dist/dex-order.js';
const SIZE = DEX_SPECIES * 2, STEP = (SIZE + 3) & ~3;
function rom() {
  const r = new Uint8Array(STEP * 4 + 64), base = STEP;
  const put = (a, i, v) => { r[a + i * 2] = v & 255; r[a + i * 2 + 1] = v >> 8; };
  const nat = (i) => (i < 276 ? i + 1 : i - 24);
  for (let i = 0; i < DEX_SPECIES; i++) { put(base, i, nat(i)); put(base - STEP, i, i + 1); put(base + STEP, i, nat(i)); }
  return { r, base };
}
test('findDexTables locates the National-anchored tables', () => {
  const { r, base } = rom();
  const t = findDexTables(r);
  assert.ok(t);
  assert.equal(t.speciesToNational, base);
});
test('no tables in an empty buffer', () => assert.equal(findDexTables(new Uint8Array(5000)), null));
test('exports are functions', () => { assert.equal(typeof readDexOrder, 'function'); assert.equal(typeof dexOrderWrites, 'function'); });
