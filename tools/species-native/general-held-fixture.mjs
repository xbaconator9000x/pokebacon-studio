import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
import {importSourceEntries,prepareSourceExport} from '../../dist/gba-source-project.js';
import {heldRuleOptions,validateHeldRules,heldRuleSourceSupported} from '../../dist/source-held-rules.js';
const [archive,dest]=process.argv.slice(2),attached=await importSourceEntries(await readSourceZip(new Uint8Array(fs.readFileSync(archive))),'Reviewed EE');
assert.equal(heldRuleSourceSupported(attached.files,attached.settings.engine),true);
const project={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}}};
const rules=[
 {id:'bidoof',selector:{kind:'species',ref:'SPECIES_BIDOOF'},item:'ITEM_LEAF_STONE',effects:[{kind:'species',ref:'SPECIES_LEAFEON'}]},
 {id:'line',selector:{kind:'line',ref:'SPECIES_BIBAREL'},item:'ITEM_DRACO_PLATE',effects:[{kind:'type',slot:'both',type:'TYPE_DRAGON'}]},
 {id:'all',selector:{kind:'all'},item:'ITEM_PB_SNAG',effects:[{kind:'type',slot:'primary',type:'TYPE_GRASS'},{kind:'type',slot:'secondary',type:'TYPE_FIGHTING'}]}
];
const settings={...attached.settings,heldRules:rules},out=prepareSourceExport(attached.files,settings,project);
assert.equal(out.report.heldRules.rules.length,3);assert.ok(out.files.has('graphics/items/icons/pb_snag.png'));assert.match(sourceText(out.files.get('src/pokemon.c')),/SPECIES_BIDOOF, ITEM_LEAF_STONE, TYPE_NONE, TYPE_NONE, SPECIES_LEAFEON/);
const opt=heldRuleOptions(attached.files,project);assert.ok(opt.items.some(([id])=>id==='ITEM_DRACO_PLATE'));assert.ok(opt.species.some(([id])=>id==='SPECIES_BIBAREL'));
for(const bad of [{...rules[0],selector:{kind:'all'}},{...rules[0],item:'item:missing'},{...rules[0],effects:[{kind:'species',ref:'SPECIES_MEWTWO'}]},{...rules[0],effects:[{kind:'type',slot:'both',type:'TYPE_NONE'}]}]) assert.throws(()=>prepareSourceExport(attached.files,{...attached.settings,heldRules:[bad]},project));
if(dest){for(const [name,bytes] of out.files){const full=path.join(dest,name);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,bytes);}}
console.log('PASS general held rule exact source export, ordered fixtures, type lineage/all, native substitution and refused unsupported references/mismatched growth');
