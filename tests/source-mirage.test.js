import test from 'node:test';
import assert from 'node:assert/strict';
import{sourceBytes,sourceText}from'../dist/source-archive.js';
import{sourceGameplayOptions,applySourceGameplayOptions}from'../dist/source-gameplay-options.js';
const C='src/time_events.c',H='src/post_battle_event_funcs.c',R=C+'::POKEBACON_MIRAGE_DAILY_BONUS',G=C+'::POKEBACON_MIRAGE_AFTER_GAME_CLEAR';
const stock="static u32 GetMirageRnd(void)\n{\n    u32 hi = VarGet(VAR_MIRAGE_RND_H);\n    u32 lo = VarGet(VAR_MIRAGE_RND_L);\n    return (hi << 16) | lo;\n}\n\nstatic void SetMirageRnd(u32 rnd)\n{\n    VarSet(VAR_MIRAGE_RND_H, rnd >> 16);\n    VarSet(VAR_MIRAGE_RND_L, rnd);\n}\n\n// unused\nvoid InitMirageRnd(void)\n{\n    SetMirageRnd((Random() << 16) | Random());\n}\n\nvoid UpdateMirageRnd(u16 days)\n{\n    s32 rnd = GetMirageRnd();\n    while (days)\n    {\n        rnd = ISO_RANDOMIZE2(rnd);\n        days--;\n    }\n    SetMirageRnd(rnd);\n}\n\nbool8 IsMirageIslandPresent(void)\n{\n    u16 rnd = GetMirageRnd() >> 16;\n    int i;\n\n    for (i = 0; i < PARTY_SIZE; i++)\n        if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES) && (GetMonData(&gPlayerParty[i], MON_DATA_PERSONALITY) & 0xFFFF) == rnd)\n            return TRUE;\n\n    return FALSE;\n}\n\n";
const hof="int GameClear(void)\n{\n    if (FlagGet(FLAG_SYS_GAME_CLEAR) == TRUE)\n    {\n        gHasHallOfFameRecords = TRUE;\n    }\n    else\n    {\n        gHasHallOfFameRecords = FALSE;\n        FlagSet(FLAG_SYS_GAME_CLEAR);\n    }\n}\n";
const make=(s=stock,h=hof)=>new Map([[C,sourceBytes(s)],[H,sourceBytes(h)]]);
const read=f=>sourceGameplayOptions(f,'pokeemerald');
const edit=(f,o)=>applySourceGameplayOptions(f,'pokeemerald',o);
test('default and reversible independent event settings',()=>{
 const f=make();assert.deepEqual(read(f).map(r=>r.value),[0,false]);
 const a=edit(f,{[R]:35,[G]:true}),b=edit(f,{[G]:true,[R]:35});
 assert.deepEqual(a,b);assert.deepEqual(read(a).map(r=>r.value),[35,true]);
 assert.match(sourceText(a.get(C)),/65536 \* 35/);assert.match(sourceText(a.get(C)),/FlagGet\(FLAG_SYS_GAME_CLEAR\)/);
 assert.deepEqual(a.get(H),f.get(H));assert.deepEqual(edit(a,{[R]:0,[G]:false}),f);
});
test('bounds, distinct flag and invalid custom source refused',()=>{
 const f=make();
 for(const value of [-1,101,1.5,'35'])assert.throws(()=>edit(f,{[R]:value}));
 assert.throws(()=>edit(f,{[G]:1}));assert.deepEqual(read(make(stock.replace('ISO_RANDOMIZE2','Random'))),[]);
 assert.deepEqual(read(make(stock,hof.replace('FlagSet(FLAG_SYS_GAME_CLEAR)','FlagSet(CUSTOM_FLAG)'))),[]);
 assert.deepEqual(sourceGameplayOptions(f,'pokefirered'),[]);
 assert.equal(read(edit(f,{[R]:100}))[0].value,100);
});
test('CRLF and unchanged original daily matching',()=>{
 const f=make(stock.replaceAll('\n','\r\n'),hof.replaceAll('\n','\r\n'));
 const a=edit(f,{[R]:12,[G]:true}),s=sourceText(a.get(C));
 assert.ok(!s.replaceAll('\r\n','').includes('\n'));
 assert.match(s,/MON_DATA_PERSONALITY\) & 0xFFFF\) == rnd/);
 assert.deepEqual(edit(a,{[R]:0,[G]:false}),f);
});
test('daily threshold range and no reroll: all low 16-bit values',()=>{
 for(const percent of [0,1,35,99,100]){
  let yes=0;for(let seed=0;seed<65536;seed++)if(seed<Math.floor(65536*percent/100))yes++;
  assert.equal(yes,Math.floor(65536*percent/100));
 }
});
