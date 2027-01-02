import test from 'node:test';import assert from 'node:assert/strict';
import {prizeProfile,applySourcePrizeCatalog} from '../dist/source-prize-catalog.js';
const enc=new TextEncoder(),dec=new TextDecoder(),active='data/pikayellow/maps/CeladonCity_GameCorner_PrizeRoom_Frlg/scripts.inc',later='data/maps/CeladonCity_GameCorner_hns/map.json',prefix='CeladonCity_GameCorner_PrizeRoom_EventScript_';
function fixture(){
 const f=new Map();
 const put=(k,s)=>f.set(k,enc.encode(s));
 put(active,['PrizeClerkMons','ChoosePrizeMon','PrizeClerkTMs','ChoosePrizeTM','PrizeClerkItems','ChoosePrizeItem','CheckReceivedMon'].map(n=>prefix+n+'::\n\tgoto_if_unset FLAG_PY_FRLG_GOT_COIN_CASE, End\n\tend\n').join('\n'));
 put(later,JSON.stringify({object_events:[{script:'GoldenrodCity_GameCorner_PrizeRoom_EventScript_PrizeClerkMons'},{script:'MauvilleCity_GameCorner_EventScript_PrizeCornerTMs'},{script:'UnrelatedNPC'}]}));
 put('include/constants/species.h','#define SPECIES_ABRA 63\n#define SPECIES_PORYGON 137\n');
 put('include/constants/items.h',' ITEM_COIN_CASE = 1,\n ITEM_FOCUS_SASH = 481,\n ITEM_PROTECTOR = 229,\n');
 put('include/constants/tms_hms.h','#if IS_HNS\n#define FOREACH_TM(F) \\\n F(ICE_BEAM) \\\n F(SUBSTITUTE)\n#define FOREACH_HM(F)\n#else\n');
 put('data/maps/CeladonCity_GameCorner_PrizeRoom_Frlg/scripts.inc','unmodified fallback');
 return f;
}
const rows=[{kind:'mon',id:'ABRA',name:'Abra',coins:230,level:15,late:false},{kind:'mon',id:'PORYGON',name:'Porygon',coins:9999,level:26,late:false},{kind:'tm',id:'SUBSTITUTE',name:'Substitute',coins:3000,late:false},{kind:'held',id:'FOCUS_SASH',name:'Focus Sash',coins:4000,late:false},{kind:'evolution',id:'PROTECTOR',name:'Protector',coins:3500,late:true}];
const apply=(f,r=rows)=>applySourcePrizeCatalog(f,f,{sourcePrizeCatalog:{version:1,rows:r}});
test('native prize generation preserves fallback, gates later rewards, shares active catalog',()=>{
 const f=fixture(),out=apply(f),s=dec.decode(out.get(active)),l=JSON.parse(dec.decode(out.get(later)));
 assert.equal(prizeProfile(f).tm.get('SUBSTITUTE'),2);
 assert.match(s,/givemon VAR_TEMP_1, 15/);assert.match(s,/setvar VAR_TEMP_2, 9999/);
 assert.match(s,/ITEM_TM_SUBSTITUTE/);assert.match(s,/goto_if_unset FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE/);
 assert.match(s,/dynmultichoice 10, 0, FALSE, 6/);
 assert.deepEqual(l.object_events.map(x=>x.script),['PBCeladonPrizes_Mons','PBCeladonPrizes_AllItems','UnrelatedNPC']);
 assert.equal(dec.decode(out.get('data/maps/CeladonCity_GameCorner_PrizeRoom_Frlg/scripts.inc')),'unmodified fallback');
 assert.equal(prizeProfile(out).installed,true);
});
test('unavailable TM, duplicate, invalid costs and non-reviewed fossils fail closed',()=>{
 const f=fixture();
 for(const row of [{kind:'tm',id:'DRAGON_RAGE',name:'Dragon Rage',coins:2500,late:false},rows[0],{...rows[0],id:'PORYGON',coins:10000},{kind:'fossil',id:'MYSTERY_FOSSIL',name:'Mystery Fossil',coins:50,late:false}])
 assert.throws(()=>apply(f,[...rows,row]));
 assert.throws(()=>apply(apply(f)));
});
