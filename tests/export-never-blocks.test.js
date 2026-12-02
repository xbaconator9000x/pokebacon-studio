import test from 'node:test';
import assert from 'node:assert/strict';
import {needsEscalation,AUTO_FIT_NOTE} from '../dist/export-escalation.js';
import {keepNativeExitsActive} from '../dist/native-exit-review.js';
test('palette, static-tile and graphics-space failures retry automatically; others do not',()=>{
 const pc=Object.assign(Error('x'),{paletteConstraint:true});assert.equal(needsEscalation(pc),true);
 assert.equal(needsEscalation(Object.assign(Error('x'),{nativePackStale:true})),true);
 for(const m of ['Artwork needs 15 palettes; this export has 13. Enable reviewed palette conversion or reduce artwork colours.','New artwork needs graphics space in an unverified animated tileset. Enable static artwork for this export, or use native ROM tiles.','Restoring scripted gates needs a repacked tileset. Enable Use static tiles and Prepare shared native palettes in the export dialog'])assert.equal(needsEscalation(Error(m)),true,m);
 for(const m of ['Native palette pack belongs to another source ROM.x'.replace('palette','pack'),'The exported map table did not reopen correctly.','Keep the project under 400,000 tiles'])assert.equal(needsEscalation(Error(m)),false,m);
 assert.equal(needsEscalation(null),false);assert.match(AUTO_FIT_NOTE,/automatically/);
});
test('undecided zero-behaviour exit tiles keep the source exit, other settings and history stay',()=>{
 const p={maps:[{id:'a',width:3,movement:[{},{},{},{},{mode:'original',behavior:0,collision:0,height:2,nativeAttribute:0x1200},{}]}],nativeArtworkPacks:[1]};
 const c=[{id:'s:a:1,1',state:'z',mapId:'a',x:1,y:1,behavior:0x62,mask:255}];
 assert.equal(keepNativeExitsActive(p,c),1);
 const t=p.maps[0].movement[4];assert.equal(t.behavior,0x62);assert.equal(t.height,2);assert.equal(t.nativeAttribute,0x1262);
 assert.equal(p.nativeExitDecisions['s:a:1,1'].choice,'native');assert.equal(p.nativeExitHistory[0].auto,true);assert.equal(p.nativeArtworkPacks,undefined);
 const q={maps:p.maps,nativeArtworkPacks:[2]};assert.equal(keepNativeExitsActive(q,[]),0);assert.deepEqual(q.nativeArtworkPacks,[2]);
});
import {auditNativeExits} from '../dist/native-exit-review.js';
test('an earlier decision on a tile keeps applying after that tile is edited again',()=>{
 const reader={byKey:()=>({layout:{width:2,height:1}}),atlas:()=>({attrs:{0:0x62}}),blocks:()=>[0,0],engine:'rse',events:()=>({warps:[{index:0,x:0,y:0}]})};
 const mk=d=>({maps:[{id:'a',width:2,height:1,rom:{sourceId:'s',key:'0.0'},markers:[],movement:[{mode:'original',behavior:0,collision:0,height:1}]}],nativeExitDecisions:d});
 assert.equal(auditNativeExits(mk({}),reader,'s').length,1);
 assert.equal(auditNativeExits(mk({'s:a:0,0':{choice:'json',state:'older edit'}}),reader,'s').length,0);
});
