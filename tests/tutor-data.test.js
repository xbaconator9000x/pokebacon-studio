import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTutor, readTutor, findTutors, TUTOR_COUNT } from '../dist/tutor-data.js';
import { validateGameEdits } from '../dist/game-edits.js';
test('round trip', () => { const f = Array.from({ length: TUTOR_COUNT }, (_, i) => i % 4 === 1); const rom = new Uint8Array(32); rom.set(encodeTutor(f), 4); assert.deepEqual(readTutor(rom, { offset: 0 }, 1), f); });
test('high bit round trips', () => { const f = Array(TUTOR_COUNT).fill(false); f[29] = true; const rom = new Uint8Array(8); rom.set(encodeTutor(f), 4); assert.equal(readTutor(rom, { offset: 0 }, 1)[29], true); });
test('rejects wrong length', () => assert.throws(() => encodeTutor([true])));
test('empty rom finds nothing', () => assert.equal(findTutors(new Uint8Array(4096)), null));
test('project validation', () => { const h = 'c'.repeat(64); validateGameEdits({ romEdits: { [h]: { tutors: { 1: Array(30).fill(false) } } } }); assert.throws(() => validateGameEdits({ romEdits: { [h]: { tutors: { 1: [1] } } } })); });
