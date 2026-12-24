import test from 'node:test';import assert from 'node:assert/strict';
import {installQuest,questLogGuardSource,verifiedQuestSource,verifiedFRLGQuestSource,STOCK_RUBY_QUEST_SHA,STOCK_SAPPHIRE_QUEST_SHA} from '../dist/quest-runtime.js';
for(const source of [STOCK_RUBY_QUEST_SHA,STOCK_SAPPHIRE_QUEST_SHA])test('exact stock R/S static save adapter uses only checksum-covered trailing BattleTower padding and special variables: '+source.slice(0,8),()=>{
 let code;const q=installQuest({allocate(b){code=b;return 0x1000000;}},source,0x12345678);const v=new DataView(code.buffer);
 assert.equal(code.length,172);assert.equal(q.saveBlock,2);assert.equal(q.savePointer,null);assert.equal(q.saveAddress,0x02024ea4);assert.equal(q.saveOffset,0x580);assert.equal(q.saveLength,144);
 for(const [o,n] of [[0x88,0x0202e8c6],[0x8c,0x0202e8c4],[0x90,0x0202e8dc],[0x94,0x02025424],[0x98,0x31514d53],[0x9c,0x02025428],[0xa0,0x12345678],[0xa4,0x020254b4],[0xa8,0x02025434]])assert.equal(v.getUint32(o,true),n);
 assert.equal(verifiedQuestSource(source),true);assert.equal(verifiedQuestSource(source.replace(/^0/,'1')),false);assert.equal(verifiedFRLGQuestSource(source),false);
 assert.deepEqual(questLogGuardSource('@end',q),[]);
});

import {discoverItemTable,readNativeItems,patchNativeItems} from '../dist/rom-items.js';
import {GbaMaps} from '../dist/rom.js';
for(const [hash,code,rev,base] of [[STOCK_RUBY_QUEST_SHA,'AXVE',1,0x3c5580],[STOCK_SAPPHIRE_QUEST_SHA,'AXPE',2,0x3c55dc]])test('exact R/S native item records are scene-only; dummy IDs excluded and altered signatures refused: '+code,()=>{
 const bytes=new Uint8Array(0x1000000),v=new DataView(bytes.buffer);bytes.set([...code].map(c=>c.charCodeAt(0)),0xac);bytes[0xbc]=rev;
 for(const at of [0xa9910,0xa9b44])v.setUint32(at,0x08000000+base,true);
 for(let id=0;id<349;id++){const at=base+id*44;bytes[at]=255;v.setUint16(at+14,id,true);v.setUint32(at+20,0x08001000,true);if(id>=282){bytes.fill(0xac,at,at+8);bytes[at+8]=255;v.setUint16(at+14,0,true);}}
 bytes.set([0xca,0xc9,0xce,0xc3,0xc9,0xc8,255],base+13*44);v.setUint16(base+13*44+16,300,true);
 const r=new GbaMaps(bytes),table=discoverItemTable(r,hash);assert.equal(table.sceneOnly,true);assert.equal(table.validIds.length,282);assert.ok(table.validIds.includes(13));assert.ok(!table.validIds.includes(282));
 const items=readNativeItems(r,table);assert.equal(items[13].name,'POTION');assert.equal(items[13].price,300);assert.equal(items[282].editable,false);
 assert.throws(()=>patchNativeItems(r.bytes,table,{13:{price:1}},null,null),/scene validation only/);assert.equal(discoverItemTable(r,hash.replace(/^0/,'1')),null);
 r.bytes[0xbc]=0;assert.equal(discoverItemTable(r,hash),null);
});
