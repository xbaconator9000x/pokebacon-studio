import assert from 'node:assert/strict';
import test from 'node:test';
import {studioStarterPeople} from '../dist/starter-npc-art.js';
import {bundledSpriteLibrary,bundledFrames} from '../dist/sprite-library.js';
import {copyBundledSpriteGroup} from '../dist/npc-picker.js';

test('public offline library remains available without any private file',async()=>{
 const lib=await bundledSpriteLibrary(async()=>{throw Error('No connection');});
 assert.equal(lib.people.length,8);
 assert.equal(lib.people.filter(row=>row.player).length,2);
 assert.deepEqual(lib.pokemon,[]);
});

test('original NPC templates have unique entries and nine editable 4bpp frames',()=>{
 assert.equal(new Set(studioStarterPeople.map(row=>row.id)).size,8);
 for(const row of studioStarterPeople){
  assert.deepEqual([row.width,row.height,row.palette.length],[16,32,16]);
  const frames=bundledFrames(row);
  assert.equal(new Set(row.frames).size,9,row.name);
  for(const f of frames){
   assert.equal(f.length,512);
   assert.ok(f.every(i=>i>=0&&i<16)&&f.some(Boolean)&&f.some(i=>i===0));
  }
 }
 const project={};
 const api={project:()=>project,change:fn=>fn()};
 const source=studioStarterPeople[0];
 const first=copyBundledSpriteGroup(api,source);
 const second=copyBundledSpriteGroup(api,source);
 first.views.overworld.frames[0].fill(0);
 assert.notEqual(first.id,second.id);
 assert.deepEqual(second.views.overworld.frames,bundledFrames(source));
 assert.deepEqual(first.normal,second.normal);
});
