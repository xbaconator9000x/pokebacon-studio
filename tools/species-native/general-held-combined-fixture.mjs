import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
import {importSourceEntries,prepareSourceExport,sourceChanges} from '../../dist/gba-source-project.js';
const [archive,dest]=process.argv.slice(2),attached=await importSourceEntries(await readSourceZip(new Uint8Array(fs.readFileSync(archive))),'Reviewed EE');
const id='fixture-stone',item={id,name:'Test Stone',description:'A held test stone.\nGive it to a Pokemon\nto hold.',price:25,enabled:true,install:'new',slot:null,holdSourceId:0,pocket:1,spriteGroupId:'art-test'};
const pixels=Array.from({length:576},(_,i)=>{let x=i%24,y=Math.floor(i/24);return Math.abs(x-11)+Math.abs(y-11)<9?(x<10?2:1):0;});
const icon={id:'art-test',kind:'item',normal:['#000000','#9576db','#e4cfff',...Array(13).fill('#ffffff')],views:{item:{width:24,height:24,frames:[pixels]}}};
const project={assets:[],maps:[],authoring:{items:[item]},spriteStudio:{version:1,groups:[icon],palettes:[],drafts:{}}};
const rules=[{id:'bidoof',selector:{kind:'species',ref:'SPECIES_BIDOOF'},item:'ITEM_LEAF_STONE',effects:[{kind:'species',ref:'SPECIES_LEAFEON'}]},{id:'line',selector:{kind:'line',ref:'SPECIES_BIBAREL'},item:'ITEM_DRACO_PLATE',effects:[{kind:'type',slot:'both',type:'TYPE_DRAGON'}]},{id:'all',selector:{kind:'all'},item:'ITEM_PB_SNAG',effects:[{kind:'type',slot:'primary',type:'TYPE_GRASS'},{kind:'type',slot:'secondary',type:'TYPE_FIGHTING'}]},{id:'created',selector:{kind:'all'},item:'item:'+id,effects:[{kind:'type',slot:'both',type:'TYPE_ELECTRIC'}]}];
const features={'src/pokemon_summary_screen.c::POKEBACON_NATURE_STATS_ONLY':true,'include/config/summary_screen.h::POKEBACON_IV_EV_SUMMARY':true};
const out=prepareSourceExport(attached.files,{...attached.settings,features,heldRules:rules},project);
assert.equal(out.report.heldRules.rules.length,4);assert.ok(out.files.has('graphics/items/icons/pb_custom_item_0.png'));assert.match(sourceText(out.files.get('src/pokemon.c')),/ITEM_PB_CUSTOM_0, TYPE_ELECTRIC, TYPE_ELECTRIC/);
assert.match(sourceText(out.files.get('src/pokemon_summary_screen.c')),/skillsPageMode != SUMMARY_SKILLS_MODE_STATS/);assert.match(sourceText(out.files.get('include/constants/items.h')),/ITEM_PB_SNAG,\s*ITEM_PB_CUSTOM_0,/);
const changes=sourceChanges(attached.files,out.files); if(dest){for(const {path:name} of changes){const full=path.join(dest,name);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,out.files.get(name));}}
console.log('PASS combined IV/EV, nature restriction, native rules and stable new project item source allocation; changed paths:',changes.map(c=>c.path).join(', '));
