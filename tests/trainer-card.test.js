import test from "node:test";
import assert from "node:assert/strict";
import { findTrainerCard, cardRect, clampPosition, installTrainerCard, drawTrainerCard, validateTrainerCardEdits, trainerCardEditCount } from "../dist/trainer-card.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const TABLE = 0x2000;
const END = [255, 0, 0, 0, 0, 0, 0, 0];
const stock = () => [
  [1, 2, 15, 27, 4, 15, 0x53, 2],
  [1, 1, 1, 28, 18, 15, 1, 0],
  [3, 19, 5, 9, 10, 8, 0x50, 1],
  END,
];
function rom({ game = "BPEE", table = stock(), copies = 1 } = {}) {
  const bytes = new Uint8Array(0x20000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  for (let i = 0; i < copies; i++) bytes.set(table.flat(), TABLE + i * 0x100);
  return bytes;
}

test("reads the card windows from the ROM", () => {
  for (const [code, game] of [["BPEE", "emerald"], ["BPRE", "firered"], ["BPGE", "firered"]]) {
    const card = findTrainerCard(rom({ game: code }));
    assert.equal(card.game, game);
    assert.deepEqual(cardRect(card, undefined, "text"), { left: 1, top: 1, width: 28, height: 18 });
    assert.deepEqual(cardRect(card, undefined, "picture"), { left: 19, top: 5, width: 9, height: 10 });
  }
});

test("refuses what it cannot identify", () => {
  assert.equal(findTrainerCard(rom({ game: "AXVE" })), null);
  assert.equal(findTrainerCard(rom({ copies: 0 })), null);
  assert.equal(findTrainerCard(rom({ copies: 2 })), null);
  for (const [i, field, value] of [[0, 4, 6], [1, 0, 0], [1, 3, 20], [2, 5, 7], [2, 0, 2], [2, 3, 20], [3, 0, 0]]) {
    const table = stock().map((r) => r.slice());
    table[i][field] = value;
    assert.equal(findTrainerCard(rom({ table })), null, `row ${i} field ${field}`);
  }
  const none = rom({ copies: 0 });
  assert.throws(() => installTrainerCard(new RomOutput(none), none, { picture: { left: 2, top: 5 } }), /could not be identified/);
});

test("writes only the changed positions, which read back", () => {
  const source = rom(), output = new RomOutput(source);
  const edit = { text: { left: 2, top: 0 }, picture: { left: 2, top: 6 } };
  assert.deepEqual(installTrainerCard(output, source, edit), ["Trainer Card card text position", "Trainer Card trainer picture position"]);
  const changed = [...source.keys()].filter((i) => source[i] !== output.bytes[i]);
  assert.deepEqual(changed, [TABLE + 9, TABLE + 10, TABLE + 17, TABLE + 18]);
  const again = findTrainerCard(output.bytes.slice(0, source.length));
  assert.deepEqual(cardRect(again, undefined, "text"), { left: 2, top: 0, width: 28, height: 18 });
  assert.deepEqual(cardRect(again, undefined, "picture"), { left: 2, top: 6, width: 9, height: 10 });
});

test("keeps windows on screen", () => {
  const card = findTrainerCard(rom());
  assert.deepEqual(clampPosition(card, "text", { left: 9, top: 9 }), { left: 2, top: 2 });
  assert.deepEqual(clampPosition(card, "picture", { left: -3, top: 99 }), { left: 0, top: 10 });
  assert.throws(() => installTrainerCard(new RomOutput(rom()), rom(), { picture: { left: 22, top: 5 } }), /does not fit/);
});

test("saved edits are checked and counted", () => {
  const edit = { picture: { left: 2, top: 5 } };
  validateTrainerCardEdits(edit);
  assert.equal(trainerCardEditCount(edit), 1);
  assert.equal(editCount({ trainerCard: edit }), 1);
  assert.throws(() => validateTrainerCardEdits({ picture: { left: -1, top: 5 } }));
  assert.throws(() => validateTrainerCardEdits({ badges: { left: 1, top: 1 } }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { trainerCard: [] } } }));
});

test("the preview moves with each window", () => {
  const card = findTrainerCard(rom());
  const glyphs = () => ({ width: 6, pixels: [[0, 0, 1]] });
  const picture = (edit) => drawTrainerCard(new Uint8ClampedArray(240 * 160 * 4), { card, edit, glyphs });
  const at = (p, x, y) => [...p.subarray((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)];
  const ink = [98, 98, 98], figure = [120, 136, 156];
  assert.deepEqual(at(picture(), 24, 41), ink); // name, where the stock game prints it
  assert.deepEqual(at(picture({ text: { left: 2, top: 2 } }), 32, 49), ink);
  assert.deepEqual(at(picture(), 175, 53), figure);
  assert.deepEqual(at(picture({ picture: { left: 2, top: 5 } }), 39, 53), figure);
});
