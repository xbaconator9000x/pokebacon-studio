import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {applyHeldForms,heldFormSourceSupported,validateHeldForms,HELD_FORM_PAIRS} from '../dist/source-held-form.js';
import {makeSourceSettings,prepareSourceExport} from '../dist/gba-source-project.js';
import {sourceText} from '../dist/source-archive.js';

const engine='pokeemerald';
const fixture=process.env.PB_HELD_FORM_REVIEWED_SOURCE;
const rules=[{pair:'dialga',item:'ITEM_LEFTOVERS'},{pair:'palkia',item:'ITEM_ORAN_BERRY'}];
const table='src/data/pokemon/form_change_tables.h';
test('Held-item settings reject injection, unknown species, duplicate rules and non-hold items',()=>{
 assert.doesNotThrow(()=>validateHeldForms({heldForms:rules}));
 for(const heldForms of [
  ['not-a-rule'],[{pair:'dialga',item:'ITEM_NONE'}],[{pair:'olliwat',item:'ITEM_LEFTOVERS'}],
  [{pair:'dialga',item:'ITEM_LEFTOVERS}; /*'}],[rules[0],rules[0]],
  [{...rules[0],target:'SPECIES_PALKIA'}]
 ])assert.throws(()=>validateHeldForms({heldForms}),/Invalid held-item form rule/);
});
test('Unreviewed engines fail closed and empty settings leave unrelated builds unchanged',()=>{
 const f=new Map();
 assert.throws(()=>applyHeldForms(f,f,{engine:'pokefirered',heldForms:rules}),/reviewed Emerald/);
 assert.equal(applyHeldForms(f,f,{engine:'pokefirered',heldForms:[]}),f);
});
test('Reviewed source export changes only held-item rows and preserves the base reversion', {skip:!fixture},()=>{
 const paths=[table,'src/data/pokemon/species_info/gen_4_families.h','src/pokemon.c','src/party_menu.c','include/constants/items.h','src/data/items.h','Makefile','include/config/battle.h','src/main.c','data/layouts/layouts.json','include/global.h'];
 const f=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(path.join(fixture,p)))]));
 const s=makeSourceSettings(engine,'source-'+'0'.repeat(64),'Reviewed Emerald');
 assert.equal(heldFormSourceSupported(f,engine),true);
 s.heldForms=rules;
 const out=prepareSourceExport(f,s,{});
 const old=sourceText(f.get(table));
 const want=rules.reduce((text,row)=>{
  const p=HELD_FORM_PAIRS.find(p=>p.id===row.pair), start='{FORM_CHANGE_ITEM_HOLD, '+p.species+', ';
  return text.replace(start+p.defaultItem+'}',start+row.item+'}');
 },old);
 assert.equal(sourceText(out.files.get(table)),want);
 assert.deepEqual(out.report.heldForms,rules);
 assert.deepEqual(out.report.changes.map(x=>x.path),[table]);
 assert.equal(sourceText(f.get(table)),old);
 const bad=new Map(f);const edited=bad.get('src/party_menu.c').slice();edited[0]^=1;bad.set('src/party_menu.c',edited);
 assert.throws(()=>prepareSourceExport(bad,s,{}),/reviewed Emerald/);
 assert.deepEqual(prepareSourceExport(f,{...s,heldForms:[]},{}).report.changes,[]);
});
