import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject } from '../dist/model.js';
import { auditProjectLayers, resolveProjectLayers } from '../dist/project-authority.js';

function conflicted() {
  const p = newProject(), m = p.maps[0];
  m.movement = Array(m.width * m.height).fill(null);
  m.movement[0] = { mode: 'behind' };
  m.layers.details[0] = { a: 'x', sx: 0, sy: 0, size: 16, renderRole: 'behind' };
  return p;
}

test('a visual layer decision survives later edits to the same tile', () => {
  const p = conflicted(), [c] = auditProjectLayers(p);
  assert.ok(c);
  const resolved = resolveProjectLayers(p, { [c.id]: 'visual' });
  assert.equal(auditProjectLayers(resolved).length, 0);
  resolved.maps[0].layers.details[0] = { a: 'y', sx: 16, sy: 0, size: 16, renderRole: 'behind' };
  assert.equal(auditProjectLayers(resolved).length, 0, 'editing the tile must not re-ask');
});

test('undecided conflicts are still reported', () => {
  assert.equal(auditProjectLayers(conflicted()).length, 1);
});
