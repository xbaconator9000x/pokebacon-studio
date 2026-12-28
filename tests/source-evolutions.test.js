import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';import {makeZip} from '../dist/zip.js';
import {inspectSourceEvolutions,applySourceEvolutionEdits,validateSourceEvolutionEdits,evolutionMethodChoices} from '../dist/source-evolutions.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
const TABLE='src/data/pokemon/evolution.h',paths=[TABLE,'include/constants/pokemon.h','include/constants/species.h','include/constants/items.h','src/pokemon.c'];
const pins={pokefirered:['c9b0cf716d6e25cfa054e988115af60f61bd206e','21c678744f21693825a0c03bb73efa77a256af8b','7446cc1380995ab62deff8359bad813aa2b936e9','cfc42256c33bb6b807630deacadad8071a3eeee3','66a5c3d233e8b1b85fe5045aeb6667332cd61d4c'],pokeemerald:['c9b0cf716d6e25cfa054e988115af60f61bd206e','b8b27fc6d9dc3a797b2953fd220bddd67d51987b','ec60c142ed72a80caa992991b4d456f500dc3a04','aa241fa9ea63d573a2d1599bb67150e43d436b10','4b5c197140eb7b21f4fb3377d4cbe3d1a4c01eb0']};
const level=(param,target)=>({method:'EVO_LEVEL',param:String(param),target:'SPECIES_'+target});
const trade={method:'EVO_TRADE',param:'0',target:'SPECIES_ALAKAZAM'};
test('source evolution invalid structure and unsupported source refused',()=>{
 assert.equal(inspectSourceEvolutions(new Map(),'pokeemerald'),null);
 assert.throws(()=>validateSourceEvolutionEdits({evolutionEdits:[{species:'SPECIES_KADABRA',before:[],rules:Array(6).fill(trade)}]}),/five/);
 assert.throws(()=>applySourceEvolutionEdits(new Map(),new Map(),{engine:'pokeemerald',evolutionEdits:[{species:'SPECIES_KADABRA',before:[],rules:[trade]}]}),/profile/);
 assert.ok(!evolutionMethodChoices('pokefirered').includes('EVO_FRIENDSHIP_DAY'));
});
for(const [engine,hashes] of Object.entries(pins))test(engine+' stock evolution row editing, validation, source ZIP and compiled native table',{skip:!process.env.PB_EVO_FIXTURES},async()=>{
 const entries=paths.map((p,i)=>{const raw=fs.readFileSync(path.join(process.env.PB_EVO_FIXTURES,engine,path.basename(p)));assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),hashes[i]);return [p,raw]});
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],...entries]);
 const p=inspectSourceEvolutions(f,engine);assert.equal(p.species.size,386);assert.equal(p.rows.size,172);assert.deepEqual(p.rows.get('SPECIES_KADABRA'),[trade]);
 const settings=(profile)=>[
  {species:'SPECIES_KADABRA',before:profile.rows.get('SPECIES_KADABRA'),rules:[trade,level(42,'ALAKAZAM')]},
  {species:'SPECIES_MACHOKE',before:profile.rows.get('SPECIES_MACHOKE'),rules:[level(38,'MACHAMP')]},
  {species:'SPECIES_PIKACHU',before:profile.rows.get('SPECIES_PIKACHU'),rules:[]},
  {species:'SPECIES_FARFETCHD',before:[],rules:[level(35,'DITTO')]}];
 for(const eol of ['\n','\r\n']){
  const copy=new Map([...f].map(([k,v])=>[k,b(t(v).replaceAll('\r\n','\n').replaceAll('\n',eol))]));
  const p=inspectSourceEvolutions(copy,engine),ed=settings(p);
  const edited=applySourceEvolutionEdits(copy,copy,{engine,evolutionEdits:ed}),after=inspectSourceEvolutions(edited,engine);
  assert.deepEqual([...copy].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(edited.get(k)))).map(([k])=>k),[TABLE]);
  for(const e of ed)assert.deepEqual(after.rows.get(e.species)||[],e.rules);
  for(const [k,v] of p.rows)if(!ed.some(e=>e.species===k))assert.deepEqual(after.rows.get(k),v);
  assert.equal(t(edited.get(TABLE)).includes('\r\n'),eol==='\r\n');
  const bad=(rules,species='SPECIES_KADABRA')=>applySourceEvolutionEdits(copy,copy,{engine,evolutionEdits:[{species,before:p.rows.get(species)||[],rules}]});
  assert.throws(()=>bad([level(0,'ALAKAZAM')]),/valid level/);assert.throws(()=>bad([level(101,'ALAKAZAM')]),/valid level/);
  assert.throws(()=>bad([level(38,'KADABRA')]),/different Pokémon/);assert.throws(()=>bad([level(1,'ABRA')]),/cycle/);
  assert.throws(()=>bad([trade,trade]),/Duplicate/);assert.throws(()=>bad([level(1,'NINJASK')],'SPECIES_NINCADA'),/special/);
  assert.throws(()=>bad([{method:'EVO_ITEM',param:'ITEM_MASTER_BALL',target:'SPECIES_ALAKAZAM'}]),/valid level/);
  assert.throws(()=>applySourceEvolutionEdits(copy,edited,{engine,evolutionEdits:ed}),/changed since import/);
  const corrupt=new Map(copy);corrupt.set(TABLE,b(t(copy.get(TABLE)).replace('EVO_LEVEL, 16, SPECIES_IVYSAUR','OTHER_MACRO(16)')));assert.equal(inspectSourceEvolutions(corrupt,engine),null);
 }
 const project=await importSourceEntries(f,'Evolution rules');project.settings.evolutionEdits=settings(p);
 const out=prepareSourceExport(project.files,JSON.parse(JSON.stringify(project.settings)),{});assert.equal(out.report.sourceEvolutions.length,4);
 const back=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));for(const e of settings(p))assert.deepEqual(inspectSourceEvolutions(back,engine).rows.get(e.species)||[],e.rules);
 // Compile the actual rewritten table with reviewed constants, inspect
 // precise branch slots. No full GBA game execution is claimed.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-evolution-'));
 try{
  for(const file of paths.slice(0,4))fs.writeFileSync(path.join(dir,path.basename(file)),back.get(file));
  fs.writeFileSync(path.join(dir,'test.c'),`#include <stdint.h>
#include <assert.h>
#include "pokemon.h"
#include "species.h"
#include "items.h"
struct Evolution {uint16_t method,param,targetSpecies;};
#include "evolution.h"
int main(void){assert(gEvolutionTable[SPECIES_KADABRA][0].method==EVO_TRADE);assert(gEvolutionTable[SPECIES_KADABRA][1].method==EVO_LEVEL && gEvolutionTable[SPECIES_KADABRA][1].param==42);assert(gEvolutionTable[SPECIES_MACHOKE][0].method==EVO_LEVEL && gEvolutionTable[SPECIES_MACHOKE][0].param==38);assert(!gEvolutionTable[SPECIES_PIKACHU][0].method);assert(gEvolutionTable[SPECIES_FARFETCHD][0].targetSpecies==SPECIES_DITTO);assert(gEvolutionTable[SPECIES_NINCADA][1].method==EVO_LEVEL_SHEDINJA);return 0;}`);
  execFileSync('cc',['-std=c99',path.join(dir,'test.c'),'-o',path.join(dir,'test')]);execFileSync(path.join(dir,'test'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
