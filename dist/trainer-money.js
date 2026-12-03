// Trainer payout table (pret gTrainerMoneyTable): 4-byte entries {classId, value, 0, 0}, ends {0xFF, default, 0, 0}.
// Payout = value * 4 * last party level (vanilla rule).
export function findTrainerMoneyTable(rom, { classCount = 66 } = {}) {
  let best = null;
  for (let a = 0; a + 16 <= rom.length; a += 4) {
    if (rom[a] === 0xff || rom[a + 1] === 0 || rom[a + 2] || rom[a + 3]) continue;
    const seen = new Set();
    let n = 0, p = a;
    while (p + 4 <= rom.length && rom[p] !== 0xff && rom[p] < classCount && rom[p + 1] > 0 && !rom[p + 2] && !rom[p + 3] && !seen.has(rom[p])) {
      seen.add(rom[p]); n++; p += 4;
    }
    if (n >= 8 && rom[p] === 0xff && !rom[p + 2] && !rom[p + 3] && (!best || n > best.count)) best = { offset: a, count: n, terminator: p };
    if (best && a > best.offset + best.count * 4) break;
  }
  return best;
}
export function readTrainerMoney(rom, table) {
  const out = [];
  for (let i = 0; i < table.count; i++) out.push({ classId: rom[table.offset + i * 4], value: rom[table.offset + i * 4 + 1] });
  return { entries: out, defaultValue: rom[table.terminator + 1] };
}
export function writeTrainerMoney(rom, table, edits) {
  const out = rom.slice();
  for (const [classId, value] of Object.entries(edits)) {
    if (!Number.isInteger(value) || value < 1 || value > 255) throw new Error(`Payout multiplier for class ${classId} must be 1-255`);
    let hit = false;
    for (let i = 0; i < table.count; i++) if (out[table.offset + i * 4] === Number(classId)) { out[table.offset + i * 4 + 1] = value; hit = true; }
    if (!hit) throw new Error(`Trainer class ${classId} is not in the payout table`);
  }
  return out;
}
export const payoutFor = (value, lastLevel) => value * 4 * lastLevel;
