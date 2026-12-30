import{sourceMetatileFixture}from'./synthetic-source-metatile-banks.mjs';
import{starterIVRuleText}from'../dist/source-starter-ivs.js';
import{sha256Small}from'../dist/sha256.js';
export const bytes=s=>new TextEncoder().encode(s);
export function starterFixture(){
 const path='src/battle_setup.c',id='pikayellow-oak-capture-v1',town='data/pikayellow/maps/PalletTown_Frlg/scripts.inc',lab='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc';
 const variant=mode=>bytes('/* Synthetic QA only. */\nvoid Exercise(void) {\n'+starterIVRuleText(mode)+'}\n');
 const files=new Map(sourceMetatileFixture());files.set(path,variant('original'));files.set(town,bytes('Synthetic town capture marker\n'));files.set(lab,bytes('Synthetic lab gift marker\n'));
 const digests=Object.fromEntries(['original',0,1,2,3,4,5,6].map(m=>[m,sha256Small(variant(m))]));
 const scenes=Object.fromEntries([town,lab].map(p=>[p,[sha256Small(files.get(p))]]));
 return{files,profile:{id,path,digests,scenes},variant};
}
