import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {newProject} from '../dist/model.js';
import {newEvent} from '../dist/event-model.js';
import {makeSpriteGroup,studioData,ensureOptionalCharacterMugshot} from '../dist/sprite-workbench.js';
import {authoredNpcEvents,authoredNpcCapability,validateAuthoredNpcBindings,AUTHORED_NPC_REVIEW_PATHS} from '../dist/source-authored-dialogue-npc.js';
import {prepareNativeMugshotCandidate,NATIVE_MUGSHOT_REVIEW_PATHS} from '../dist/source-dialogue-mugshot-native.js';
import {readSourceZip,sourceText} from '../dist/source-archive.js';
import {makeZip} from '../dist/zip.js';
const nativeMap='PalletTown_Frlg',mapPath='data/maps/'+nativeMap+'/map.json',script='data/pikayellow/maps/'+nativeMap+'/scripts.inc',lab='PalletTown_ProfessorOaksLab_Frlg';
function projectFixture(){
 const project=newProject('Practice'),group=makeSpriteGroup('Practice',{human:true});studioData(project).groups.push(group);const v=ensureOptionalCharacterMugshot(project,group.id);v.frames[0][0]=2;v.frames[1][4095]=3;
 const evt=newEvent(2,2);evt.runtime.steps=[{type:'say',text:'A practice message.',mugshot:{groupId:group.id,frame:0,side:'left'}},{type:'say',text:'Another practice message.',mugshot:{groupId:group.id,frame:1,side:'right'}},{type:'say',text:'Now no portrait.'}];project.maps[0].markers.push(evt);
 const binding={map:nativeMap,x:8,y:10,graphics:'OBJ_EVENT_GFX_SCIENTIST',mapId:project.maps[0].id,eventId:evt.id};return{project,group,evt,binding};
}
test('authored native dialogue NPC only accepts repeatable enabled interact dialogue actions with painted art',()=>{
 const {project,evt,binding}=projectFixture();assert.equal(authoredNpcEvents(project).length,1);
 evt.runtime.once=true;assert.equal(authoredNpcEvents(project).length,0);evt.runtime.once=false;
 evt.runtime.enabled=false;assert.equal(authoredNpcEvents(project).length,0);evt.runtime.enabled=true;
 evt.runtime.trigger='step';assert.equal(authoredNpcEvents(project).length,0);evt.runtime.trigger='interact';
 evt.runtime.steps.push({type:'wait',frames:1});assert.equal(authoredNpcEvents(project).length,0);evt.runtime.steps.pop();
 evt.runtime.steps[0].mugshot.frame=4;assert.equal(authoredNpcEvents(project).length,0);evt.runtime.steps[0].mugshot.frame=0;assert.equal(authoredNpcEvents(project).length,1);
 assert.doesNotThrow(()=>validateAuthoredNpcBindings({sourceNativeDialogueNpcs:[binding]}));
 assert.throws(()=>validateAuthoredNpcBindings({sourceNativeDialogueNpcs:[binding,binding]}),/separate NPC cells/);
 for(const bad of [{...binding,x:-1},{...binding,graphics:'BOGUS'},{...binding,map:'Unknown'},{...binding,script:'malicious'}])assert.throws(()=>validateAuthoredNpcBindings({sourceNativeDialogueNpcs:[bad]}));
 assert(!authoredNpcCapability(new Map(),'pokeemerald'));assert(!authoredNpcCapability(new Map(),'pokefirered'));
});
const root=process.env.PB_DIALOGUE_REVIEW_SOURCE,fixture=process.env.PB_AUTHORED_NPC_SOURCE_FIXTURE;
test('optional exact H&S authored NPC: validated placement, one object, three boxes, no old event changes, direct mugshot coexistence and exact ZIP', {skip:!root||!fixture},async()=>{
 const f=await readSourceZip(fs.readFileSync(fixture));
 for(const k of [...NATIVE_MUGSHOT_REVIEW_PATHS,...AUTHORED_NPC_REVIEW_PATHS,'charmap.txt','asm/macros/movement.inc','src/fonts.c','src/menu.c','src/text.c',mapPath,script,'data/layouts/'+nativeMap+'/map.bin','data/maps/'+lab+'/map.json','data/pikayellow/maps/'+lab+'/scripts.inc','data/layouts/'+lab+'/map.bin'])f.set(k,fs.readFileSync(path.join(root,k)));
 const {project,evt,binding,group}=projectFixture();assert(authoredNpcCapability(f,'pokeemerald'));
 const r=prepareNativeMugshotCandidate(f,'pokeemerald',project,[],f,[binding]);
 const old=JSON.parse(sourceText(f.get(mapPath))),next=JSON.parse(sourceText(r.files.get(mapPath))),added=next.object_events.pop();assert.deepEqual(next,old);
 assert.deepEqual([added.x,added.y,added.elevation,added.flag,added.script],[8,10,3,'0','PBDialogueNPC_PalletTown_Frlg_8']);
 const oldText=sourceText(f.get(script)),newText=sourceText(r.files.get(script));assert(newText.startsWith(oldText));
 assert.match(newText,/special PBShowDialogueMugshot0\n\tmsgbox PBDialogueNPC_PalletTown_Frlg_8_Text_0, MSGBOX_DEFAULT\n\tspecial PBHideDialogueMugshot/);
 assert.match(newText,/special PBShowDialogueMugshot1\n\tmsgbox PBDialogueNPC_PalletTown_Frlg_8_Text_1, MSGBOX_DEFAULT/);
 assert.match(newText,/special PBHideDialogueMugshot\n\tmsgbox PBDialogueNPC_PalletTown_Frlg_8_Text_2, MSGBOX_DEFAULT/);
 assert.throws(()=>prepareNativeMugshotCandidate(f,'pokeemerald',project,[],f,[{...binding,x:6,y:7}]),/free ordinary/);
 evt.runtime.once=true;assert.throws(()=>prepareNativeMugshotCandidate(f,'pokeemerald',project,[],f,[binding]),/repeatable/);evt.runtime.once=false;
 const both=prepareNativeMugshotCandidate(f,'pokeemerald',project,[{path:script,label:'PalletTown_Text_StudioStandBack',groupId:group.id,frame:0,side:'left'}],f,[binding]);assert.equal(both.report.bindings.length,3);
 const changed=r.report.changes,zip=makeZip(changed.map(k=>[k,r.files.get(k)])),reopened=await readSourceZip(new Uint8Array(await zip.arrayBuffer()));for(const k of changed)assert.deepEqual(Buffer.from(reopened.get(k)),Buffer.from(r.files.get(k)));
});
