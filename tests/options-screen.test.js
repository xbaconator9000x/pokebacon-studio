import test from "node:test";
import assert from "node:assert/strict";
import { findOptionsScreen, optionsRect, clampPosition, installOptionsScreen, drawOptionsScreen, validateOptionsEdits, optionsEditCount } from "../dist/options-screen.js";
import { RomOutput } from "../dist/rom-writer.js";
import { editCount, validateGameEdits } from "../dist/game-edits.js";

const TABLE = 0x2000;
const END = [255, 0, 0, 0, 0, 0, 0, 0];
const EMERALD = [[1, 2, 1, 26, 2, 1, 2, 0], [0, 2, 5, 26, 14, 1, 0x36, 0], END];
const FIRERED = [[1, 2, 3, 26, 2, 1, 2, 0], [0, 2, 7, 26, 12, 1, 0x36, 0], [2, 0, 0, 30, 2, 15, 0x6e, 1], END];
function rom({ game = "BPEE", table = game === "BPEE" ? EMERALD : FIRERED, copies = 1 } = {}) {
  const bytes = new Uint8Array(0x20000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  for (let i = 0; i < copies; i++) bytes.set(table.flat(), TABLE + i * 0x100);
  return bytes;
}

test("reads the Options windows from the ROM", () => {
  const emerald = findOptionsScreen(rom());
  assert.equal(emerald.game, "emerald");
  assert.deepEqual(optionsRect(emerald, undefined, "title"), { left: 2, top: 1, width: 26, height: 2 });
  assert.deepEqual(optionsRect(emerald, undefined, "list"), { left: 2, top: 5, width: 26, height: 14 });
  assert.equal(emerald.windows.help, undefined);
  for (const code of ["BPRE", "BPGE"]) {
    const firered = findOptionsScreen(rom({ game: code }));
    assert.equal(firered.game, "firered");
    assert.deepEqual(optionsRect(firered, undefined, "list"), { left: 2, top: 7, width: 26, height: 12 });
    assert.deepEqual(optionsRect(firered, undefined, "help"), { left: 0, top: 0, width: 30, height: 2 });
  }
});

test("refuses what it cannot identify", () => {
  assert.equal(findOptionsScreen(rom({ game: "AXVE", table: EMERALD })), null);
  assert.equal(findOptionsScreen(rom({ copies: 0 })), null);
  assert.equal(findOptionsScreen(rom({ copies: 2 })), null);
  // The other game's table is not accepted.
  assert.equal(findOptionsScreen(rom({ game: "BPEE", table: FIRERED })), null);
  assert.equal(findOptionsScreen(rom({ game: "BPRE", table: EMERALD })), null);
  for (const [i, field, value] of [[0, 0, 0], [0, 4, 4], [0, 5, 7], [1, 3, 20], [1, 4, 18], [1, 6, 0x40], [2, 0, 0]]) {
    const table = EMERALD.map((r) => r.slice());
    table[i][field] = value;
    assert.equal(findOptionsScreen(rom({ table })), null, `row ${i} field ${field}`);
  }
  const none = rom({ copies: 0 });
  assert.throws(() => installOptionsScreen(new RomOutput(none), none, { list: { left: 1, top: 5 } }), /could not be identified/);
  const emerald = rom();
  assert.throws(() => installOptionsScreen(new RomOutput(emerald), emerald, { help: { left: 0, top: 18 } }), /no button help bar/);
});

test("writes only the changed positions, which read back", () => {
  const source = rom({ game: "BPRE" }), output = new RomOutput(source);
  const edit = { list: { left: 3, top: 8 }, help: { left: 0, top: 18 } };
  assert.deepEqual(installOptionsScreen(output, source, edit), ["Options option list position", "Options button help bar position"]);
  const changed = [...source.keys()].filter((i) => source[i] !== output.bytes[i]);
  assert.deepEqual(changed, [TABLE + 9, TABLE + 10, TABLE + 18]);
  const again = findOptionsScreen(output.bytes.slice(0, source.length));
  assert.deepEqual(optionsRect(again, undefined, "list"), { left: 3, top: 8, width: 26, height: 12 });
  assert.deepEqual(optionsRect(again, undefined, "help"), { left: 0, top: 18, width: 30, height: 2 });
});

test("keeps windows on screen", () => {
  const screen = findOptionsScreen(rom());
  assert.deepEqual(clampPosition(screen, "list", { left: 9, top: 9 }), { left: 4, top: 6 });
  assert.deepEqual(clampPosition(screen, "title", { left: -3, top: 99 }), { left: 0, top: 18 });
  const source = rom();
  assert.throws(() => installOptionsScreen(new RomOutput(source), source, { list: { left: 5, top: 5 } }), /does not fit/);
});

test("saved edits are checked and counted", () => {
  const edit = { title: { left: 3, top: 1 } };
  validateOptionsEdits(edit);
  assert.equal(optionsEditCount(edit), 1);
  assert.equal(editCount({ options: edit }), 1);
  assert.throws(() => validateOptionsEdits({ title: { left: -1, top: 1 } }));
  assert.throws(() => validateOptionsEdits({ frames: { left: 1, top: 1 } }));
  assert.throws(() => validateGameEdits({ romEdits: { ["a".repeat(64)]: { options: [] } } }));
});

test("the preview moves the text but not the frames", () => {
  const screen = findOptionsScreen(rom());
  const glyphs = () => ({ width: 6, pixels: [[0, 0, 1]] });
  const frame = { pixels: new Uint8Array(576).fill(1), colours: ["#000000", "#102030"] };
  const picture = (edit) => drawOptionsScreen(new Uint8ClampedArray(240 * 160 * 4), { screen, edit, glyphs, frame });
  const at = (p, x, y) => [...p.subarray((y * 240 + x) * 4, (y * 240 + x) * 4 + 3)];
  const ink = [99, 99, 99], border = [16, 32, 48];
  assert.deepEqual(at(picture(), 24, 9), ink); // heading, where the stock game prints it
  assert.deepEqual(at(picture({ title: { left: 4, top: 1 } }), 40, 9), ink);
  assert.deepEqual(at(picture(), 12, 4), border);
  assert.deepEqual(at(picture({ title: { left: 4, top: 1 } }), 12, 4), border);
  // A window moved onto a frame covers it.
  assert.deepEqual(at(picture({ title: { left: 0, top: 1 } }), 12, 12), [255, 255, 255]);
});
