import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTmhm, readTmhm, tmhmLabel, findTmhmMoves, findTmhmLearnsets } from '../dist/tmhm-data.js';
import { validateGameEdits } from '../dist/game-edits.js';
test('encode and read round trip', () => { const f = Array.from({ length: 58 }, (_, i) => i % 3 === 0); const rom = new Uint8Array(32); rom.set(encodeTmhm(f), 8); assert.deepEqual(readTmhm(rom, { offset: 0 }, 1), f); });
test('labels', () => { assert.equal(tmhmLabel(0), 'TM01'); assert.equal(tmhmLabel(49), 'TM50'); assert.equal(tmhmLabel(50), 'HM01'); assert.equal(tmhmLabel(57), 'HM08'); });
test('rejects wrong length', () => assert.throws(() => encodeTmhm([true])));
test('finds nothing in empty rom', () => { assert.equal(findTmhmMoves(new Uint8Array(4096)), null); assert.equal(findTmhmLearnsets(new Uint8Array(4096)), null); });
test('project validation', () => { const h = 'b'.repeat(64); validateGameEdits({ romEdits: { [h]: { tmhm: { 1: Array(58).fill(true) } } } }); assert.throws(() => validateGameEdits({ romEdits: { [h]: { tmhm: { 1: [true] } } } })); });
