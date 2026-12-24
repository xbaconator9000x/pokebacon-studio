import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,newMap,validateProject} from '../dist/model.js';
import {eventSource} from '../dist/event-model.js';
import {sceneIssues} from '../dist/authoring-model.js';
import {exportEventJSON,importEventJSON,planEventImport,parseEventJSON} from '../dist/event-json.js';
const pack=(r,flags=[])=>JSON.stringify({format:'pokebacon-event',version:1,event:{title:'The parcel',runtime:r},flags});
const sequence=(steps,options={})=>({action:'sequence',trigger:'interact',steps,...options});
const scene=(steps,options={})=>({action:'scene',trigger:'interact',repeat:'once',steps,...options});
const q={id:'parcel',name:'Parcel delivered'};
const loc=p=>({mapId:p.maps[0].id,x:1,y:2});
function reject(p,source,location,regex){const before=JSON.stringify(p);assert.throws(()=>importEventJSON(p,source,location),regex);assert.equal(JSON.stringify(p),before);}
test('sequence imports, explicitly resolves flag, generates independent completion, round-trips and exports declarative source',()=>{
 const p=newProject(),location=loc(p),source=pack(sequence([{type:'say',text:'Hello there!'},{type:'condition',kind:'quest',questId:'parcel',value:false},{type:'move',actor:'player',direction:'right',distance:2},{type:'item',operation:'give',itemId:13,quantity:1,notify:true},{type:'quest',questId:'parcel',value:true},{type:'money',operation:'give',amount:10}],{once:true}),[q]);
 const original=JSON.stringify(p),preview=planEventImport(p,source,location);assert.equal(JSON.stringify(p),original);assert.deepEqual(preview.created,[q.name]);
 const n=importEventJSON(p,source,location),flag=p.questFlags.find(f=>f.name===q.name);assert.equal(n.runtime.steps[1].questId,flag.id);assert.equal(n.runtime.steps[4].questId,flag.id);assert.notEqual(n.runtime.onceFlag,flag.id);
 const exported=exportEventJSON(p,p.maps[0],n),out=parseEventJSON(exported);assert.equal(out.event.runtime.once,true);assert.equal(out.event.runtime.onceFlag,undefined);assert.equal(out.flags[0].name,q.name);
 const second=importEventJSON(p,exported,{...location,x:3});assert.notEqual(n.id,second.id);assert.notEqual(n.runtime.onceFlag,second.runtime.onceFlag);assert.deepEqual(n.runtime.steps,second.runtime.steps);assert.equal(p.questFlags.length,3);validateProject(p);
 const other=newProject(),third=importEventJSON(other,exported,loc(other));assert.equal(other.questFlags.length,2);assert.notEqual(third.runtime.steps[1].questId,flag.id);assert.equal(third.runtime.steps[1].questId,third.runtime.steps[4].questId);validateProject(other);
 // Simple imported dialogue and movement reach the existing native compiler.
 const basic=importEventJSON(other,pack(sequence([{type:'say',text:'Hello there'},{type:'move',actor:'player',direction:'down',distance:2}])),{...loc(other),x:4});assert.match(eventSource(basic),/applymovement 255 @move1/);assert.match(eventSource(basic),/walk_down\nwalk_down\nstep_end/);
});
test('visual scene nested branch and pages reimport without sharing IDs or save bits',()=>{
 const p=newProject(),source=pack(scene([],{pages:[{id:'p1',name:'Page 1',conditions:[],steps:[{id:'a',type:'if',conditions:[{kind:'flag',flagId:'parcel',value:false}],then:[{id:'b',type:'choice',text:'Help?',yes:[{type:'flag',flagId:'parcel',value:true},{type:'item',itemId:13,quantity:2,operation:'give'}],no:[{type:'say',text:'Perhaps later.'}]}],else:[{type:'say',text:'Done!'}]}]}],repeatSteps:[{type:'say',text:'Finished.'}]}),[q]);
 const n=importEventJSON(p,source,loc(p)),flags=p.questFlags.length;
 const p2=newProject(),source2=exportEventJSON(p,p.maps[0],n),second=importEventJSON(p2,source2,loc(p2));
 assert.equal(n.runtime.pages.length,1);assert.notEqual(second.runtime.pages[0].id,n.runtime.pages[0].id);assert.notEqual(second.runtime.pages[0].steps[0].id,n.runtime.pages[0].steps[0].id);assert.notEqual(second.runtime.completionFlag,n.runtime.completionFlag);assert.equal(p2.questFlags.length,flags);assert.deepEqual(sceneIssues(second,p2,p2.maps[0],{native:true}),[]);validateProject(p2);
});
test('map destinations can use unique name or exact existing ID; unknown and ambiguous maps fail',()=>{
 const p=newProject(),m=newMap('Johto');p.maps.push(m);
 const source=pack(sequence([{type:'warp',to:{mapId:{name:'Johto'},x:2,y:3}}]));
 const n=importEventJSON(p,source,loc(p));assert.equal(n.runtime.steps[0].to.mapId,m.id);
 p.maps.push(newMap('Johto'));reject(p,source,{...loc(p),x:4},/unique existing map/);
});
test('malformed, foreign, native and unsafe field injection never changes existing project',()=>{
 const p=newProject();const at=loc(p);
 for(const [r,re] of [
  [sequence([{type:'say',text:'Hello',address:123}]),/unsupported field/],
  [sequence([{type:'move',actor:'npc',direction:'up',distance:1}]),/unsupported/],
  [sequence([{type:'item',operation:'give',itemId:'13',quantity:1}]),/integer/],
  [sequence([{type:'quest',questId:'missing',value:true}]),/existing named flag/],
  [scene([{type:'nativeFlag',nativeFlagId:512,value:true}]),/ROM-specific/],
  [scene([{type:'battle',trainerId:1,nativeLocalId:42}]),/unsupported field/],
  [scene([{type:'item',operation:'give',itemId:13,quantity:-3}]),/integer/],
  [scene([{type:'path',actorId:'player',points:[{x:1,y:2},{x:999,y:2}],speed:'walk'}]),/integer/],
  [scene([{type:'if',conditions:[{kind:'money',amount:-1}],then:[],else:[]}]),/integer/],
  [sequence([{type:'say',text:'Hi'}],{onceFlag:'x'}),/unsupported field/],
  [scene([{type:'say',text:'Hi'}],{completionFlag:'x'}),/unsupported field/],
  [sequence([{type:'say',text:'Hi'}],{trigger:'step',blocksMovement:true}),/block movement/]
 ]) reject(p,pack(r),at,re);
 reject(p,'no json',at,/malformed/);reject(p,'{"format":"other","version":1,"event":{}}',at,/version 1/);
 reject(p,'{"format":"pokebacon-event","version":1,"event":{"title":"Hi","runtime":{},"__proto__":{}}}',at,/unsupported field/);
 const n=importEventJSON(p,pack(sequence([{type:'say',text:'Hello'}])),at);reject(p,pack(sequence([{type:'say',text:'Again'}])),at,/already has a marker/);assert.equal(p.maps[0].markers[0],n);
 const full=newProject();full.questFlags=[{id:'q',name:'used',slot:1023}];full.questToken=3;reject(full,pack(sequence([{type:'say',text:'Hi'}],{once:true})),loc(full),/used all/);
});
test('legacy dialogue without trigger exports as a portable A interaction',()=>{
 const p=newProject(),m=p.maps[0],n={id:'old',title:'Sign',x:1,y:2,runtime:{action:'dialogue',text:'Welcome',blocksMovement:true}};
 const out=exportEventJSON(p,m,n);const added=importEventJSON(p,out,loc(p));assert.equal(added.runtime.action,'sequence');assert.equal(added.runtime.trigger,'interact');assert.equal(added.runtime.steps[0].text,'Welcome');
});

test('mobile Events rail exposes a direct event manager entry',async()=>{const {SUBTOOLS}=await import('../dist/toolbar-ui.js');assert.ok(SUBTOOLS.event.some(([id])=>id==='eventManager'));const fs=await import('node:fs');assert.match(fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),/if\(id==='eventManager'\)\{eventsUI\.open\(\);return;\}/);});
