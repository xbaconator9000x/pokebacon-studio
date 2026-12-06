// Pokédex order for pokeemerald-style builds: three consecutive tables of 411 u16 values (4-byte aligned):
//   speciesToHoenn[species - 1]  -> Hoenn dex number
//   speciesToNational[species - 1] -> National dex number
//   hoennToNational[hoennNumber - 1] -> National dex number
// Changing the regional order means rewriting speciesToHoenn and hoennToNational together.
export const DEX_SPECIES = 411;
const u16 = (r, a) => r[a] | (r[a + 1] << 8);
const SIZE = DEX_SPECIES * 2, STEP = (SIZE + 3) & ~3;

export function findDexTables(rom) {
  for (let a = STEP; a + STEP + SIZE <= rom.length; a += 2) {
    if (u16(rom, a) !== 1 || u16(rom, a + 2) !== 2 || u16(rom, a + 4) !== 3 || u16(rom, a + 6) !== 4 || u16(rom, a + 8) !== 5 || u16(rom, a + 276 * 2) !== 252) continue;
    const t = { speciesToNational: a, speciesToHoenn: a - STEP, hoennToNational: a + STEP };
    // The National table is never edited, so it anchors the search. The other two must still be a permutation
    // that agrees with it, which also lets an already reordered ROM be found again.
    const seen = new Set(), nat = new Set();
    let bad = false;
    for (let i = 0; i < DEX_SPECIES && !bad; i++) {
      const h = u16(rom, t.speciesToHoenn + i * 2);
      if (h < 1 || h > DEX_SPECIES || seen.has(h)) bad = true;
      seen.add(h); nat.add(u16(rom, t.speciesToNational + i * 2));
    }
    if (bad) continue;
    for (let i = 0; i < DEX_SPECIES && !bad; i++) if (!nat.has(u16(rom, t.hoennToNational + i * 2))) bad = true;
    if (bad) continue;
    return t;
  }
  return null;
}

export function readDexOrder(rom, t) {
  const national = (s) => u16(rom, t.speciesToNational + (s - 1) * 2);
  const hoenn = Array.from({ length: DEX_SPECIES }, (_, i) => u16(rom, t.speciesToHoenn + i * 2));
  const bySpecies = new Map();
  for (let s = 1; s <= DEX_SPECIES; s++) bySpecies.set(national(s), s);
  const order = [];
  for (let n = 1; n <= DEX_SPECIES; n++) { const nat = u16(rom, t.hoennToNational + (n - 1) * 2); order.push(bySpecies.get(nat) || 0); }
  return { national: Array.from({ length: DEX_SPECIES }, (_, i) => national(i + 1)), hoenn, order };
}

// `first` is the species ids that should open the regional dex, in order. Every other species keeps its
// existing relative order after them, so the three tables stay a consistent permutation.
export function dexOrderWrites(rom, t, first) {
  if (!Array.isArray(first) || first.length > DEX_SPECIES || new Set(first).size !== first.length || first.some((s) => !Number.isInteger(s) || s < 1 || s > DEX_SPECIES))
    throw new Error('The regional dex order must list distinct species numbers from 1 to ' + DEX_SPECIES + '.');
  const cur = readDexOrder(rom, t), rest = cur.order.filter((s) => s && !first.includes(s));
  const order = [...first, ...rest];
  if (order.length !== DEX_SPECIES || new Set(order).size !== DEX_SPECIES) throw new Error('This ROM\'s dex tables are not a complete order, so it cannot be reordered safely.');
  const toHoenn = new Uint8Array(SIZE), toNational = new Uint8Array(SIZE);
  order.forEach((s, i) => { toHoenn[(s - 1) * 2] = (i + 1) & 255; toHoenn[(s - 1) * 2 + 1] = (i + 1) >> 8; const nat = cur.national[s - 1]; toNational[i * 2] = nat & 255; toNational[i * 2 + 1] = nat >> 8; });
  return [{ address: t.speciesToHoenn, bytes: toHoenn }, { address: t.hoennToNational, bytes: toNational }];
}
