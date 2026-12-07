// Trainer payout table (pret gTrainerMoneyTable): 4-byte entries {classId, value, 0, 0}, ends {0xFF, default, 0, 0}.
// Payout = value * 4 * last party level (vanilla rule).
export function findTrainerMoneyTable(rom, { classCount = 66 } = {}) { return findEmeraldMoney(rom, classCount) || findEmeraldMoney(rom, 107) || findFrlgMoney(rom); }
// FireRed/LeafGreen (pret pokefirered gTrainerMoneyTable): 2-byte entries {classId, value}, ends {0xFF, default}.
function findFrlgMoney(rom) {
  let best = null;
  for (let a = 0; a + 4 <= rom.length; a += 2) {
    if (rom[a] === 0xff || rom[a + 1] === 0) continue;
    const seen = new Set();
    let n = 0, p = a;
    while (p + 2 <= rom.length && rom[p] !== 0xff && rom[p] < 107 && rom[p + 1] > 0 && !seen.has(rom[p])) { seen.add(rom[p]); n++; p += 2; }
    if (n >= 40 && rom[p] === 0xff && rom[p + 1] > 0 && (!best || n > best.count)) best = { offset: a, count: n, terminator: p, stride: 2 };
    if (best && a > best.offset + best.count * 2) break;
  }
  return best;
}
function findEmeraldMoney(rom, classCount) {
  let best = null;
  for (let a = 0; a + 16 <= rom.length; a += 4) {
    if (rom[a] === 0xff || rom[a + 1] === 0 || rom[a + 2] || rom[a + 3]) continue;
    const seen = new Set();
    let n = 0, p = a;
    while (p + 4 <= rom.length && rom[p] !== 0xff && rom[p] < classCount && rom[p + 1] > 0 && !rom[p + 2] && !rom[p + 3] && !seen.has(rom[p])) {
      seen.add(rom[p]); n++; p += 4;
    }
    if (n >= 8 && rom[p] === 0xff && !rom[p + 2] && !rom[p + 3] && (!best || n > best.count)) best = { offset: a, count: n, terminator: p, stride: 4 };
    if (best && a > best.offset + best.count * 4) break;
  }
  return best;
}
export function readTrainerMoney(rom, table) {
  const out = [], st = table.stride || 4;
  for (let i = 0; i < table.count; i++) out.push({ classId: rom[table.offset + i * st], value: rom[table.offset + i * st + 1] });
  return { entries: out, defaultValue: rom[table.terminator + 1] };
}
export function writeTrainerMoney(rom, table, edits) {
  const out = rom.slice(), st = table.stride || 4;
  for (const [classId, value] of Object.entries(edits)) {
    if (!Number.isInteger(value) || value < 1 || value > 255) throw new Error(`Payout multiplier for class ${classId} must be 1-255`);
    let hit = false;
    for (let i = 0; i < table.count; i++) if (out[table.offset + i * st] === Number(classId)) { out[table.offset + i * st + 1] = value; hit = true; }
    if (!hit) throw new Error(`Trainer class ${classId} is not in the payout table`);
  }
  return out;
}
export const payoutFor = (value, lastLevel) => value * 4 * lastLevel;
