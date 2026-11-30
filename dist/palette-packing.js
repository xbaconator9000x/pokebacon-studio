// Packs sets of colours (one set per 8x8 tile) into as few 15-colour palettes as possible.
// The greedy first-fit packer rejects artwork that a better assignment fits exactly, so this tries
// many deterministic orderings and a merge pass before the export gives up on exact colours.
const MAX = 15;
const key = s => [...s].sort((a, b) => a - b).join(',');
const subset = (a, b) => { if (a.size > b.size) return false; for (const c of a) if (!b.has(c)) return false; return true; };
function rng(seed) { let x = seed >>> 0 || 1; return () => (x = Math.imul(x ^ x >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296; }
function growth(bin, s) { let n = 0; for (const c of s) if (!bin.has(c)) n++; return n; }

export function maximalSets(sets) {
  const seen = new Map();
  for (const s of sets) if (s.size) seen.set(key(s), s);
  const all = [...seen.values()].sort((a, b) => b.size - a.size);
  const out = [];
  for (const s of all) if (!out.some(o => subset(s, o))) out.push(s);
  return out;
}

function pack(order, rand) {
  const bins = [];
  for (const s of order) {
    let best = -1, bestGrow = Infinity, ties = 0;
    for (let i = 0; i < bins.length; i++) {
      const g = growth(bins[i], s);
      if (bins[i].size + g > MAX) continue;
      if (g < bestGrow) { best = i; bestGrow = g; ties = 1; }
      else if (g === bestGrow && rand && rand() < 1 / ++ties) best = i;
    }
    if (best >= 0) for (const c of s) bins[best].add(c); else bins.push(new Set(s));
  }
  return bins;
}

function mergePass(bins) {
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < bins.length; i++) for (let j = i + 1; j < bins.length; j++) {
      if (bins[i].size + growth(bins[i], bins[j]) <= MAX) { for (const c of bins[j]) bins[i].add(c); bins.splice(j, 1); merged = true; break outer; }
    }
  }
  return bins;
}

// Returns bins (Sets of colours). Stops early once bins.length <= limit.
export function packColourSets(sets, { limit = Infinity, tries = 400, seed = 7, budgetMs = 1500 } = {}) {
  const maximal = maximalSets(sets);
  if (maximal.some(s => s.size > MAX)) throw Error('A tile needs more than 15 colours.');
  let best = mergePass(pack(maximal));
  if (best.length <= limit) return best;
  // Hopeless inputs (far over budget) and slow ones stop early so the export never freezes.
  if (best.length > limit * 3) return best;
  const rand = rng(seed), t0 = Date.now();
  for (let t = 0; t < tries && best.length > limit && Date.now() - t0 < budgetMs; t++) {
    const order = maximal.map(s => ({ s, k: s.size + rand() * (t < tries / 2 ? 2 : 6) })).sort((a, b) => b.k - a.k).map(o => o.s);
    const cand = mergePass(pack(order, rand));
    if (cand.length < best.length) best = cand;
  }
  return best;
}

export function paletteBudget(sets, limit = 13) {
  const bins = packColourSets(sets, { limit });
  return { palettes: bins.length, limit, fits: bins.length <= limit, headroom: limit - bins.length };
}
