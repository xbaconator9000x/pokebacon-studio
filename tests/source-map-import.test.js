import test from 'node:test';
import assert from 'node:assert/strict';
import {listSourceMaps,importSourceMaps} from '../dist/source-map-import.js';
import {newProject} from '../dist/model.js';
// Stub reader so no game files are needed. blocks: metatile | collision<<10 | elevation<<12.
const tile=n=>{const a=new Uint8ClampedArray(16*16*4);a.fill(n);return a;};
const io={
 names:()=>['Beta','Alpha','Gamma'],
 view:(f,name)=>{if(name==='Gamma')throw Error('Unsupported map size.');return{name,width:3,height:2,primaryTileset:'P',secondaryTileset:name==='Alpha'?'S1':'S1',blocks:[5,5|(1<<10),70,70|(3<<12),5,5]};},
 artwork:async(f,first,ids)=>new Map(ids.filter(i=>i!==70).map(i=>[i,tile(i)]))
};
test('lists source maps in order',()=>assert.deepEqual(listSourceMaps(new Map(),io),['Alpha','Beta','Gamma']));
test('imports maps with tiles, walk rules and one atlas per tileset pair',async()=>{
 const p=newProject(),r=await importSourceMaps(p,new Map(),['Alpha','Beta','Gamma'],{io,encodeAtlas:async a=>a});
 assert.equal(r.maps.length,2);assert.equal(r.failed.length,1);assert.equal(r.failed[0].name,'Gamma');assert.equal(r.assets.length,1);
 const m=r.maps[0];assert.equal(m.width,3);assert.equal(m.layers.ground[0].sx,5*16);assert.equal(m.layers.ground[2],null,'tiles without art stay empty');
 assert.equal(m.movement[1].mode,'block');assert.equal(m.movement[0].mode,'walk');assert.equal(m.movement[3].elevation,3);
 assert.equal(r.assets[0].width,256);assert.equal(r.assets[0].height,5*16);
 assert.equal(p.maps.length,1,'input project is untouched');
});
test('limits are enforced',async()=>{
 const p=newProject();await assert.rejects(()=>importSourceMaps(p,new Map(),[],{io,encodeAtlas:async()=>''}),/at least one/);
 await assert.rejects(()=>importSourceMaps(p,new Map(),['Gamma'],{io,encodeAtlas:async()=>''}),/could be read/);
});
test('source import preserves exact read-only event reference without inventing a native ROM event',async()=>{const e={list:'object_events',index:3,x:2,y:1,identity:'{"graphics_id":"EXACT_TEST"}',semantic:{graphics:{kind:'pokemon',label:'Testmon',symbol:'EXACT_TEST'},label:'Testmon',movement:{label:'Wander around'},interaction:{actions:[{label:'Play cry: Testmon'}]}}};const p=newProject(),r=await importSourceMaps(p,new Map(),['Alpha'],{archiveId:'archive-a',io:{...io,view:(f,n)=>({...io.view(f,n),events:[e]})},encodeAtlas:async a=>a}),n=r.maps[0].markers[0];assert.equal(n.title,'Testmon');assert.equal(n.sourceEvent.identity,e.identity);assert.equal(n.sourceEvent.archiveId,'archive-a');assert.equal(n.sourceEvent.index,3);assert.equal(n.rom,undefined);assert.equal(n.runtime,undefined);});
