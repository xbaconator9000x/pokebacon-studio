import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBytes as b,sourceText as t} from '../dist/source-archive.js';
import {scanFeatures,applyFeatures} from '../dist/source-features.js';
const C='src/bike.c',A='src/field_player_avatar.c',I=C+'::POKEBACON_RUN_INDOORS',E=A+'::POKEBACON_RUN_WITHOUT_SHOES';
const fragments={
  "pokefirered": [
    "bool32 IsRunningDisallowed(u8 metatileBehavior)\n{\n    if (!gMapHeader.allowRunning)\n        return TRUE;\n    if (MetatileBehaviorForbidsBiking(metatileBehavior) != TRUE)\n        return FALSE;\n    else\n        return TRUE;\n}",
    "    if ((heldKeys & B_BUTTON) && FlagGet(FLAG_SYS_B_DASH)\n        && !IsRunningDisallowed(gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior))\n    {\n        if (PlayerIsMovingOnRockStairs(direction))\n            PlayerRunSlow(direction);\n        else\n            PlayerRun(direction);"
  ],
  "pokeemerald": [
    "bool32 IsRunningDisallowed(u8 metatile)\n{\n    if (!gMapHeader.allowRunning || IsRunningDisallowedByMetatile(metatile) == TRUE)\n        return TRUE;\n    else\n        return FALSE;\n}",
    "    if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_UNDERWATER) && (heldKeys & B_BUTTON) && FlagGet(FLAG_SYS_B_DASH)\n     && IsRunningDisallowed(gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior) == 0)\n    {\n        PlayerRun(direction);"
  ]
};
function fixture(engine,eol='\n'){
 const [bike,avatar]=fragments[engine];
 return new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],[C,b(('#include "constants/map_types.h"\n'+bike+'\n').replaceAll('\n',eol))],[A,b((avatar+'\n').replaceAll('\n',eol))]]);
}
const values=f=>Object.fromEntries(scanFeatures(f).map(r=>[r.id,r.value]));
for(const engine of Object.keys(fragments))for(const eol of ['\n','\r\n'])test(engine+' two independent run settings; exact reversal '+JSON.stringify(eol),()=>{
 const f=fixture(engine,eol);assert.deepEqual(values(f),{[I]:false,[E]:false});
 const on=applyFeatures(f,scanFeatures(f),{[I]:true,[E]:true});
 assert.deepEqual(values(on),{[I]:true,[E]:true});
 assert.match(t(on.get(C)),/!gMapHeader.allowRunning && gMapHeader.mapType != MAP_TYPE_INDOOR/);
 assert.ok(t(on.get(C)).includes(engine==='pokefirered'?'MetatileBehaviorForbidsBiking':'IsRunningDisallowedByMetatile'));
 assert.ok(!t(on.get(A)).includes('FLAG_SYS_B_DASH'));assert.ok(t(on.get(A)).includes('B_BUTTON'));assert.ok(t(on.get(A)).includes('IsRunningDisallowed'));
 if(engine==='pokeemerald')assert.ok(t(on.get(A)).includes('PLAYER_AVATAR_FLAG_UNDERWATER'));
 const reset=applyFeatures(on,scanFeatures(on),{[I]:false,[E]:false});for(const [p,v]of f)assert.deepEqual(reset.get(p),v);
 const only=applyFeatures(f,scanFeatures(f),{[I]:true});assert.deepEqual(only.get(A),f.get(A));
 const early=applyFeatures(f,scanFeatures(f),{[E]:true});assert.deepEqual(early.get(C),f.get(C));
});
test('custom source, duplicate predicate, wrong type and existing indoor setting fail closed',()=>{
 const f=fixture('pokefirered'),rows=scanFeatures(f);
 for(const [p,change] of [[C,s=>s.replace('allowRunning','customRunning')],[A,s=>s.replace('B_BUTTON','A_BUTTON')],[C,s=>s+s]]){
 const bad=new Map(f);bad.set(p,b(change(t(f.get(p)))));assert.deepEqual(values(bad),{});assert.throws(()=>applyFeatures(bad,rows,{[I]:true}),/implementation changed/);
 }
 assert.throws(()=>applyFeatures(f,rows,{[I]:1}),/Invalid setting/);
 f.set('include/config/travel.h',b('#define CAN_RUN_IN_BUILDINGS\n'));assert.ok(!Object.hasOwn(values(f),I));
});
