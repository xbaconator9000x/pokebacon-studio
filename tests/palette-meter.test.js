import test from 'node:test';
import assert from 'node:assert/strict';
import { tileColourSets, measurePalettes, meterLabel } from '../dist/palette-meter.js';

function img(w, h, fill) { const p = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y); p.set(c, (y * w + x) * 4); } return p; }

test('a flat image uses one palette', () => {
  const r = measurePalettes(img(32, 32, () => [10, 200, 40, 255]), 32, 32);
  assert.equal(r.palettes, 1); assert.equal(r.state, 'ok'); assert.equal(meterLabel(r), 'Palettes 1/13');
});
test('transparent tiles are ignored', () => {
  assert.equal(tileColourSets(img(16, 16, () => [0, 0, 0, 0]), 16, 16).sets.length, 0);
});
test('tiles with more than 15 colours are reported', () => {
  const r = measurePalettes(img(8, 8, (x, y) => [x * 32, y * 32, 0, 255]), 8, 8);
  assert.equal(r.tilesOver15, 1); assert.equal(r.state, 'over-colours');
});
test('many distinct tiles exceed the palette limit', () => {
  const r = measurePalettes(img(8 * 20, 8, x => { const t = Math.floor(x / 8); return [t * 12, 255 - t * 12, 0, 255]; }), 160, 8, { limit: 13 });
  assert.equal(r.palettes, 2); // 20 flat tiles = 20 colours, 15 per palette
  const wide = img(8 * 40, 8, (x, y) => { const t = Math.floor(x / 8), k = (y * 8 + x % 8) % 15; return [(t * 40 + k * 3) % 256, (t * 7 + k * 17) % 256, (k * 29 + t) % 256, 255]; });
  assert.ok(measurePalettes(wide, 320, 8).palettes > 13);
});
