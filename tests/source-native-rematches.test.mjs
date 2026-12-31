import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceRematchCatalog,sourceRematchVariants} from '../dist/source-rematch-catalog.js';
import {rematchRegistryText,validateNativeRematchSettings,sourceNativeRematchSupported,queueNativeRematches} from '../dist/source-native-rematches.js';
const B=s=>new TextEncoder().encode(s);
const base='TRAINER_PY_FRLG_TEST',stage=base+'_2',map='MAP_ROUTE_TEST';
function fixture(){return new Map(Object.entries({
'include/constants/pikayellow_campaign.h':'#define PY_TRAINER_COUNT 1488\n#define '+base+' 875\n#define '+stage+' 1378\n',
'include/pikayellow_map_gate.h':'static inline int PikaYellowEarlyMap(unsigned id) { switch(id) {case '+map+': return 1;}}\nstatic inline int PikaYellowMapAllowed',
'src/data/trainers_pikayellow.party':[base,stage].map((x,i)=>'=== '+x+' ===\nName: Sample\nClass: CLASS_SAMPLE\nPic: PIC_SAMPLE\nDouble Battle: No\n\nSpecies: SPECIES_SAMPLE\nLevel: '+(15+i*7)+'\n').join('\n'),
'src/data/trainers_pikayellow.h':[base,stage].map(x=>'[DIFFICULTY_NORMAL]['+x+'] =\n').join(''),
'data/pikayellow/scripts/trainers_frlg.inc':'Sample::\n\ttrainerbattle_single '+base+', Intro, Defeat\n\tspecialvar VAR_RESULT, ShouldTryRematchBattle\n\tgoto_if_eq VAR_RESULT, TRUE, Rematch\n\tend\nRematch::\n\ttrainerbattle_rematch '+base+', Intro, Defeat\n\tend\n',
'data/maps/RouteTest_Frlg/map.json':JSON.stringify({id:map,object_events:[{trainer_type:'TRAINER_TYPE_NORMAL',script:'Sample',x:2,y:3}]})
}).map(([k,v])=>[k,B(v)]));}
test('reviewed rematch identity comes from distinct script-bound native normal rows',()=>{let f=fixture(),r=sourceRematchCatalog(f);assert.equal(r.length,1);assert.equal(r[0].base,base);assert.deepEqual(r[0].stages,[{id:stage,numeric:1378,levels:[22]}]);assert.deepEqual([...sourceRematchVariants(f)],[stage]);});
test('missing native map phase and independently fought stage are rejected',()=>{let f=fixture();f.set('data/maps/Other/scripts.inc',B('Other::\n\ttrainerbattle_single '+stage+', Intro, Defeat\n'));assert.deepEqual(sourceRematchCatalog(f),[]);f=fixture();f.delete('include/pikayellow_map_gate.h');assert.deepEqual(sourceRematchCatalog(f),[]);});
test('duplicate object and missing normal record reject',()=>{let f=fixture();f.set('data/maps/Other_Frlg/map.json',f.get('data/maps/RouteTest_Frlg/map.json'));assert.deepEqual(sourceRematchCatalog(f),[]);f=fixture();f.delete('src/data/trainers_pikayellow.h');assert.deepEqual(sourceRematchCatalog(f),[]);});
const row={base,map,stages:[{id:stage,badges:3}]};const q={version:1,before:'none',entries:[row]};
test('registry serializes a stage index separately from badge thresholds, refuses duplicates and declining gates',()=>{assert.match(rematchRegistryText([row]),/1378|TRAINER_PY_FRLG_TEST_2/);assert.match(rematchRegistryText([row]),/3, 0, 0, 0/);assert.doesNotThrow(()=>validateNativeRematchSettings({sourceNativeRematches:q}));assert.throws(()=>rematchRegistryText([row,row]),/duplicate/);assert.throws(()=>rematchRegistryText([{...row,stages:[...row.stages,{id:base+'_3',badges:2}]}]),/decreasing/);});
test('unreviewed source cannot queue or patch runtime',()=>{const f=fixture();assert.equal(sourceNativeRematchSupported(f,'pokeemerald'),false);assert.throws(()=>queueNativeRematches(f,'pokeemerald',[row]),/not reviewed/);});
