import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const c=JSON.parse(readFileSync(new URL('../dist/assets/smart-catalog.json',import.meta.url)));
test('grey and blue cave entrances exist for all four walls with matching masks',()=>{
 const caves=c.prefabs.filter(p=>p.portalKind==='cave');assert.equal(caves.length,8);
 for(const p of caves){const t=p.portalTemplate,a=t.anchor;assert.equal(t.movementMask.length,p.h);assert.ok(t.movementMask.every(r=>r.length===p.w));assert.equal(t.movementMask[a.y][a.x],0,p.id+' anchor must be walkable');
  const o=t.arrivalOffset,ax=a.x+o.x,ay=a.y+o.y;assert.ok(ax<0||ay<0||ax>=p.w||ay>=p.h,p.id+' arrival is outside the art');
  assert.ok(c.assets.some(x=>x.id===p.assetId));assert.ok(c.portalTemplates.some(x=>x.id===p.id));}
 assert.deepEqual(new Set(caves.map(p=>p.portalTemplate.facing)),new Set(['north','south','east','west']));
});
