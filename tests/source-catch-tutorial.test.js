import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {sourceCatchTutorialProfile,validateSourceCatchTutorial,tutorialSpriteGroups,tutorialSpriteSheet,applySourceCatchTutorial,validateStudioCatchChoreography,studioCatchCutscene,sourceCatchSceneScript,reviewedGrassTransition} from '../dist/source-catch-tutorial.js';
const palette=Array.from({length:16},(_,i)=>'#'+(i*0x111111).toString(16).padStart(6,'0'));
const frames=Array.from({length:4},(_,i)=>Array(4096).fill(i+1));
const group={id:'test',name:'Test trainer',normal:palette,shiny:palette,views:{back:{width:64,height:64,frames}}};
const project={spriteStudio:{groups:[group],drafts:{}}};
const selection={version:1,groupId:'test',frameOrder:[1,2,3,0]},settings={sourceCatchTutorial:selection};
test('native capture recipe permits one selected completed sprite group and unique explicit frame mapping',()=>{
 assert.doesNotThrow(()=>validateSourceCatchTutorial(settings));
 for(const frameOrder of [[0,0,1,2],[0,1,2,4],[0,1,2],[0,1,2,'3']])assert.throws(()=>validateSourceCatchTutorial({sourceCatchTutorial:{...selection,frameOrder}}),/Invalid/);
 assert.throws(()=>validateSourceCatchTutorial({sourceCatchTutorial:{...selection,source:'arbitrary C'}}),/Invalid/);
 assert.equal(tutorialSpriteGroups(project).length,1);
 assert.equal(tutorialSpriteGroups({spriteStudio:{groups:[group],drafts:{'custom:test:back:0':{width:64,height:64,layers:[{pixels:frames[0]}]},'custom:test:portrait:0':{}}}}).length,1);
 assert.equal(tutorialSpriteGroups({spriteStudio:{groups:[group],drafts:{'custom:test:back:0':{width:64,height:64,layers:[{pixels:frames[1]}]}}}}).length,0);
 assert.equal(tutorialSpriteGroups({spriteStudio:{groups:[group],drafts:{'custom:test:back:0':{}}}}).length,0);
 assert.throws(()=>tutorialSpriteSheet({spriteStudio:{groups:[{...group,views:{back:{width:64,height:64,frames:[...frames.slice(0,3),Array(4096).fill(0)]}}}],drafts:{}}},selection),/nonblank/);
});
test('native indexed PNG preserves palette and explicitly reorders all four complete frames',()=>{
 const png=tutorialSpriteSheet(project,selection),dv=new DataView(png.buffer,png.byteOffset,png.byteLength);
 assert.equal(dv.getUint32(16),64);assert.equal(dv.getUint32(20),256);assert.equal(png[25],3);
 const chunks=[];for(let at=8;at<png.length;){const n=dv.getUint32(at),tag=Buffer.from(png.subarray(at+4,at+8)).toString();if(tag==='IDAT')chunks.push(png.subarray(at+8,at+8+n));at+=12+n;}
 const rows=inflateSync(Buffer.concat(chunks));assert.equal(rows.length,65*256);
 for(let y=0;y<256;y++){assert.equal(rows[y*65],0);assert(rows.subarray(y*65+1,y*65+65).every(v=>v===[2,3,4,1][Math.floor(y/64)]));}
 assert.deepEqual(group.views.back.frames,frames);
});
test('capture authoring refuses unreviewed engine source and no selection is an exact no-op',()=>{
 const files=new Map([['Makefile',new TextEncoder().encode('all:\n')]]);
 assert.equal(sourceCatchTutorialProfile(files,'pokeemerald'),false);assert.equal(sourceCatchTutorialProfile(files,'pokefirered'),false);
 assert.equal(applySourceCatchTutorial(files,files,'pokeemerald',{},project),files);
 assert.throws(()=>applySourceCatchTutorial(files,files,'pokeemerald',settings,project),/exact reviewed/);
});

test('both capture paths preserve actor separation, explicit rustle and reveal positions, and reviewed lab destination',()=>{
 const bytes=new Uint8Array(960),cells=new DataView(bytes.buffer);for(let i=0;i<480;i++)cells.setUint16(i*2,0x3001,true);
 const map={object_events:[{local_id:'LOCALID_PALLET_PROF_OAK',x:10,y:8}]};
 for(const [side,px,rx] of [['Left',12,13],['Right',13,12]]){
  const trace=validateStudioCatchChoreography(cells,map,side);
  assert.deepEqual(trace.find(p=>p.phase==='warning').oak,[rx,3]);
  assert.deepEqual(trace.find(p=>p.phase==='rustle'),{phase:'rustle',player:[px,3],oak:[rx,3],pikachu:null,actions:['face_up','face_up']});
  const pause=trace.filter(p=>p.phase==='reveal').at(-1);assert.deepEqual(pause.pikachu,[rx,1]);assert.deepEqual(pause.oak,[rx,3]);
  const protect=trace.filter(p=>p.phase==='protect').at(-1);assert.deepEqual(protect.oak,[px,2]);assert.deepEqual(protect.pikachu,[rx,1]);
  const last=trace.filter(p=>p.phase==='charge').at(-1);assert.deepEqual(last,{phase:'charge',player:[px,3],oak:[px,2],pikachu:[rx,2],actions:[side==='Left'?'face_left':'face_right']});
  const names=trace.map(p=>p.phase);for(const [a,b] of [['warning','rustle'],['rustle','exclaim'],['exclaim','reveal'],['reveal','protect'],['protect','charge']])assert(names.lastIndexOf(a)<names.indexOf(b));
  for(const p of trace){const active=[p.player,p.oak,p.pikachu].filter(Boolean).map(v=>v.join(','));assert.equal(active.length,new Set(active).size);}
  assert.deepEqual(trace.at(-1).player,[15,14]);assert.deepEqual(trace.at(-1).oak,[16,14]);assert.equal(trace.at(-1).pikachu,null);
 }
 cells.setUint16((2*24+12)*2,0x3401,true);assert.throws(()=>validateStudioCatchChoreography(cells,map,'Left'),/obstructed/);
});

test('cutscene timing controls allow only reviewed bounds and literal dialogue',()=>{
 const d=studioCatchCutscene();assert.equal(d.standFrames,32);assert.equal(d.standBack,"Stand back, it's\nnot safe!");
 assert.equal(studioCatchCutscene({standFrames:48,standBack:'Stand back!'}).standFrames,48);
 assert.throws(()=>studioCatchCutscene({standFrames:17}),/16–96/);
 assert.throws(()=>studioCatchCutscene({standBack:'Bad"$'}),/plain-text/);
 assert.throws(()=>studioCatchCutscene({warningHold:181}),/0–180/);
 assert.throws(()=>studioCatchCutscene({source:'unsafe'}),/Invalid/);
});

test('reviewed scene compiler emits literal actions and applies timing controls',()=>{
 const original=[
  '\tmessage PalletTown_Text_OakDontGoOut','\twaitmessage','\tdelay 85',
  '\taddobject LOCALID_PALLET_PROF_OAK','\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_OakEnterLeft','\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_OakEnterRight',
  '\tdelay 30','\tmsgbox PalletTown_Text_OakGrassUnsafeNeedMon','\tclosemessage','\tdelay 30',
  '\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_OakLeadPlayerToLabLeft','\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_OakLeadPlayerToLabRight','\topendoor 16, 13','','PalletTown_Text_OakGrassUnsafeNeedMon::','\t.string "Fixture close call!\\pWild creatures in tall grass\\p"','\t.string "Fixture postcatch$"',''
 ].join('\n');
 const out=sourceCatchSceneScript(original,{warningHold:73,arrivalBeat:24,rustleBeat:8,standFrames:48,postCatchBeat:42,standBack:'Stand back!'});
 assert.match(out,/\tmessage PalletTown_Text_OakDontGoOut\n\twaitmessage\n\tdelay 73/);
 assert.match(out,/\tmessage PalletTown_Text_StudioWarning\n\twaitmessage\n\tdelay 24\n\tclosemessage\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioRustleLeft/);
 assert.match(out,/PalletTown_Text_StudioWarning::\n\t.string "Wild creatures in tall grass\$"/);assert.match(out,/PalletTown_Text_OakGrassUnsafeNeedMon::\n\t.string "Fixture close call!\\pFixture postcatch\$"/);
 assert.match(out,/\twaitfieldeffect FLDEFF_JUMP_TALL_GRASS\n\tdelay 8/);
 assert.match(out,/\tjump_down\n\tdelay_16\n\tdelay_16\n\tdelay_16\n\tstep_end/);
 for(const [a,b] of [['StudioRustleLeft','StudioRevealLeft'],['StudioRevealLeft','StudioProtectLeft'],['StudioProtectLeft','StudioChargeLeft']])assert(out.indexOf(a)<out.indexOf(b));
 assert.match(out,/\tclosemessage\n\tdelay 42\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioLeadLeft/);
 assert.match(out,/PalletTown_Text_StudioStandBack::\n\t.string "Stand back!\$"/);
 assert(!out.includes('undefined'));assert(!out.includes('cutscene=>'));
 assert.throws(()=>sourceCatchSceneScript('bad source',{}),/anchor unavailable/);
});

test('capture terrain requires the moved two-cell path edge as well as the new northern grass',()=>{const cells=new DataView(new ArrayBuffer(960));cells.setUint16(24,0x300d,true);cells.setUint16(26,0x300d,true);cells.setUint16(72,0x32ae,true);cells.setUint16(74,0x32af,true);assert.equal(reviewedGrassTransition(cells),false);cells.setUint16(72,0x32a6,true);cells.setUint16(74,0x32a7,true);assert.equal(reviewedGrassTransition(cells),true);cells.setUint16(72,0x36a6,true);assert.equal(reviewedGrassTransition(cells),false);});
