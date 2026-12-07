import test from 'node:test';
import assert from 'node:assert/strict';
import { findTrainerMoneyTable, readTrainerMoney, writeTrainerMoney, payoutFor } from '../dist/trainer-money.js';
const mk = () => { const r = new Uint8Array(512).fill(0x11); r.fill(0, 0, 8); let o = 64; for (let i = 0; i < 10; i++) { r.set([i + 3, 5 + i, 0, 0], o); o += 4; } r.set([0xff, 5, 0, 0], o); return r; };
test('finds and reads table', () => { const t = findTrainerMoneyTable(mk()); assert.equal(t.offset, 64); assert.equal(t.count, 10); assert.equal(readTrainerMoney(mk(), t).entries[2].value, 7); });
test('writes edits and rejects bad', () => { const r = mk(), t = findTrainerMoneyTable(r); assert.equal(readTrainerMoney(writeTrainerMoney(r, t, { 3: 40 }), t).entries[0].value, 40); assert.throws(() => writeTrainerMoney(r, t, { 3: 0 })); assert.throws(() => writeTrainerMoney(r, t, { 60: 4 })); });
test('payout', () => assert.equal(payoutFor(5, 20), 400));
import { validateGameEdits } from '../dist/game-edits.js';
test('project validation accepts payout edits and rejects bad', () => {
  const h = 'a'.repeat(64);
  validateGameEdits({ romEdits: { [h]: { trainerMoney: { 3: 40 } } } });
  assert.throws(() => validateGameEdits({ romEdits: { [h]: { trainerMoney: { 3: 999 } } } }));
});
test('FireRed 2-byte payout entries are found, read and written', async () => {
  const { findTrainerMoneyTable, readTrainerMoney, writeTrainerMoney } = await import('../dist/trainer-money.js');
  const rom = new Uint8Array(1024);
  for (let i = 0; i < 50; i++) { rom[100 + i * 2] = 40 + i; rom[101 + i * 2] = 10 + (i % 7); }
  rom[200] = 0xff; rom[201] = 5;
  const t = findTrainerMoneyTable(rom);
  assert.ok(t); assert.equal(t.stride, 2); assert.equal(t.count, 50);
  assert.deepEqual(readTrainerMoney(rom, t).entries[0], { classId: 40, value: 10 });
  assert.equal(readTrainerMoney(rom, t).defaultValue, 5);
  assert.equal(writeTrainerMoney(rom, t, { 41: 99 })[100 + 2 + 1], 99);
});
