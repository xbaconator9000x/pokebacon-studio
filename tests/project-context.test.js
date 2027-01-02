import test from 'node:test';import assert from 'node:assert/strict';
import {projectContext,backupLine} from '../dist/project-context.js';
test('portable, ROM, source and combined states are distinct',()=>{
 const p=projectContext();assert.equal(p.kind,'portable');assert.equal(p.label,'Portable project');assert.match(p.lines.join(' '),/not a playable game/);
 assert.ok(p.needs[0].ready&&!p.needs[1].ready&&!p.needs[2].ready);
 const r=projectContext({romName:'Emerald.gba'});assert.equal(r.kind,'rom');assert.equal(r.label,'ROM loaded');assert.ok(r.needs[1].ready);
 const s=projectContext({source:{name:'My source'}});assert.equal(s.kind,'source');assert.equal(s.label,'Source attached');
 const b=projectContext({romName:'E.gba',source:{name:'S'}});assert.equal(b.kind,'both');assert.equal(b.label,'ROM loaded + Source attached');
});
test('missing source and ROM-bound maps without a ROM give actionable steps',()=>{
 const m=projectContext({source:{name:'S'},sourceStored:false});assert.ok(m.missing);assert.equal(m.label,'Source needs reattaching');assert.match(m.next.join(' '),/Attach the same source/);assert.ok(!m.needs[2].ready);
 const r=projectContext({romMaps:true});assert.equal(r.kind,'portable');assert.match(r.next.join(' '),/same ROM again/);
});
test('backup line is plain',()=>{
 const now=Date.parse('2027-01-02T10:00:00Z');
 assert.match(backupLine(null,now),/No backup/);assert.match(backupLine('2027-01-02T09:59:40Z',now),/just now/);
 assert.match(backupLine('2027-01-02T09:00:00Z',now),/1 hour ago/);assert.match(backupLine('2027-01-02T09:30:00Z',now),/30 minutes ago/);
});
