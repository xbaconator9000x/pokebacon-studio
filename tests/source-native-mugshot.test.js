import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {NATIVE_MUGSHOT_REVIEW_PATHS,mugshot4bpp,nativeMugshotCapability,prepareNativeMugshotCandidate,validateNativeMugshotBindings,isNativeMugshotSite} from '../dist/source-dialogue-mugshot-native.js';
import {newProject} from '../dist/model.js';
import {makeSpriteGroup,studioData,ensureOptionalCharacterMugshot} from '../dist/sprite-workbench.js';
import {makeZip} from '../dist/zip.js';
import {readSourceZip} from '../dist/source-archive.js';
const map='data/pikayellow/maps/PalletTown_Frlg/scripts.inc',lab='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc',a='PalletTown_Text_StudioStandBack',b='PalletTown_ProfessorOaksLab_Text_StudioYellow_arrival';
const binding={path:map,label:a,groupId:'practice',frame:0,side:'left'};
test('4bpp portrait packing keeps exact 64×64 pixel indices and tile order',()=>{
 const pixels=Array(4096).fill(0);pixels[0]=1;pixels[1]=3;pixels[8]=4;pixels[9]=7;pixels[64]=5;pixels[512]=8;pixels[4095]=15;
 const bytes=mugshot4bpp(pixels);assert.equal(bytes.length,2048);assert.deepEqual([bytes[0],bytes[32],bytes[4],bytes[256],bytes[2047]],[0x31,0x74,5,8,0xf0]);
 assert.throws(()=>mugshot4bpp([...pixels,0]),/64×64/);pixels[0]=16;assert.throws(()=>mugshot4bpp(pixels),/indexed portrait/);
});
test('native mugshot bindings allow only reviewed direct labels, exact modes and bounded uniqueness',()=>{
 assert.doesNotThrow(()=>validateNativeMugshotBindings({sourceNativeMugshots:[binding]}));
 for(const bad of [{...binding,side:'middle'},{...binding,frame:5},{...binding,extra:1},{...binding,path:'../fake'},{...binding,label:'SomeOtherDialogue'}])assert.throws(()=>validateNativeMugshotBindings({sourceNativeMugshots:[bad]}));
 assert.throws(()=>validateNativeMugshotBindings({sourceNativeMugshots:[binding,binding]}),/Duplicate/);
 assert(!nativeMugshotCapability(new Map(),'pokeemerald'));assert(!isNativeMugshotSite(new Map(),'pokeemerald',map,a));
 assert.throws(()=>prepareNativeMugshotCandidate(new Map(),'pokefirered',newProject('Practice'),[binding]),/no reviewed candidate native/);
});
const root=process.env.PB_DIALOGUE_REVIEW_SOURCE;
test('optional exact authorized H&S source: six native compiler inputs, append-only IDs, cleanup hooks and ZIP reimport', {skip:!root},async()=>{
 const files=new Map([...NATIVE_MUGSHOT_REVIEW_PATHS,'charmap.txt','asm/macros/movement.inc',map,lab].map(p=>[p,fs.readFileSync(path.join(root,p))]));
 const project=newProject('Practice'),g=makeSpriteGroup('Practice',{human:true});studioData(project).groups.push(g);
 const v=ensureOptionalCharacterMugshot(project,g.id);v.frames[0][0]=2;v.frames[1][4095]=3;
 assert(nativeMugshotCapability(files,'pokeemerald'));assert(!nativeMugshotCapability(files,'pokefirered'));assert(isNativeMugshotSite(files,'pokeemerald',map,a));assert(!isNativeMugshotSite(files,'pokeemerald',map,'SomeOtherDialogue'));
 const rows=[{path:map,label:a,groupId:g.id,frame:0,side:'left'},{path:lab,label:b,groupId:g.id,frame:1,side:'right'}];
 const r=prepareNativeMugshotCandidate(files,'pokeemerald',project,rows);
 assert.deepEqual(r.report.changes.sort(),[map,lab,'src/script.c','src/field_message_box.c','src/studio_dialogue_mugshot.c','data/specials.inc'].sort());
 const str=(f,p)=>new TextDecoder().decode(f.get(p));const specials=str(files,'data/specials.inc');
 assert.equal(str(r.files,'data/specials.inc'),specials+(specials.endsWith('\n')?'':'\n')+'\tdef_special PBShowDialogueMugshot0\n\tdef_special PBShowDialogueMugshot1\n\tdef_special PBHideDialogueMugshot\n');
 for(const [i,p,label]of [[0,map,a],[1,lab,b]]){const old=str(files,p),call='\tmsgbox '+label;assert.equal(str(r.files,p),old.replace(call,'\tspecial PBShowDialogueMugshot'+i+'\n'+call+'\n\tspecial PBHideDialogueMugshot'));}
 for(const [p,funcs]of [['src/script.c',['ScriptContext_Init','ScriptContext_SetupScript']],['src/field_message_box.c',['HideFieldMessageBox','StopFieldMessage']]])for(const fn of funcs)assert.match(str(r.files,p),new RegExp('void '+fn+'\\([^)]*\\)\\n\\{\\n    PBHideDialogueMugshot\\(\\);'));
 const c=str(r.files,'src/studio_dialogue_mugshot.c');assert.match(c,/callback==MugshotCallback/);assert.match(c,/sheetTileStart/);assert.match(c,/IndexOfSpritePaletteTag/);assert.match(c,/!ScriptContext_IsEnabled/);assert.match(c,/right\?200:40,72/);
 assert(!nativeMugshotCapability(r.files,'pokeemerald'));assert.throws(()=>prepareNativeMugshotCandidate(r.files,'pokeemerald',project,rows),/no reviewed candidate native/);
 assert.throws(()=>prepareNativeMugshotCandidate(files,'pokeemerald',project,[{...rows[0],frame:2}]),/Draw or import/);
 const drift=new Map(files);drift.set('src/script.c',Buffer.from(str(files,'src/script.c')+'\n'));assert(!nativeMugshotCapability(drift,'pokeemerald'));
 const zip=makeZip([...r.files]),round=await readSourceZip(new Uint8Array(await zip.arrayBuffer()));for(const [p,bytes]of r.files)assert.deepEqual(Buffer.from(round.get(p)),Buffer.from(bytes),p);
});
