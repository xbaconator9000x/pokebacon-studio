import fs from 'node:fs';
import assert from 'node:assert/strict';
import {parseSpeciesPack,speciesPackJSON,applySpeciesPack} from '../../dist/species-pack.js';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
import {importSourceEntries,prepareSourceExport} from '../../dist/gba-source-project.js';
const [path,archive,target,exportDir]=process.argv.slice(2);if(!path||!archive||!target)throw Error('Usage: held-form-fixture.mjs <fictional species JSON> <pristine EE ZIP> <output alternate JSON> [private source directory]');
const p=parseSpeciesPack(fs.readFileSync(path,'utf8'));assert.equal(p.species.length,2);const [base,alt]=p.species;alt.kind='alternate';alt.key='fixture:pbsnag';alt.name='PB Snag';alt.parent=base.key;alt.breeding.hatchSpecies=base.key;base.evolutions=[];alt.evolutions=[];base.dex.nationalNumber=1026;alt.dex.nationalNumber=1026;
const pack=speciesPackJSON(p);fs.writeFileSync(target,pack);
const project={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}}};
applySpeciesPack(project,JSON.parse(pack));
const attached=await importSourceEntries(await readSourceZip(new Uint8Array(fs.readFileSync(archive))),'Reviewed EE');
assert.equal(attached.settings.archiveId,'source-f8f4db84a57f4a04ed54453b2a716c1e55f69d5b989c00ac56c482f1bdf6dfeb');
const settings={...attached.settings,nativeSpecies:{keys:[alt.key,base.key],confirmedNewGame:true,heldFormItem:'ITEM_PB_SNAG'}};
const out=prepareSourceExport(attached.files,settings,project);const h=out.report.nativeSpecies.heldForm;
assert.deepEqual(h,{base:base.key,target:alt.key,item:'ITEM_PB_SNAG',baseSlot:1573,targetSlot:1574,sharedDex:1026});
assert.deepEqual(out.report.nativeSpecies.species.map(r=>r.dex),[1026,1026]);
const data=sourceText(out.files.get('src/data/pokemon/species_info.h')),code=sourceText(out.files.get('src/pokemon.c')),dex=sourceText(out.files.get('include/constants/pokedex.h'));
assert.equal((data.match(/\.natDexNum = NATIONAL_DEX_PB_FIXTURE_PBSEED/g)||[]).length,2);
assert.match(code,/\{FORM_CHANGE_ITEM_HOLD, SPECIES_PB_FIXTURE_PBSEED, ITEM_NONE\}/);
assert.match(code,/\{FORM_CHANGE_ITEM_HOLD, SPECIES_PB_FIXTURE_PBSNAG, ITEM_PB_SNAG\}/);
assert.equal((data.match(/\.formChangeTable = sPbHeld_FIXTURE_PBSEEDChanges/g)||[]).length,2);
assert.doesNotMatch(dex,/NATIONAL_DEX_PB_FIXTURE_PBSNAG/);
assert.match(sourceText(out.files.get('include/constants/items.h')),/ITEM_GLIMMORANITE = 873,\s+ITEM_PB_SNAG,\s+ITEMS_COUNT/);
assert.ok(out.files.has('graphics/items/icons/pb_snag.png'));assert.ok(!attached.files.has('graphics/items/icons/pb_snag.png'));
for(const bad of [{...settings.nativeSpecies,heldFormItem:'ITEM_NONE'},{...settings.nativeSpecies,heldFormItem:'ITEM_PB_SNAG}; x'},{...settings.nativeSpecies,keys:[alt.key]},{...settings.nativeSpecies,keys:[base.key]},{...settings.nativeSpecies,heldFormItem:undefined}]){
 assert.throws(()=>prepareSourceExport(attached.files,{...settings,nativeSpecies:bad},project),/held-item|held form|native Pokémon|alternate|new base/i);
}
const changed=new Map(attached.files),party=attached.files.get('src/party_menu.c').slice();party[0]^=1;changed.set('src/party_menu.c',party);
assert.throws(()=>prepareSourceExport(changed,settings,project),/reviewed Emerald/);
assert.throws(()=>prepareSourceExport(attached.files,{...settings,heldForms:[{pair:'dialga',item:'ITEM_LEFTOVERS'}]},project),/separately/);
if(exportDir){const root=fs.realpathSync(exportDir);for(const [name,bytes] of out.files){const full=root+'/'+name;if(name.startsWith('/')||name.split('/').includes('..'))throw Error('Unsafe exported path');fs.mkdirSync(full.slice(0,full.lastIndexOf('/')),{recursive:true});fs.writeFileSync(full,bytes);}}
console.log('PASS custom native held form allocation, shared dex, reversible native tables, Snag item/art and seven refusal checks. '+JSON.stringify(h));
