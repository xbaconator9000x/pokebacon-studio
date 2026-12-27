import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {sourceBytes as b,sourceText as t} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
const O='src/overworld.c',P='src/party_menu.c',I='src/item_use.c',B='src/bike.c',ids=[O+'::POKEBACON_BIKE_INDOORS',P+'::POKEBACON_FLY_WITHOUT_BADGE'];
const pins={
 pokefirered:['339014da46ae8543143edc99ab72bf7496203a0d','7f3a881e6c56773aee03da475c9a1adc50530223','954f4821d469a342865875f4e36cd1abec91409f','be9cd8e50e69ab5896cb8f387fc89889facb78c8'],
 pokeemerald:['1d6b81c1f6428cd9a31f4349a93c2207db71f1f3','1b230592d5a29ed23bf0d782c4ab0ed076d2bfd3','1884801d69f341abba8cff6f2699e503f0ccc8c8','d8a3d1ab5221149327c2e8bbf963f0229c96eaa4']
};
const paths=[O,P,I,B],opts=(files,engine)=>sourceGameplayOptions(files,engine).filter(r=>ids.includes(r.id)),both=v=>Object.fromEntries(ids.map(id=>[id,v]));
test('unsupported engine or partial source is never offered the travel controls',()=>{
 const f=new Map([[O,b('bool32 Overworld_IsBikingAllowed(void)\n{\n    if (!gMapHeader.bikingAllowed)\n        return FALSE;\n    else\n        return TRUE;\n}')],[P,b('')],[I,b('')],[B,b('')]]);
 for(const engine of ['cfru','pokeemerald','pokefirered']){assert.deepEqual(opts(f,engine),[]);assert.throws(()=>applySourceGameplayOptions(f,engine,both(true)),/implementation changed/);}
 assert.throws(()=>applySourceGameplayOptions(f,'pokefirered',{[ids[0]]:1}),/Invalid setting/);
});
for(const engine of Object.keys(pins)) test(engine+' exact stock travel guards, independent edits, fail closed and byte-exact reversal',{skip:!process.env.PB_TRAVEL_NATIVE_FIXTURES},()=>{
 const root=path.join(process.env.PB_TRAVEL_NATIVE_FIXTURES,engine==='pokefirered'?'fr':'em'),raw=paths.map((p,i)=>{const bytes=fs.readFileSync(path.join(root,path.basename(p)));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pins[engine][i]);return bytes;});
 for(const eol of ['\n','\r\n']){
  const f=new Map(paths.map((p,i)=>[p,b(raw[i].toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));assert.deepEqual(opts(f,engine).map(r=>r.value),[false,false]);
  const on=applySourceGameplayOptions(f,engine,both(true));assert.deepEqual(opts(on,engine).map(r=>r.value),[true,true]);
  assert.equal(t(on.get(O)),t(f.get(O)).replace(engine==='pokefirered'?'    if (!gMapHeader.bikingAllowed)':'    if (!gMapHeader.allowCycling)',engine==='pokefirered'?'    if (!gMapHeader.bikingAllowed && gMapHeader.mapType != MAP_TYPE_INDOOR)':'    if (!gMapHeader.allowCycling && gMapHeader.mapType != MAP_TYPE_INDOOR)'));
  assert.equal(t(on.get(P)),t(f.get(P)).replace('fieldMove <= FIELD_MOVE_WATERFALL && FlagGet','fieldMove <= FIELD_MOVE_WATERFALL && fieldMove != FIELD_MOVE_FLY && FlagGet'));
  for(const p of [I,B])assert.deepEqual(on.get(p),f.get(p));
  const reset=applySourceGameplayOptions(on,engine,both(false));assert.deepEqual(reset,f);
  for(const [id,other] of [[ids[0],P],[ids[1],O]])assert.deepEqual(applySourceGameplayOptions(f,engine,{[id]:true}).get(other),f.get(other));
  const tamper=(p,old,replacement)=>{const g=new Map(f);assert.ok(t(g.get(p)).includes(old));g.set(p,b(t(g.get(p)).replace(old,replacement)));return g;};
  for(const [p,old,replacement,id]of [[I,'IsBikingDisallowedByPlayer()','CustomBikingAllowed()',ids[0]],[P,'FlagGet(FLAG_BADGE01_GET + fieldMove)','FlagGet(FLAG_BADGE02_GET + fieldMove)',ids[1]],[O,'Overworld_IsBikingAllowed() != TRUE','Overworld_IsBikingAllowed() == TRUE',ids[0]],[P,'Overworld_MapTypeAllowsTeleportAndFly(gMapHeader.mapType)','TRUE',ids[1]]]){
   const bad=tamper(p,old,replacement);assert.ok(!opts(bad,engine).some(r=>r.id===id));assert.throws(()=>applySourceGameplayOptions(bad,engine,{[id]:true}),/implementation changed/);
  }
 }
});
