import test from "node:test";
import assert from "node:assert/strict";
import { packFrame, unpackFrame, validEntry, addToLibrary, loadLibrary, removeFromLibrary, libraryFor } from "../dist/bag-library.js";
import { FRAME_PIXELS } from "../dist/bag-art.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const frame = (n) => Array.from({ length: FRAME_PIXELS }, (_, i) => (i + n) % 16);
const entry = (label, pockets = 3) => ({
  id: label, label,
  sheets: [{ frames: Array.from({ length: pockets + 1 }, (_, i) => packFrame(frame(i))), palette: Array.from({ length: 16 }, (_, i) => "#" + (i * 0x111111).toString(16).padStart(6, "0")), order: Array.from({ length: pockets }, (_, i) => i + 1) }],
});

test("pictures survive packing", () => {
  const f = frame(5);
  assert.deepEqual(unpackFrame(packFrame(f)), f);
});
test("entries are checked and the library keeps its newest first", () => {
  const store = memory();
  assert.ok(validEntry(entry("A")));
  assert.ok(!validEntry({ ...entry("B"), sheets: [] }));
  addToLibrary(entry("A"), store); addToLibrary(entry("B"), store); addToLibrary(entry("A"), store);
  assert.deepEqual(loadLibrary(store).map((e) => e.label), ["A", "B"]);
  assert.deepEqual(removeFromLibrary("B", store).map((e) => e.label), ["A"]);
  store.setItem("pokebacon.bagLibrary.v1", "not json");
  assert.deepEqual(loadLibrary(store), []);
});
test("a bag with fewer pockets wraps onto a bigger one, closed bag stays first", () => {
  const out = libraryFor(entry("A", 3), 0, [1, 2, 3, 4, 5], 6);
  assert.equal(out.frames.length, 6);
  assert.deepEqual(out.frames[0], frame(0));
  assert.deepEqual(out.frames[1], frame(1));
  assert.deepEqual(out.frames[4], frame(1)); // fourth pocket wraps to the first
  assert.equal(out.matched, 3);
  assert.equal(out.pockets, 5);
});
