// Move tutor compatibility (pokeemerald sTutorLearnsets): one u32 per species, bit n = tutor move n.
// The 30-entry tutor move list (u16) is immediately followed by the learnset table.
export const TUTOR_COUNT = 30;
const u16 = (r, a) => r[a] | (r[a + 1] << 8);
const u32 = (r, a) => (r[a] | (r[a + 1] << 8) | (r[a + 2] << 16) | (r[a + 3] << 24)) >>> 0;
const pop = v => { let n = 0; while (v) { n += v & 1; v >>>= 1; } return n; };
const SIG = [5, 14, 25, 34, 38, 68, 69, 102];
export function findTutors(rom) {
  for (let a = 0; a + TUTOR_COUNT * 2 + 152 * 4 <= rom.length; a += 2) {
    if (!SIG.every((m, i) => u16(rom, a + i * 2) === m)) continue;
    const moves = [], seen = new Set();
    for (let i = 0; i < TUTOR_COUNT; i++) { const m = u16(rom, a + i * 2); if (!m || m > 1000 || seen.has(m)) { moves.length = 0; break; } seen.add(m); moves.push(m); }
    if (moves.length !== TUTOR_COUNT) continue;
    const t = a + TUTOR_COUNT * 2;
    if (u32(rom, t) !== 0) continue;
    const bulb = pop(u32(rom, t + 4)), mew = pop(u32(rom, t + 151 * 4));
    if (bulb < 6 || bulb > 20 || mew < 15) continue;
    return { moveOffset: a, offset: t, moves };
  }
  return null;
}
export const readTutor = (rom, t, species) => { const v = u32(rom, t.offset + species * 4); return Array.from({ length: TUTOR_COUNT }, (_, i) => !!((v >>> i) & 1)); };
export function encodeTutor(flags) {
  if (!Array.isArray(flags) || flags.length !== TUTOR_COUNT) throw new Error('Tutor compatibility needs ' + TUTOR_COUNT + ' flags.');
  let v = 0; flags.forEach((f, i) => { if (f) v |= 1 << i; });
  return Uint8Array.of(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
}
