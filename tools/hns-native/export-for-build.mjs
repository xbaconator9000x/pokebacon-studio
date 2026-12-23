// Export the exact tested recipe through the same source project pipeline as
// the editor to a separate, disposable local source directory. No ROM included.
import fs from 'node:fs';
import path from 'node:path';
import {importSourceEntries,prepareSourceExport} from '../../dist/source-project.js';
import {keepSource,sourceText} from '../../dist/source-archive.js';
const root=process.argv[2],out=process.argv[3];
if(!root||!out)throw Error('Usage: node export-for-build.mjs pristine-source new-output-folder');
const files=new Map();
function walk(dir,base=''){
 for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  const rel=base+item.name;
  if(!keepSource(rel))continue;
  if(item.isDirectory())walk(path.join(dir,item.name),rel+'/');
  else if(item.isFile())files.set(rel,new Uint8Array(fs.readFileSync(path.join(dir,item.name))));
 }
}
walk(root);
const imported=await importSourceEntries(files,'Heart & Soul 2.0.6');
const r=(condition,value)=>({when:'damage_calculation',condition,effect:'damage_multiplier',target:'self',parameter:'incoming',value});
const recipe={id:'hns-witness',name:'HNS witness',rules:[r('contact',50),r('fire',200),r('ice',50),r('contact_electric',50),r('ground',150),r('non_contact_water',75)]};
const project={sourceEngine:{...imported.settings,fluffyRecipe:recipe.id},abilityStudio:{abilities:[recipe]}};
const exported=prepareSourceExport(imported.files,project.sourceEngine,project);
const report=exported.report;
if(report.ability?.profile!=='heart-soul-2.0.6'||report.changes.length!==1||report.changes[0].path!=='src/battle_util.c')throw Error('Unexpected project export: '+JSON.stringify(report.changes));
fs.mkdirSync(out);
for(const [name,bytes] of exported.files){
 const file=path.join(out,name);
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,bytes,{flag:'wx'});
}
fs.copyFileSync(new URL('../../dist/native-source/build-source-project.py',import.meta.url),path.join(out,'studio/build-source-project.py'),fs.constants.COPYFILE_EXCL);

console.log('PASS source project exact export',imported.files.size,report.ability.profile, report.changes[0].after);
