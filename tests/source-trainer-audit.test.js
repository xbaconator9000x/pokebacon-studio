import test from 'node:test';import assert from 'node:assert/strict';
import {trainerAuditFixture} from '../scripts/synthetic-trainer-audit-source.mjs';
import {inspectTrainerAudit,sourceTrainerAuditAvailable} from '../dist/source-trainer-audit.js';
import {sourceToolGroups} from '../dist/source-tool-navigation.js';
import {rematchRegistryText} from '../dist/source-native-rematches.js';
import {sourceText,sourceBytes} from '../dist/source-archive.js';
const get=(v,id)=>v.rows.find(x=>x.id===id),avery='TRAINER_AUDIT_AVERY_HNS',tori='TRAINER_PY_FRLG_AUDIT_TORI';
test('source audit preserves native Normal/Hard rows independently from disabled runtime and splits phone from ordinary candidate stages',()=>{
 const f=trainerAuditFixture(),before=new Map([...f].map(([p,b])=>[p,Buffer.from(b)])),v=inspectTrainerAudit(f,'pokeemerald');
 assert.equal(v.summary.records,5);assert.equal(v.summary.normal,5);assert.equal(v.summary.hard,2);assert.equal(v.summary.phone,1);assert.equal(v.summary.vsCandidates,1);assert.equal(v.difficulty.enabled,false);assert.equal(v.difficulty.fallback,true);
 const a=get(v,avery),t=get(v,tori);
 assert.equal(a.numeric,7);assert.equal(a.normal.members[0].level,7);assert.equal(a.hard.members[0].level,9);assert.equal(a.region,'Johto');assert.equal(a.phone.status,'configured');assert.equal(a.phone.contact.registration[0].label,'AuditRegisterAvery');assert.equal(a.phone.stages[0].hard.status,'pending');assert.equal(a.phone.stages[0].normal.members[0].level,18);assert.equal(a.phone.stages[1].repeatsEarlier,true);assert.equal(a.vs.status,'unverified');assert.equal(a.champion.normal.status,'pending');assert.equal(a.champion.hard.status,'pending');
 assert.equal(t.region,'Early Kanto / Sevii');assert.equal(t.hard.status,'pending');assert.equal(t.phone.status,'not applicable');assert.equal(t.vs.status,'pending');assert.equal(t.vs.stages[0].hard.members[0].level,28);assert.equal(t.champion.normal.status,'not applicable');
 const stage=get(v,'TRAINER_AUDIT_AVERY_2_HNS');assert.equal(stage.role,'Rematch stage record');assert.equal(stage.region,'Johto');assert.deepEqual(stage.parents,[avery]);assert.equal(get(v,'TRAINER_AUDIT_LATER_HNS').region,'Later Kanto');
 for(const [p,b]of before)assert.deepEqual(Buffer.from(f.get(p)),b,p);
});
test('source/generator mismatch never counts as configured, and unsupported/missing evidence fails closed',()=>{
 const f=trainerAuditFixture(),p='src/data/trainers_pikayellow.party';f.set(p,sourceBytes(sourceText(f.get(p)).replace('Practicefox\nLevel: 7','Testfish\nLevel: 7')));
 assert.equal(get(inspectTrainerAudit(f,'pokeemerald'),avery).normal.status,'unverified');
 f.delete('src/match_call.c');const v=inspectTrainerAudit(f,'pokeemerald');assert.equal(get(v,avery).phone.status,'unverified');assert.equal(get(v,tori).phone.status,'unverified');assert.equal(get(v,tori).hard.status,'pending');
 assert.equal(sourceTrainerAuditAvailable(f,'pokefirered'),false);assert.equal(inspectTrainerAudit(new Map(),'pokeemerald'),null);
});
test('authored VS Seeker gate remains visible without claiming unreviewed native runtime',()=>{
 const f=trainerAuditFixture(),p='src/data/pikayellow_rematch_registry.inc';
 f.set(p,sourceBytes(rematchRegistryText([{base:tori,map:'MAP_AUDIT_KANTO',stages:[{id:tori+'_2',badges:3}]}])));
 let v=inspectTrainerAudit(f,'pokeemerald'),r=get(v,tori);assert.equal(r.vs.status,'unverified');assert.equal(r.vs.stages[0].badgeGate,3);assert.equal(r.vs.stages[0].hard.members[0].level,28);assert.equal(v.summary.vs,0);
 f.set(p,sourceBytes('broken registry'));v=inspectTrainerAudit(f,'pokeemerald');assert.match(v.warnings.join(' '),/malformed/);assert.notEqual(get(v,tori).vs.status,'configured');
});
test('source-only rows and native region template retain explicit unverified coverage',()=>{
 const f=trainerAuditFixture(),p='include/constants/region_map_sections.h',t=sourceText(f.get(p));f.delete(p);f.set('src/data/region_map/region_map_sections.constants.json.txt',sourceBytes(t+'\n## for map_section in hns_map_sections\n'));f.set('src/data/region_map/region_map_sections.json',sourceBytes(JSON.stringify({hns_map_sections:['MAPSEC_ROUTE_11','MAPSEC_ROUTE_30','MAPSEC_WHIRL_ISLANDS'].map(id=>({id}))})));f.delete('src/data/trainers_pikayellow.h');const v=inspectTrainerAudit(f,'pokeemerald');assert.equal(v.summary.normal,0);assert.equal(v.summary.records,5);assert.equal(get(v,avery).normal.status,'unverified');assert.equal(get(v,avery).normal.members[0].level,7);assert.equal(get(v,avery).region,'Johto');assert.match(v.warnings.join(' '),/Generated trainer table is absent/);
});
test('trainer audit is discoverable from source tool search',()=>{
 const rows=sourceToolGroups([['sourceTrainerAudit','Trainer coverage']],[],'Hard').flatMap(g=>g.items);assert.equal(rows[0].id,'sourceTrainerAudit');
});
