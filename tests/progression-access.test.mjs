import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import{emptyProgressionAccess,validateProgressionAccess,evaluateProgressionAccess,assertNoProgressionAccessInBinary,progressionIssues}from '../dist/progression-access.js';
import{YELLOW_ACCESS_FILES,inspectNativeProgressionAccess,reviewNativeProgressionAccess,applyNativeProgressionAccess,renderNativeProgressionPolicy}from '../dist/source-progression-access.js';
import{captureEdit,finishEdit,applyEdit}from '../dist/edit-history.js';
const ref='FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE',sapphire='FLAG_PY_FRLG_RECOVERED_SAPPHIRE';
const cond=(id,ref,expected=true)=>({id,name:id,kind:'nativeFlag',ref,expected});
const group=(id,refs)=>({id,name:id,members:refs.map(ref=>({kind:'nativeMap',ref}))});
const gate=(id,groupId,conditionIds,kind='mapEntry')=>({id,name:id,enabled:true,kind,groupId,conditionIds});
const map=ref=>({kind:'nativeMap',ref}),house='MAP_PEWTER_CITY_HOUSE2';
test('portable conditions and overlapping map groups preview independent set and clear state',()=>{
 const p={progressionAccess:{version:1,conditions:[cond('warehouse',ref),cond('sapphire',sapphire,false)],groups:[group('home',[house]),group('region',[house,'MAP_OTHER'])],gates:[gate('first','home',['warehouse']),gate('second','region',['sapphire']),gate('door','home',['sapphire'],'warp')]}};
 validateProgressionAccess(p);
 assert.equal(evaluateProgressionAccess(p,map(house),{}).status,'unknown');
 assert.equal(evaluateProgressionAccess(p,map(house),{['nativeFlag:'+ref]:true,['nativeFlag:'+sapphire]:false}).status,'allowed');
 assert.equal(evaluateProgressionAccess(p,map(house),{['nativeFlag:'+ref]:false,['nativeFlag:'+sapphire]:false}).status,'blocked');
 assert.equal(evaluateProgressionAccess(p,map('MAP_OTHER'),{['nativeFlag:'+sapphire]:false}).status,'allowed');
 assert.equal(evaluateProgressionAccess(p,map(house),{['nativeFlag:'+sapphire]:true},'warp').status,'blocked');
 assert.throws(()=>assertNoProgressionAccessInBinary(p),/reviewed native source/);
 const copy=JSON.parse(JSON.stringify(p));validateProgressionAccess(copy);assert.deepEqual(copy,p);
 p.progressionAccess.gates[0].conditionIds=['absent'];assert.throws(()=>validateProgressionAccess(p),/existing conditions/);
});
test('whole-project history stores exact progression records and undo removes new state',()=>{
 const p={maps:[],assets:[]};const before=captureEdit(p);p.progressionAccess=emptyProgressionAccess();p.progressionAccess.conditions.push(cond('warehouse',ref));let e=finishEdit(p,before);assert(e);applyEdit(p,e);assert.equal(p.progressionAccess,undefined);applyEdit(p,e,true);assert.equal(p.progressionAccess.conditions[0].ref,ref);
});
test('rendered native policy keeps independent region and room rules, only approved flag names',()=>{
 const policy={version:1,allLater:[sapphire],maps:[{map:house,flags:[ref]}]},header=renderNativeProgressionPolicy(policy);
 assert(header.includes('PikaYellowLaterMap(id) && !(FlagGet('+sapphire+'))'));
 assert(header.includes('case '+house+': return FlagGet('+ref+');'));
 assert(header.includes('default: return 1;'));
 assert.throws(()=>renderNativeProgressionPolicy({version:1,allLater:['FLAG_UNKNOWN'],maps:[]}),/Unknown native region flag/);
 assert.throws(()=>renderNativeProgressionPolicy({version:1,allLater:[],maps:[{map:'MAP_INVALID;break;',flags:[ref]}]}),/Invalid native map rule/);
});
test('unattached native export fails closed',()=>{
 const p={progressionAccess:{version:1,conditions:[cond('warehouse',ref)],groups:[group('home',[house])],gates:[gate('first','home',['warehouse'])]}};
 assert.throws(()=>applyNativeProgressionAccess(new Map(),new Map(),p),/native review/);
 assert.throws(()=>inspectNativeProgressionAccess(new Map()),/Missing source file/);
 p.progressionAccess.gates[0].enabled=false;assert.equal(applyNativeProgressionAccess(new Map(),new Map(),p).report,null);
});
test('exact private reviewed native source: independent optional interior and later gates, reattach, remove', {skip:!process.env.PB_PROGRESSION_SOURCE},()=>{
 const base=process.env.PB_PROGRESSION_SOURCE,files=new Map(),add=p=>{if(fs.existsSync(path.join(base,p)))files.set(p,new Uint8Array(fs.readFileSync(path.join(base,p))))};
 for(const p of Object.keys(YELLOW_ACCESS_FILES))add(p);
 for(const dir of ['data/maps','data/pikayellow/maps'])if(fs.existsSync(path.join(base,dir)))for(const d of fs.readdirSync(path.join(base,dir))){add(dir+'/'+d+'/map.json');add(dir+'/'+d+'/scripts.inc');}
 const c=inspectNativeProgressionAccess(files);assert.equal(c.early.length,420);assert.equal(c.later.length,561);assert.equal(c.liveCross.length,0);assert(c.maps.find(x=>x.id===house)?.eligible);
 let p={progressionAccess:{version:1,conditions:[cond('warehouse',ref),cond('sapphire',sapphire)],groups:[group('home',[house]),group('later',c.later)],gates:[gate('first','home',['warehouse']),gate('second','later',['sapphire'])]}};
 p.progressionAccess.review=reviewNativeProgressionAccess(files,p,c);
 const out=applyNativeProgressionAccess(files,files,p);assert(out.report.changed);assert.deepEqual(out.report.policy,{version:1,allLater:[sapphire],maps:[{map:house,flags:[ref]}]});
 assert.equal([...out.files].filter(([k,b])=>!files.has(k)||!Buffer.from(files.get(k)).equals(Buffer.from(b))).length,3);
 const rc=inspectNativeProgressionAccess(out.files);assert.deepEqual(rc.policy,out.report.policy);assert.equal(applyNativeProgressionAccess(out.files,out.files,p).report.changed,false);
 p.progressionAccess.conditions[0].expected=false;assert.throws(()=>reviewNativeProgressionAccess(files,p,c),/SET state/);p.progressionAccess.conditions[0].expected=true;
 p.progressionAccess.groups[0].members=[map('MAP_PALLET_TOWN_PLAYERS_HOUSE_2F')];assert.throws(()=>reviewNativeProgressionAccess(files,p,c),/optional interior/);
 p.progressionAccess.gates=[];p.progressionAccess.review=reviewNativeProgressionAccess(out.files,p,rc);const removed=applyNativeProgressionAccess(out.files,out.files,p);assert.equal(removed.files.size,files.size);for(const [k,b]of files)assert.deepEqual(removed.files.get(k),b,k);
});