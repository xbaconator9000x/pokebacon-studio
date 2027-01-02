import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,newMap} from '../dist/model.js';
import {validatePortablePickup,pickupSequence,previewPickup} from '../dist/portable-pickup.js';
import {validateEvent,eventSource} from '../dist/event-model.js';
import {exportEventJSON,importEventJSON} from '../dist/event-json.js';
const pickup=(kind='visible')=>({action:'pickup',trigger:'interact',enabled:true,blocksMovement:false,itemAppearance:kind,pickup:{version:1,kind,item:{name:'Bottle Cap',symbol:'ITEM_BOTTLE_CAP'},quantity:2,pre:[],post:[]}});
test('offline pickup semantic round trip: no ROM, numeric ID or named flag; native compile refuses',()=>{
 const p=newProject('Offline pickup'),m=newMap('Practice',8,8);p.maps=[m];const n={id:'pickup1',title:'Bottle Cap',kind:'event',x:2,y:2,text:'',runtime:pickup()};m.markers.push(n);
 assert.doesNotThrow(()=>validateEvent(n,p,m));
 assert.throws(()=>eventSource(n),/matching source/);
 const exported=exportEventJSON(p,m,n);
 const copy=importEventJSON(p,exported,{mapId:m.id,x:3,y:3});
 assert.deepEqual(copy.runtime,n.runtime);
 assert.equal(copy.runtime.pickup.quantity,2);
 assert.equal(copy.runtime.onceFlag,undefined);
 n.runtime.pickup.binding={map:'TestMap',flag:'FLAG_PB_NATIVE_ITEM_F40'};
 assert.equal(JSON.parse(exportEventJSON(p,m,n)).event.runtime.pickup.binding,undefined);
 const invalid=pickup();invalid.pickup.item.id=123;assert.throws(()=>validatePortablePickup(invalid),/semantic/);
 const hidden=pickup('hidden');hidden.pickup.pre=['Extra'];assert.throws(()=>validatePortablePickup(hidden),/visible/);
});
test('pickup preview full-bag and already-collected leave inventory intact; normal sequence has flag after success',()=>{
 const p=pickup().pickup,b=new Map([['OTHER',1]]),full=previewPickup(p,b,{slotLimit:1});assert.equal(full.ok,false);assert.equal(full.next,b);
 const good=previewPickup(p,b,{slotLimit:2});assert.equal(good.next.get('ITEM_BOTTLE_CAP'),2);assert.equal(b.size,1);
 assert.equal(previewPickup(p,good.next,{collected:true}).next,good.next);
 assert.match(pickupSequence(p).join('\n'),/fanfare/);assert.match(pickupSequence(p).join('\n'),/success only/);
});
