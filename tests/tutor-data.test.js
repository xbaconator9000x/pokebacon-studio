import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTutor, readTutor, findTutors, TUTOR_COUNT } from '../dist/tutor-data.js';
import { validateGameEdits } from '../dist/game-edits.js';
test('round trip', () => { const f = Array.from({ length: TUTOR_COUNT }, (_, i) => i % 4 === 1); const rom = new Uint8Array(32); rom.set(encodeTutor(f), 4); assert.deepEqual(readTutor(rom, { offset: 0 }, 1), f); });
test('high bit round trips', () => { const f = Array(TUTOR_COUNT).fill(false); f[29] = true; const rom = new Uint8Array(8); rom.set(encodeTutor(f), 4); assert.equal(readTutor(rom, { offset: 0 }, 1)[29], true); });
test('rejects wrong length', () => assert.throws(() => encodeTutor([true])));
test('empty rom finds nothing', () => assert.equal(findTutors(new Uint8Array(4096)), null));
test('project validation', () => { const h = 'c'.repeat(64); validateGameEdits({ romEdits: { [h]: { tutors: { 1: Array(30).fill(false) } } } }); assert.throws(() => validateGameEdits({ romEdits: { [h]: { tutors: { 1: [1] } } } })); });
test('FireRed layout: 15 tutors, u16 learnsets, optional padding', () => {
  for (const pad of [0, 2]) {
    const rom = new Uint8Array(2048), moves = [5, 14, 25, 34, 38, 68, 69, 102, 118, 135, 138, 86, 153, 157, 164];
    moves.forEach((m, i) => { rom[100 + i * 2] = m & 255; rom[101 + i * 2] = m >> 8; });
    const t0 = 100 + 30 + pad;
    const put = (sp, v) => { rom[t0 + sp * 2] = v & 255; rom[t0 + sp * 2 + 1] = v >> 8; };
    put(1, 0x409a); put(151, 0x7fff);
    const t = findTutors(rom);
    assert.ok(t); assert.equal(t.count, 15); assert.equal(t.stride, 2); assert.equal(t.offset, t0);
    assert.deepEqual(readTutor(rom, t, 1).map(Number).join(''), '010110010000001');
    const flags = Array(15).fill(false); flags[0] = true; flags[14] = true;
    const enc = encodeTutor(flags, t); assert.equal(enc.length, 2); assert.equal(enc[0] | (enc[1] << 8), 0x4001);
    assert.throws(() => encodeTutor(Array(30).fill(false), t));
  }
});
