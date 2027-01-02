import {sha256Small} from '../dist/sha256.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {npcBattleImage,suggestNpcBattleTarget,npcBattleArtStatus} from '../dist/npc-battle-art.js';
import {trainerArtworkPNG,validateTrainerArtwork} from '../dist/source-trainer-artwork.js';
import {makeSpriteGroup} from '../dist/sprite-workbench.js';

const blank=()=>Array(4096).fill(0);
function group(){
 const g=makeSpriteGroup('Rival',{human:true});
 g.views.portrait.frames[0][65]=6;g.views.portrait.frames[0][66]=9;
 return g;
}
test('NPC front art becomes a native trainer image with its colours and pixel positions',()=>{
 const g=group(),before=structuredClone(g),image=npcBattleImage(g,'front');
 assert.equal(image.frames,1);assert.equal(image.indices.length,4096);assert.equal(image.indices[0],0);
 const hex=i=>'#'+image.rgb[image.indices[i]].map(n=>n.toString(16).padStart(2,'0')).join('');
 assert.equal(hex(65),g.normal[6]);assert.equal(hex(66),g.normal[9]);
 assert.ok(trainerArtworkPNG(image).length);
 validateTrainerArtwork({sourceTrainerArtwork:{version:1,before:'none',rows:[{role:'front',target:'TRAINER_PB_CUSTOM_855',slot:0,image}]}});
 assert.deepEqual(g,before);
});
test('a view with its own palette wins over the shared palette',()=>{
 const g=group();g.views.portrait.normal=[...g.normal];g.views.portrait.normal[6]='#ff0000';
 const image=npcBattleImage(g,'front');assert.deepEqual(image.rgb[image.indices[65]],[255,0,0]);
});
test('missing, empty, and wrong frame counts fail closed',()=>{
 const g=group();
 assert.throws(()=>npcBattleImage(g,'back'),/backsprite first/);
 assert.throws(()=>npcBattleImage(undefined,'front'),/trainer front first/);
 g.views.back={width:64,height:64,frames:[blank()]};assert.throws(()=>npcBattleImage(g,'back'),/backsprite first/);
 g.views.back.frames[0][5]=2;assert.throws(()=>npcBattleImage(g,'back'),/exactly 4/);
 g.views.back.frames=[0,1,2,3].map(i=>{const f=blank();f[i]=2;return f;});
 const image=npcBattleImage(g,'back');assert.equal(image.frames,4);
 assert.deepEqual([0,1,2,3].map(i=>image.indices[i*4096+i]),[1,1,1,1]);
});
test('a trainer is preselected only when the match is unambiguous',()=>{
 const rows=[{role:'front',target:'TRAINER_PB_CUSTOM_855',name:'Rival'},{role:'front',target:'TRAINER_PB_CUSTOM_856',name:'Gym'},{role:'back',target:'PARTNER_STEVEN',name:'Steven'}];
 const npc={kind:'npc',fallback:0};
 assert.equal(suggestNpcBattleTarget(rows,'front',{name:'rival'},npc),'TRAINER_PB_CUSTOM_855');
 assert.equal(suggestNpcBattleTarget(rows,'front',{name:'Rival'},{kind:'trainer',fallback:856}),'TRAINER_PB_CUSTOM_856');
 assert.equal(suggestNpcBattleTarget([...rows,{role:'front',target:'TRAINER_PB_CUSTOM_857',name:'Rival'}],'front',{name:'Rival'},npc),'');
 assert.equal(suggestNpcBattleTarget(rows,'back',{name:'Rival'},npc),'');
 assert.equal(suggestNpcBattleTarget(rows,'front',{name:'Rival'},{...npc,battle:{front:'TRAINER_PB_CUSTOM_860'}}),'');
});

test('deliberately cleared trainer target stays clear, and reimported artwork status is accurate',()=>{
 const rows=[{role:'front',target:'TRAINER_PB_CUSTOM_855',name:'Rival'}];
 assert.equal(suggestNpcBattleTarget(rows,'front',{name:'Rival'},{kind:'trainer',fallback:855,battle:{front:''}}),'');
 const g=group(),art=npcBattleImage(g,'front'),installed={pngHash:sha256Small(trainerArtworkPNG(art))};
 assert.equal(npcBattleArtStatus(art,undefined,installed),'Installed in attached source');
 assert.equal(npcBattleArtStatus(art,{image:art},installed),'Queued');
 g.views.portrait.frames[0][67]=6;const changed=npcBattleImage(g,'front');
 assert.equal(npcBattleArtStatus(changed,undefined,installed),'Art differs from installed picture');
 assert.equal(npcBattleArtStatus(changed,{image:art},installed),'Art changed since it was queued');
});
