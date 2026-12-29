import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';
import {makeSpriteGroup,studioData,ensureOptionalCharacterMugshot,validateSpriteStudio,MUGSHOT_EXPRESSIONS} from '../dist/sprite-workbench.js';
import {ensureNpcArtRole} from '../dist/npc-workshop.js';
import {validateMugshot,rejectNativeMugshot,mugshotGroups} from '../dist/dialogue-mugshot.js';
import {newEvent,validateEvent,eventSource} from '../dist/event-model.js';
import {exportEventJSON,importEventJSON} from '../dist/event-json.js';
test('NPC expression page has its own indexed pixels and palette; existing trainer/overworld artwork unchanged',()=>{
 const project=newProject('Mugshot'),actor={name:'Guide'},g=ensureNpcArtRole(project,actor,'mugshot');
 assert.deepEqual(MUGSHOT_EXPRESSIONS,['Neutral','Happy','Angry','Sad','Surprised']);const v=g.views.mugshot;assert.deepEqual([v.width,v.height,v.frames.length],[64,64,5]);
 const old=g.normal.slice();v.normal[2]='#ffffff';v.frames[1][100]=2;assert.deepEqual(g.normal,old);assert.equal(v.frames[0][100],0);
 assert.equal(mugshotGroups(project)[0].id,g.id);
 assert.throws(()=>validateMugshot(project,{groupId:g.id,frame:0,side:'left'}),/Draw or import/);
 assert.equal(validateMugshot(project,{groupId:g.id,frame:1,side:'right'}),g);
 assert.throws(()=>validateMugshot(project,{groupId:g.id,frame:1,side:'evil'}),/valid dialogue mugshot/);
 const copy=structuredClone(project);copy.spriteStudio.groups[0].views.mugshot.width=32;assert.throws(()=>validateSpriteStudio(copy),/64 × 64/);
 const p=makeSpriteGroup('Mon');studioData(project).groups.push(p);assert.throws(()=>ensureOptionalCharacterMugshot(project,p.id),/custom character/);
});
test('editable events and portable event JSON retain mugshot reference, native compile rejects instead of omitting it',()=>{
 const project=newProject('Portrait event'),map=project.maps[0],g=makeSpriteGroup('Speaker',{human:true});studioData(project).groups.push(g);const v=ensureOptionalCharacterMugshot(project,g.id);v.frames[0][0]=3;
 const n=newEvent(2,2),mugshot={groupId:g.id,frame:0,side:'left'};n.runtime.steps[0].mugshot=mugshot;map.markers.push(n);validateEvent(n,project,map);
 assert.throws(()=>eventSource(n),/no reviewed native mugshot adapter/);
 const json=exportEventJSON(project,map,n);const imported=importEventJSON(project,json,{mapId:map.id,x:3,y:3});assert.deepEqual(imported.runtime.steps[0].mugshot,mugshot);
 const cold=JSON.parse(JSON.stringify(project));assert.deepEqual(cold.maps[0].markers[0].runtime.steps[0].mugshot,mugshot);assert.equal(cold.spriteStudio.groups[0].views.mugshot.frames[0][0],3);
 const other=newProject('No speaker');assert.throws(()=>importEventJSON(other,json,{mapId:other.maps[0].id,x:3,y:3}),/Draw or import/);
 delete n.runtime.steps[0].mugshot;assert.doesNotThrow(()=>eventSource(n));
});

import {newScene,sceneIssues} from '../dist/authoring-model.js';
test('visual scene speaker expressions persist in nested authored data but native validation refuses them',()=>{
 const project=newProject('Scene portraits'),map=project.maps[0],g=makeSpriteGroup('Guide',{human:true});studioData(project).groups.push(g);ensureOptionalCharacterMugshot(project,g.id).frames[2][0]=2;
 const scene=newScene(project,2,2),mugshot={groupId:g.id,frame:2,side:'right'};scene.runtime.steps[0].mugshot=mugshot;map.markers.push(scene);
 assert.deepEqual(sceneIssues(scene,project,map),[]);
 assert(sceneIssues(scene,project,map,{native:true}).some(x=>x.message.includes('no reviewed native mugshot adapter')));
 const json=exportEventJSON(project,map,scene),roundtrip=importEventJSON(project,json,{mapId:map.id,x:3,y:3});assert.deepEqual(roundtrip.runtime.steps[0].mugshot,mugshot);
});
