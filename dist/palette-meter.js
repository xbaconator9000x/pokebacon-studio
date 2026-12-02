// Live GBA palette budget for the map being painted. Pure and DOM-free so it can be tested.
import { packColourSets } from './palette-packing.js';

// pixels: RGBA bytes. Each 8x8 tile becomes a set of 15-bit colours (transparent pixels ignored).
export function tileColourSets(pixels, width, height) {
  const sets = [], over = [];
  for (let ty = 0; ty + 8 <= height; ty += 8) for (let tx = 0; tx + 8 <= width; tx += 8) {
    const s = new Set();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const i = ((ty + y) * width + tx + x) * 4;
      if (pixels[i + 3] < 128) continue;
      s.add((pixels[i] >> 3) | (pixels[i + 1] >> 3) << 5 | (pixels[i + 2] >> 3) << 10);
    }
    if (!s.size) continue;
    if (s.size > 15) over.push({ x: tx / 8, y: ty / 8, colours: s.size }); else sets.push(s);
  }
  return { sets, over };
}

export function measurePalettes(pixels, width, height, { limit = 13, budgetMs = 400 } = {}) {
  const { sets, over } = tileColourSets(pixels, width, height);
  const palettes = sets.length ? packColourSets(sets, { limit, budgetMs }).length : 0;
  const state = over.length ? 'over-colours' : palettes > limit ? 'over' : palettes >= limit - 1 ? 'tight' : 'ok';
  return { palettes, limit, tilesOver15: over.length, state };
}

export function meterLabel(r) {
  if (r.tilesOver15) return `Palettes ${r.palettes}/${r.limit} · ${r.tilesOver15} tile${r.tilesOver15 === 1 ? '' : 's'} over 15 colours`;
  return `Palettes ${r.palettes}/${r.limit}`;
}

export function meterAdvice(r) {
  if (r.state === 'ok') return 'Plenty of room. Exports fit these colours exactly.';
  if (r.state === 'tight') return 'Close to the limit. Exports will still fit, but new colours may need adjusting.';
  if (r.state === 'over') return 'Over the GBA limit. Export will automatically fit the artwork to the palettes, which can soften colours.';
  return 'Some tiles use more than 15 colours. Export will automatically reduce those tiles.';
}
