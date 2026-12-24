import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studioStarterPeople} from '../dist/starter-npc-art.js';
import {mixer,workshopBank,indexedNPC,commitNPC} from '../dist/npc-mixer.js';
import {validateSpriteStudio} from '../dist/sprite-workbench.js';
const rows=studioStarterPeople.map(r=>[r,'Studio']);
test('Starter idle, up, left and steps follow the native nine-frame order',()=>{
 const m=mixer(workshopBank(rows)),r=indexedNPC(m.render(m.state),'NPC');
 const v=r.group.views.overworld;
 assert.equal(v.width,16);
 for(const [i,j] of [0,3,6,1,2,4,5,7,8].entries()){
  const raw=Array.from(atob(studioStarterPeople[0].frames[j]),c=>c.charCodeAt(0));
  assert.deepEqual(v.frames[i].map(Boolean),raw.map(Boolean));
 }
});
test('mixed head and outfit stay editable through a project reload',()=>{
 const m=mixer(workshopBank(rows)),p={};let pick;
 const s={...m.state,body:'local3',dye:{'head:3':'#00ff00'}};
 const g=indexedNPC(m.render(s),'Ranger').group;
 assert.ok(g.normal.includes('#00ff00'));
 commitNPC({change:f=>f(),project:()=>p},g,r=>pick=r);
 const saved=JSON.parse(JSON.stringify(p));validateSpriteStudio(saved);
 assert.equal(pick.spriteGroupId,saved.spriteStudio.groups[0].id);
 assert.equal(saved.spriteStudio.groups[0].views.overworld.frames.length,9);
 assert.equal(g.normal.length,16);
});
test('wide art is retained, invalid packs rejected, full projects unchanged',()=>{
 const m=mixer(workshopBank(rows));const s={...m.state,x:4};
 const g=indexedNPC(m.render(s),'Wide').group;
 assert.equal(g.views.overworld.width,32);
 assert.throws(()=>workshopBank(rows,{out:{bad:{}},layers:{}}));
 assert.throws(()=>commitNPC({project:()=>({spriteStudio:{groups:Array(128)}})},g),/limit/);
});
