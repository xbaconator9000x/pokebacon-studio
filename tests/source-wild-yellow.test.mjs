import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{pathToFileURL,fileURLToPath}from'node:url';
import{execFileSync}from'node:child_process';
import{yellowWildFixture,rewriteYellowWildQA}from'../scripts/synthetic-yellow-wild.mjs';
import{YELLOW_WILD_PROFILE_FILES,yellowWildProfile,yellowEncounterVariant}from'../dist/source-wild-yellow.js';
import{sourceWildCatalogue,sourceWildSupported,snapshotSourceWildEdit,applySourceWildEdits,WILD_SOURCE_PATH}from'../dist/source-wild-encounters.js';
import{wildEncountersHeader}from'../dist/decomp-build/expansion-generators.js';
import{sourceText,sourceBytes}from'../dist/source-archive.js';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
test('Yellow active guard and time grouping match the reviewed build, unknown profiles refuse',()=>{
 assert.deepEqual(yellowEncounterVariant('sRoute17_FireRed'),{shared:'sRoute17_FireRed',time:'Day',version:'FireRed',active:true});
 assert.deepEqual(yellowEncounterVariant('gRoute17_hns_Night'),{shared:'gRoute17_hns',time:'Night',version:'HNS',active:true});
 assert.equal(yellowEncounterVariant('sRoute17_LeafGreen').active,false);
 assert.equal(yellowEncounterVariant('gRoute101').active,false);
 assert.equal(yellowWildProfile(new Map()),false);
 const f=yellowWildFixture();assert.equal(sourceWildSupported(f.files),false,'Production profiles must reject synthetic source.');
 const args=[sourceText(f.files.get(WILD_SOURCE_PATH)),sourceText(f.files.get('include/config/overworld.h')),sourceText(f.files.get('include/constants/rtc.h'))];
 const original=wildEncountersHeader(...args),yellow=wildEncountersHeader(...args,{yellow:true});
 assert.match(yellow,/#if defined\(FIRERED\) \|\| defined\(PIKAYELLOW\)\nconst struct WildPokemon sRoute17_FireRed_LandMons/);
 assert.match(yellow,/#ifdef POKEMON_HNS\nconst struct WildPokemon gRoute17_hns_Night_LandMons/);
 assert.match(yellow,/#ifdef LEAFGREEN\nconst struct WildPokemon sRoute17_LeafGreen_LandMons/);
 assert.match(original,/#ifdef FIRERED\nconst struct WildPokemon sRoute17_FireRed_LandMons/);
 assert.doesNotMatch(original,/defined\(PIKAYELLOW\)/);
});
test('synthetic exact Yellow profile: editable active methods, curated species, time variants and special Pallet; no inactive or malformed writes',async()=>{
 const f=yellowWildFixture(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-yellow-wild-'));
 try{
  fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
  for(const name of fs.readdirSync(dist)){const src=path.join(dist,name),to=path.join(tmp,name);if(name==='source-wild-yellow.js')fs.writeFileSync(to,rewriteYellowWildQA(fs.readFileSync(src,'utf8'),f));else if(name==='source-wild-encounters.js')fs.copyFileSync(src,to);else fs.symlinkSync(src,to);}
  const w=await import(pathToFileURL(path.join(tmp,'source-wild-encounters.js')).href),c=w.sourceWildCatalogue(f.files);
  assert.equal(c.profile,'yellow');assert.equal(c.records.size,5);assert.equal(c.unsupported.length,4);assert.equal(c.inactive.length,3);
  assert(c.species.some(x=>x.id==='SPECIES_GEODUDE_ALOLA'));assert(!c.species.some(x=>x.id==='SPECIES_ZORUA'));
  assert(c.unsupported.some(x=>/expected 5/.test(x.reason)));assert(c.unsupported.some(x=>/SPECIES_NONE/.test(x.reason)));
  const r=c.records.get('MAP_ROUTE17:sRoute17_FireRed:land_mons'),t=structuredClone(r.table);t.encounter_rate=22;t.mons[10]={min_level:8,max_level:9,species:'SPECIES_EEVEE'};
  assert.deepEqual(r.weights,[20,20,10,10,10,10,5,5,4,4,1,1]);assert.equal(r.weightsAvailable,false);
  assert.throws(()=>w.snapshotSourceWildEdit(c,r.map,r.label,r.field,t,[20,20,10,10,10,10,5,5,4,4,2,0]),/complete reviewed engine/);
  const e=w.snapshotSourceWildEdit(c,r.map,r.label,r.field,t),out=w.applySourceWildEdits(f.files,f.files,{sourceWildEdits:[e]});
  const doc=JSON.parse(sourceText(out.files.get(WILD_SOURCE_PATH))),original=f.doc;assert.deepEqual(doc.wild_encounter_groups[0].encounters[0].land_mons,t);
  assert.deepEqual(doc.wild_encounter_groups[0].encounters.slice(1),original.wild_encounter_groups[0].encounters.slice(1));
  assert.deepEqual(doc.wild_encounter_groups[1],original.wild_encounter_groups[1]);
  for(const [p,b]of f.files)if(p!==WILD_SOURCE_PATH)assert.deepEqual(out.files.get(p),b);
  assert.deepEqual(w.sourceWildCatalogue(out.files).records.get(r.key).table,t);
  const bad=structuredClone(t);bad.mons[0].species='SPECIES_ZORUA';assert.throws(()=>w.snapshotSourceWildEdit(c,r.map,r.label,r.field,bad),/enabled canonical/);
  assert.throws(()=>w.applySourceWildEdits(out.files,out.files,{sourceWildEdits:[e]}),/Original encounter table changed/);
  const drift=new Map(f.files);drift.set('src/wild_encounter.c',sourceBytes('drift'));assert.equal(w.sourceWildSupported(drift),false);assert.throws(()=>w.applySourceWildEdits(f.files,drift,{sourceWildEdits:[e]}),/Another source edit changed/);
  const changed=structuredClone(f.doc);changed.wild_encounter_groups[0].encounters[0].base_label='changed_FireRed';const topology=new Map(f.files);topology.set(WILD_SOURCE_PATH,sourceBytes(JSON.stringify(changed)));assert.throws(()=>w.sourceWildCatalogue(topology),/identities differ/);
  const p=c.records.get('MAP_PALLET_TOWN:sPalletTown_FireRed:land_mons'),pt=structuredClone(p.table);assert.equal(p.palletSpecial,true);assert.equal(p.weights[0],100);pt.encounter_rate=2;
  const pe=w.snapshotSourceWildEdit(c,p.map,p.label,p.field,pt),po=w.applySourceWildEdits(f.files,f.files,{sourceWildEdits:[pe]});
  assert.equal(w.sourceWildCatalogue(po.files).records.get(p.key).table.encounter_rate,2);
  pt.mons[1].species='SPECIES_EEVEE';assert.throws(()=>w.snapshotSourceWildEdit(c,p.map,p.label,p.field,pt),/Special Pallet/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
const exact=process.env.PB_YELLOW_WILD_SOURCE;
test('exact private Yellow source: active Route17, native Python and reviewed JS header agree; donor tables unchanged',{skip:!exact},()=>{
 const files=new Map([...Object.keys(YELLOW_WILD_PROFILE_FILES),WILD_SOURCE_PATH].map(p=>[p,new Uint8Array(fs.readFileSync(path.join(exact,p)))])),c=sourceWildCatalogue(files);
 assert.equal(c.profile,'yellow');assert.equal(c.records.size,771);assert.equal(c.unsupported.length,150);assert.equal(c.inactive.length,256);assert.equal(c.species.length,582);
 const r=c.records.get('MAP_ROUTE17:sRoute17_FireRed:land_mons'),t=structuredClone(r.table);t.mons[10]={min_level:25,max_level:27,species:'SPECIES_EEVEE'};const e=snapshotSourceWildEdit(c,r.map,r.label,r.field,t),out=applySourceWildEdits(files,files,{sourceWildEdits:[e]});
 assert.deepEqual(sourceWildCatalogue(out.files).records.get(r.key).table,t);
 const original=JSON.parse(sourceText(files.get(WILD_SOURCE_PATH))),updated=JSON.parse(sourceText(out.files.get(WILD_SOURCE_PATH)));
 for(const [i,g]of original.wild_encounter_groups.entries())for(const [j,row]of g.encounters.entries())if(i||j!==r.index)assert.deepEqual(updated.wild_encounter_groups[i].encounters[j],row);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-yellow-native-'));
 try{for(const p of ['tools/wild_encounters/wild_encounters_to_header.py','include/config/overworld.h','include/constants/rtc.h',WILD_SOURCE_PATH]){const dest=path.join(tmp,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,out.files.get(p));}
  execFileSync('python3',['tools/wild_encounters/wild_encounters_to_header.py'],{cwd:tmp});const native=fs.readFileSync(path.join(tmp,'src/data/wild_encounters.h'),'utf8');
  assert.equal(native,wildEncountersHeader(sourceText(out.files.get(WILD_SOURCE_PATH)),sourceText(files.get('include/config/overworld.h')),sourceText(files.get('include/constants/rtc.h')),{yellow:true}));
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
