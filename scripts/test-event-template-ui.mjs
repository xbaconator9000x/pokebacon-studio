import {session,assert,newProject} from './qa-harness.mjs';import {eventWorkshop} from '../dist/event-ui.js';
const s=await session({},true),{$,w}=s;globalThis.document=w.document;const project=newProject('Templates');let submit;const errors=[];
const game={context:async()=>({reader:{maps:[]},scriptProfile:{engine:'frlg'},data:{items:[]}}),choice:(id,label,kind,value)=>'<input id="'+id+'" value="'+value+'">',parseChoice:id=>+$('#'+id).value};
const api={project:()=>project,map:()=>project.maps[0],esc:String,game:()=>game,modal(t,h,fn){$('#dialogBody').innerHTML=h;submit=fn;},mode(){},close(){},toast(){},error:e=>errors.push(e),change:fn=>fn(),refresh(){},loadMap(){}};
const ui=eventWorkshop(api);
for(const [id,x,kind] of [['pickup',2,'visible'],['hiddenItem',3,'hidden']]){
 ui.open();await $('[data-event-recipe="'+id+'"]').onclick();ui.tap(x,2);await new Promise(r=>setTimeout(r,0));
 assert.equal($('#pickupKind').value,kind);$('#pickupName').value='Bottle Cap';$('#pickupQuantity').value='2';await submit();
 const saved=JSON.parse(JSON.stringify(project.maps[0].markers.at(-1)));assert.equal(saved.runtime.action,'pickup');assert.equal(saved.runtime.pickup.kind,kind);assert.equal(saved.runtime.pickup.quantity,2);assert.equal(saved.runtime.pickup.item.name,'Bottle Cap');assert.equal(saved.runtime.onceFlag,undefined);
 await ui.edit(saved);assert.equal($('#pickupName').value,'Bottle Cap');assert.equal($('#pickupKind').value,kind);
}
for(const [id,x] of [['lockedDoor',4],['tollPassage',5]]){
 ui.open();await $('[data-event-recipe="'+id+'"]').onclick();ui.tap(x,2);await new Promise(r=>setTimeout(r,0));await assert.rejects(submit(),/destination/);assert.equal(project.maps[0].markers.length,id==='lockedDoor'?2:3);await $('[data-event-target]').onclick();await submit();ui.tap(6,6);await new Promise(r=>setTimeout(r,0));await submit();
 const saved=JSON.parse(JSON.stringify(project.maps[0].markers.at(-1)));await ui.edit(saved);assert.equal($('#eventName').value,saved.title);assert.deepEqual(saved.runtime.steps.at(-1).to,{mapId:project.maps[0].id,x:6,y:6});assert.deepEqual(errors,[]);
}
await s.close();console.log('PASS offline pickup, hidden item, locked door and toll templates → placement → destination validation → save/reopen.');
