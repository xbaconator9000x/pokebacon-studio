import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceDialogueBlocks,normalizeDialogueStructure,validateDialogueText,inspectSourceDialogue,validateSourceDialogueEdits,queueSourceDialogueEdit,applySourceDialogueEdits} from '../dist/source-map-dialogue.js';
const path='data/pikayellow/maps/PalletTown_Frlg/scripts.inc';
const fixture='EventScript_Test::\n\tlockall\n\tmsgbox Text_Test\n\treleaseall\n\tend\n\nText_Test::\n\t.string "Hello!\\n"\n\t.string "Hi!$"\n\nMovement_Test:\n\twalk_down\n\tstep_end\n';
const charmap="\n"+Array.from('Hi!elo .').map((c,i)=>"'"+c+"' = "+(0xA1+i).toString(16).toUpperCase()).join('\n')+"\nPLAYER = FD 01\n";
test('source dialogue extraction keeps event and movement structure pinned',()=>{
 const [r]=sourceDialogueBlocks(fixture);
 assert.equal(r.label,'Text_Test');
 assert.equal(r.text,'Hello!\\nHi!');
 const updated=fixture.slice(0,r.at)+'\t.string "Hi!$"\n'+fixture.slice(r.end);
 assert.equal(normalizeDialogueStructure(updated),normalizeDialogueStructure(fixture));
 assert.notEqual(normalizeDialogueStructure(updated.replace('walk_down','walk_up')),normalizeDialogueStructure(fixture));
 assert.throws(()=>sourceDialogueBlocks(fixture+fixture),/Duplicate/);
});
test('source dialogue font and control validation prevents raw assembly escape or early terminator',()=>{
 assert.equal(validateDialogueText('Hello!\\nHi!\\p{PLAYER}',charmap),'Hello!\\nHi!\\p{PLAYER}');
 for(const value of ['', 'Hi!$', 'Hi!"', 'Hi!\n.include "x"', 'Hi!\\xFF','Hi!{UNKNOWN}','Hi!🚀'])
  assert.throws(()=>validateDialogueText(value,charmap));
});
test('unreviewed scripts cannot queue edits; paths and duplicates remain bounded',()=>{
 const b=s=>new TextEncoder().encode(s);
 const files=new Map([[path,b(fixture)],['charmap.txt',b(charmap)]]);
 assert.deepEqual(inspectSourceDialogue(files,'pokeemerald'),[]);
 assert.equal(applySourceDialogueEdits(files,files,'pokeemerald',{}),files);
 assert.throws(()=>queueSourceDialogueEdit({},files,'pokeemerald',path,'Text_Test','Hi!'),/not reviewed/);
 const r={path,label:'Text_Test',original:'Hello!',text:'Hi!'};
 assert.throws(()=>validateSourceDialogueEdits({sourceDialogueEdits:[r,r]}),/Duplicate/);
 assert.throws(()=>validateSourceDialogueEdits({sourceDialogueEdits:[{...r,path:'../../Makefile'}]}),/Invalid/);
 assert.throws(()=>applySourceDialogueEdits(files,files,'pokeemerald',{sourceDialogueEdits:[r]}),/reviewed source/);
});

import fs from 'node:fs';
import {readFieldDialogueMetrics} from '../dist/native-dialogue-composer.js';
test('actual reviewed post-pasture dialogue blocks remain editable and guarded', {skip:!process.env.PB_DIALOGUE_REVIEW_SOURCE},()=>{
 const base=process.env.PB_DIALOGUE_REVIEW_SOURCE,lab='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc';
 const files=new Map([path,lab,'charmap.txt','asm/macros/movement.inc','src/fonts.c','src/menu.c','src/text.c','include/constants/global.h'].map(p=>[p,fs.readFileSync(base+'/'+p)]));
 const profiles=inspectSourceDialogue(files,'pokeemerald');
 assert.deepEqual(profiles.map(p=>[p.path,p.rows.length]),[[path,21],[lab,78]]);
 assert.equal(readFieldDialogueMetrics(files).width,208);
 for(const profile of profiles){
  const row=profile.rows[0],safe='Hi!\\nHello!\\pHi!';
  assert.throws(()=>queueSourceDialogueEdit({},files,'pokeemerald',profile.path,row.label,'Hi!\\p'+'W'.repeat(60)),/360\/208 native pixels/);
  const edits=queueSourceDialogueEdit({},files,'pokeemerald',profile.path,row.label,safe);
  const output=applySourceDialogueEdits(files,files,'pokeemerald',{sourceDialogueEdits:edits});
  assert.equal(inspectSourceDialogue(output,'pokeemerald').find(p=>p.path===profile.path).rows[0].text,safe);
  assert.equal(normalizeDialogueStructure(new TextDecoder().decode(output.get(profile.path))),normalizeDialogueStructure(new TextDecoder().decode(files.get(profile.path))));
  assert.throws(()=>applySourceDialogueEdits(files,files,'pokeemerald',{sourceDialogueEdits:[{...edits[0],text:'W'.repeat(60)}]}),/360\/208 native pixels/);
 }
 const unchanged=profiles.find(p=>p.path===lab).rows.find(r=>r.label==='PalletTown_ProfessorOaksLab_Text_RivalGrampsIsntAround');assert.deepEqual(queueSourceDialogueEdit({},files,'pokeemerald',lab,unchanged.label,unchanged.text),[]);
 const damaged=new Map(files),body=new TextDecoder().decode(files.get(path));damaged.set(path,new TextEncoder().encode(body+'\n\tlockall\n'));
 assert.equal(inspectSourceDialogue(damaged,'pokeemerald').some(p=>p.path===path),false);
});
