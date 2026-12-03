// TM/HM compatibility (pret gTMHMLearnsets): one 8-byte bitmask per species, bit n = TM/HM n in the 58-entry move list.
export const TMHM_COUNT = 58;
const u16 = (r, a) => r[a] | (r[a + 1] << 8);
const pop = (r, a) => { let n = 0; for (let i = 0; i < 8; i++) { let b = r[a + i]; while (b) { n += b & 1; b >>= 1; } } return n; };
// Move list: 58 distinct move ids beginning with the shared RSE/FRLG-era TM01-04 (Focus Punch, Dragon Claw, Water Pulse, Calm Mind).
export function findTmhmMoves(rom) {
  for (let a = 0; a + TMHM_COUNT * 2 <= rom.length; a += 2) {
    if (u16(rom, a) !== 264 || u16(rom, a + 2) !== 337 || u16(rom, a + 4) !== 352 || u16(rom, a + 6) !== 347) continue;
    const moves = [], seen = new Set();
    for (let i = 0; i < TMHM_COUNT; i++) { const m = u16(rom, a + i * 2); if (!m || m > 1000 || seen.has(m)) { moves.length = 0; break; } seen.add(m); moves.push(m); }
    if (moves.length === TMHM_COUNT) return { offset: a, moves };
  }
  return null;
}
// Learnset table: species 0 row is empty; Bulbasaur has a handful of bits; Mew (151) has nearly all.
export function findTmhmLearnsets(rom, { mew = 151 } = {}) {
  const hits = [];
  for (let a = 0; a + (mew + 1) * 8 <= rom.length; a += 4) {
    if (rom[a] | rom[a + 1] | rom[a + 2] | rom[a + 3] | rom[a + 4] | rom[a + 5] | rom[a + 6] | rom[a + 7]) continue;
    const bulb = pop(rom, a + 8), m = pop(rom, a + mew * 8);
    let nz = 0; for (let i = 0; i < 8; i++) if (rom[a + 8 + i]) nz++;
    if (bulb >= 12 && bulb <= 24 && nz >= 4 && m >= 50 && m <= 58 && rom[a + mew * 8 + 7] <= 0x03) hits.push(a);
  }
  return hits.length === 1 ? { offset: hits[0] } : null;
}
export function readTmhm(rom, table, species) {
  const a = table.offset + species * 8, out = [];
  for (let i = 0; i < TMHM_COUNT; i++) out.push(!!(rom[a + (i >> 3)] & (1 << (i & 7))));
  return out;
}
export function encodeTmhm(flags) {
  if (!Array.isArray(flags) || flags.length !== TMHM_COUNT) throw new Error('TM/HM compatibility needs ' + TMHM_COUNT + ' flags.');
  const b = new Uint8Array(8);
  flags.forEach((f, i) => { if (f) b[i >> 3] |= 1 << (i & 7); });
  return b;
}
export const tmhmLabel = i => (i < 50 ? 'TM' + String(i + 1).padStart(2, '0') : 'HM' + String(i - 49).padStart(2, '0'));
