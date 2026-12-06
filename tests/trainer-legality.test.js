import test from 'node:test';
import assert from 'node:assert/strict';
import { trainerWarnings, legalitySummary } from '../dist/trainer-legality.js';

const species = [
  { id: 1, name: 'Torchic', evolutions: [{ method: 4, param: 16, species: 2 }], learnset: [{ level: 1, move: 10 }, { level: 7, move: 116 }] },
  { id: 2, name: 'Combusken', evolutions: [{ method: 4, param: 36, species: 3 }], learnset: [{ level: 1, move: 10 }, { level: 16, move: 52 }] },
  { id: 3, name: 'Blaziken', evolutions: [], learnset: [{ level: 1, move: 10 }, { level: 36, move: 99 }] },
  { id: 4, name: 'Eevee', evolutions: [{ method: 7, param: 80, species: 5 }], learnset: [{ level: 1, move: 33 }] },
  { id: 5, name: 'Vaporeon', evolutions: [], learnset: [{ level: 1, move: 33 }] },
  { id: 6, name: 'Blank', evolutions: [], learnset: [] },
];
const moveName = (id) => ({ 10: 'Scratch', 52: 'Ember', 99: 'Slash', 116: 'Focus Energy', 33: 'Tackle', 1: 'Pound' }[id] || 'move ' + id);
const run = (party, custom = false) => trainerWarnings(party, { species, moveName, custom });

test('a legal team has no warnings', () => {
  assert.deepEqual(run([{ species: 2, level: 20, moves: [10, 52, 0, 0] }, { species: 1, level: 5, moves: [10, 0, 0, 0] }], true), []);
  assert.equal(legalitySummary([]), 'Team looks legal.');
});
test('levels outside 1 to 100 are errors', () => {
  assert.equal(run([{ species: 1, level: 0 }])[0].severity, 'error');
  assert.equal(run([{ species: 1, level: 101 }])[0].severity, 'error');
});
test('a species below its level evolution gets a warning naming the earlier form', () => {
  const w = run([{ species: 2, level: 10 }]);
  assert.equal(w.length, 1); assert.equal(w[0].severity, 'warning'); assert.match(w[0].text, /Torchic only evolves into it at level 16/);
  assert.equal(run([{ species: 2, level: 16 }]).length, 0);
  assert.equal(run([{ species: 3, level: 30 }]).length, 1);
});
test('stone evolutions and base species do not trigger level warnings', () => {
  assert.equal(run([{ species: 5, level: 3 }]).length, 0);
  assert.equal(run([{ species: 1, level: 1 }]).length, 0);
});
test('moves outside the level-up learnset are notes, earlier forms count', () => {
  const w = run([{ species: 2, level: 20, moves: [116, 99, 0, 0] }], true);
  assert.equal(w.length, 1); assert.equal(w[0].severity, 'note'); assert.match(w[0].text, /Slash/);
});
test('duplicates and empty move sets are flagged only when moves are custom', () => {
  assert.equal(run([{ species: 2, level: 20, moves: [10, 10, 0, 0] }], true).some((x) => /twice/.test(x.text)), true);
  assert.equal(run([{ species: 2, level: 20, moves: [0, 0, 0, 0] }], true).some((x) => /no moves/.test(x.text)), true);
  assert.equal(run([{ species: 2, level: 20, moves: [10, 10, 0, 0] }], false).length, 0);
});
test('unreadable learnsets and unknown species do not cause false alarms', () => {
  assert.equal(run([{ species: 6, level: 20, moves: [10, 0, 0, 0] }], true).length, 0);
  assert.equal(run([{ species: 99, level: 20 }])[0].severity, 'error');
});
test('summary counts each severity', () => {
  assert.equal(legalitySummary([{ severity: 'error' }, { severity: 'note' }, { severity: 'note' }]), '1 error, 2 notes.');
});

test('TM, HM and tutor moves are not flagged when machine data is supplied', () => {
  const species = [{ id: 1, name: 'A', evolutions: [], learnset: [{ level: 1, move: 33 }] }];
  const party = [{ species: 1, level: 20, moves: [33, 14, 99] }];
  const w = trainerWarnings(party, { species, custom: true, machineMoves: () => new Set([14]) });
  assert.equal(w.filter((x) => x.severity === 'note').length, 1);
  assert.match(w[0].text, /move 99/);
  assert.match(w[0].text, /egg move/);
});
test('machine moves of earlier forms count', () => {
  const species = [{ id: 1, name: 'A', evolutions: [{ method: 4, param: 16, species: 2 }], learnset: [{ level: 1, move: 33 }] }, { id: 2, name: 'B', evolutions: [], learnset: [{ level: 1, move: 45 }] }];
  const w = trainerWarnings([{ species: 2, level: 30, moves: [14] }], { species, custom: true, machineMoves: (id) => id === 1 ? [14] : [] });
  assert.equal(w.length, 0);
});
