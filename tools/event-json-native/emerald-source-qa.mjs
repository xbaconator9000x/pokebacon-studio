import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {GbaMaps} from '../../dist/rom.js';import {importRomMaps} from '../../dist/rom-import.js';import {buildRom} from '../../dist/rom-writer.js';import {importEventJSON} from '../../dist/event-json.js';import {validateProject} from '../../dist/model.js';import {planSave,savedProjectKeys,assembleSavedProject} from '../../dist/project-store.js';
const dir=process.env.PB_EVENT_OUT,path=process.env.PB_EVENT_ROM,raw=new Uint8Array(fs.readFileSync(path)),sourceId=createHash('sha256').update(raw).digest('hex');
assert.equal(sourceId,'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af');
const reader=await new GbaMaps(raw).discover(),native=reader.byKey('1.0'),atlas=reader.atlas(native);
const p=(await importRomMaps(null,reader,['1.0'],{sourceId,includeEvents:true,encodeAtlas:async()=>'data:image/png;base64,AAAA'})).project;
const n=importEventJSON(p,fs.readFileSync(new URL('./emerald-fixture.json',import.meta.url),'utf8'),{mapId:p.maps[0].id,x:7,y:5});validateProject(p);
const plan=planSave(p),parts=new Map(plan.parts.map(p=>[p.id,structuredClone(p.value)])),project=assembleSavedProject(plan.header,savedProjectKeys(plan.header).map(k=>parts.get(k)));
assert.equal(project.maps[0].markers.find(m=>m.id===n.id).runtime.steps[0].type,'if');
const renderMap=async m=>{const planes=atlas.layers.map(src=>{const data=new Uint8ClampedArray(m.width*m.height*1024),width=m.width*16,height=m.height*16;for(let i=0;i<m.layers.ground.length;i++){const t=m.layers.ground[i];for(let y=0;y<16;y++)data.set(src.subarray(((t.sy+y)*atlas.width+t.sx)*4,((t.sy+y)*atlas.width+t.sx+16)*4),((Math.floor(i/m.width)*16+y)*width+i%m.width*16)*4);}return{width,height,data};});return{lower:planes[0],upper:planes[1],baseIds:m.layers.ground.map(t=>t.sy/16*16+t.sx/16)};};
const result=await buildRom(project,reader,{sourceId,renderMap});
const out=await new GbaMaps(result.bytes).discover(),actual=out.byKey('1.0'),old=reader.events(native),events=out.events(actual);
assert.deepEqual(Array.from(out.blocks(actual)),Array.from(reader.blocks(native)));assert.equal(events.signs.length,old.signs.length+1);const sign=events.signs.find(e=>e.x===7&&e.y===5);assert.ok(sign&&sign.script>0);for(let i=0;i<old.signs.length;i++){assert.deepEqual({...events.signs[i],address:old.signs[i].address},old.signs[i]);}
assert.deepEqual(reader.bytes,raw);fs.writeFileSync(dir+'/ee-event-json-private.gba',result.bytes);
fs.writeFileSync(dir+'/event-native-receipt.json',JSON.stringify({sourceId,questToken:project.questToken,questFlags:project.questFlags,newSign:sign,originalSigns:old.signs,allocations:result.allocations,romIntegrity:result.romIntegrity,outputSHA:createHash('sha256').update(result.bytes).digest('hex')},null,2));
console.log('PASS real imported map → portable event JSON → save/reopen project → production native ROM build; original map blocks and native signs unchanged; '+JSON.stringify(sign));
