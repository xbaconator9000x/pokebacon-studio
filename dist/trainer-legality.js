// Warns when a trainer's team could not occur in a normal playthrough.
// Pure functions: nothing here reads or writes a ROM.
export const LEVEL_EVOLUTION_METHODS = [4];

function indexSpecies(list) {
  const byId = new Map(), from = new Map();
  for (const s of list || []) {
    if (!s) continue;
    byId.set(s.id, s);
    for (const e of s.evolutions || []) {
      if (!from.has(e.species)) from.set(e.species, []);
      from.get(e.species).push({ id: s.id, evo: e });
    }
  }
  return { byId, from };
}

// The species a given species descends from, nearest first. Cycle safe.
function ancestors(id, ix) {
  const out = [], seen = new Set([id]);
  let layer = [id];
  while (layer.length && out.length < 8) {
    const next = [];
    for (const cur of layer) for (const p of ix.from.get(cur) || []) {
      if (seen.has(p.id)) continue;
      seen.add(p.id); out.push(p); next.push(p.id);
    }
    layer = next;
  }
  return out;
}

export function trainerWarnings(party, { species, moveName = (id) => 'move ' + id, custom = false, levelMethods = LEVEL_EVOLUTION_METHODS, machineMoves = null } = {}) {
  const ix = indexSpecies(species), warnings = [];
  const name = (id) => ix.byId.get(id)?.name || 'Pokémon ' + id;
  (party || []).forEach((m, i) => {
    const who = `#${i + 1} ${name(m.species)}`, add = (severity, text) => warnings.push({ index: i, severity, text: `${who}: ${text}` });
    const level = Number(m.level);
    if (!Number.isInteger(level) || level < 1 || level > 100) { add('error', `level ${m.level} is outside 1 to 100.`); return; }
    const rec = ix.byId.get(m.species);
    if (!rec) { add('error', 'this species is not in the ROM’s Pokémon table.'); return; }
    // Level evolutions: below the evolve level the player could only meet the earlier form.
    const direct = (ix.from.get(m.species) || []).filter((p) => levelMethods.includes(p.evo.method) && Number(p.evo.param) > level);
    if (direct.length && !(ix.from.get(m.species) || []).some((p) => !levelMethods.includes(p.evo.method) || Number(p.evo.param) <= level)) {
      const p = direct[0];
      add('warning', `${name(p.id)} only evolves into it at level ${p.evo.param}, so level ${level} is too low.`);
    }
    if (!custom || !Array.isArray(m.moves)) return;
    const moves = m.moves.filter((x) => x > 0);
    if (!moves.length) add('warning', 'no moves set.');
    if (new Set(moves).size !== moves.length) add('warning', 'the same move is set twice.');
    // Moves reachable by level-up for this species and everything it evolved from.
    const learnable = new Set();
    for (const s of [rec, ...ancestors(m.species, ix).map((p) => ix.byId.get(p.id))]) {
      for (const l of s?.learnset || []) if (l.level <= level) learnable.add(l.move);
    }
    if (!(rec.learnset || []).length) return; // learnset not readable on this ROM; avoid false alarms
    // TM, HM and tutor moves this species can be taught (and, if it evolved, its earlier forms).
    const taught = new Set();
    if (machineMoves) for (const id of [m.species, ...ancestors(m.species, ix).map((p) => p.id)]) for (const mv of machineMoves(id) || []) taught.add(mv);
    for (const mv of moves) {
      if (learnable.has(mv) || taught.has(mv)) continue;
      add('note', machineMoves
        ? `${moveName(mv)} is not learned by level-up by level ${level} and is not a TM, HM or tutor move for it. Fine if it is an egg move.`
        : `${moveName(mv)} is not learned by level-up by level ${level}. Fine if it comes from a TM, tutor or egg move.`);
    }
  });
  return warnings;
}

export function legalitySummary(warnings) {
  const n = (s) => warnings.filter((w) => w.severity === s).length;
  const e = n('error'), w = n('warning'), t = n('note');
  if (!e && !w && !t) return 'Team looks legal.';
  return [e && `${e} error${e > 1 ? 's' : ''}`, w && `${w} warning${w > 1 ? 's' : ''}`, t && `${t} note${t > 1 ? 's' : ''}`].filter(Boolean).join(', ') + '.';
}
