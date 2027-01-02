import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {yellowChapterCallDefaults,renderYellowChapterCalls,planYellowChapterCalls} from '../dist/source-yellow-chapter-calls.js';
test('fixed delivery bits follow explicit slot, not row order; native scripts set after message',()=>{
 const rows=yellowChapterCallDefaults(1496,1497),out=renderYellowChapterCalls(rows);
 assert(out.flags.includes('FLAG_PB_OPTIONAL_CHAPTER_CALL_ROUTE4 0xF74'));
 assert(out.flags.includes('FLAG_PB_OPTIONAL_CHAPTER_CALL_OAKLAB 0xF75'));
 assert.equal(renderYellowChapterCalls(rows.slice().reverse()).flags.split('\n').filter(Boolean).sort().join('\n'),out.flags.split('\n').filter(Boolean).sort().join('\n'));
 for(const row of rows)assert(out.asm.includes('pokenavcall PBOptionalChapterCall_'+row.id+'_Text\n\twaitmessage\n\tdelay 30\n\tsetflag FLAG_PB_OPTIONAL_CHAPTER_CALL_'+row.id.toUpperCase()+'\n\treleaseall'));
 assert(out.c.includes('!HasTrainerBeenFought(1496)')&&out.c.includes('!HasTrainerBeenFought(1497)'));
 assert(out.c.includes('!(VarGet(VAR_PY_FRLG_MAP_SCENE_SILPH_CO_11F) == 1)'));
 assert(out.c.includes('&& (HasTrainerBeenFought(TRAINER_PY_FRLG_BOSS_GIOVANNI_2))'));
 assert(out.c.includes('!FlagGet(FLAG_HAS_MATCH_CALL)')&&out.c.includes('disableMatchCall'));
 assert(out.c.includes('FLAG_ENABLE_PROF_BIRCH_MATCH_CALL')&&out.c.includes('FLAG_PY_STUDIO_PHONE_OAK'));
});
test('unreviewed contact/condition/identifier/duplicate slot or unsafe text rejects',()=>{
 const rows=yellowChapterCallDefaults(1496,1497),bad=patch=>[{...rows[0],...patch},rows[1]];
 for(const x of [bad({caller:'unreviewed'}),bad({opens:['anyCode'] }),bad({trainerId:1494}),bad({slot:1}),bad({id:'oaklab'}),bad({pages:[['invalid" injection']]}),bad({pages:[['too many lines','line2','line3']]})])assert.throws(()=>renderYellowChapterCalls(x),/Optional chapter call/);
});
test('exact source scheduler preserves native Mum, warp and step priorities; emitted C syntax valid',{skip:!process.env.PB_YELLOW_CAPACITY_SOURCE},async()=>{
 const root=process.env.PB_YELLOW_CAPACITY_SOURCE,files=new Map();
 function walk(p){for(const e of fs.readdirSync(root+'/'+p,{withFileTypes:true})){const q=p+'/'+e.name;if(e.isDirectory())walk(q);else if(/\.(?:c|h|s|inc|json|party)$/.test(q))files.set(q,fs.readFileSync(root+'/'+q));}}
 for(const p of ['include','src','data','asm'])walk(p);
 const rows=yellowChapterCallDefaults(1496,1497),result=await planYellowChapterCalls(files,'pokeemerald',rows);
 assert.equal(result.nativeProof,false);assert.equal(result.requiresActualTrainerAllocation,true);
 assert.equal(result.changedPaths.length,12);
 const dec=new TextDecoder(),field=dec.decode(result.files.get('src/field_control_avatar.c'));
 const region=field.slice(field.indexOf('static bool8 TryStartStepBasedScript(struct MapPosition *position'),field.indexOf('static bool8 TryStartCoordEventScript(struct MapPosition *position)'));
 for(const x of ['TryStartCoordEventScript','TryStartWarpEventScript','TryStartMiscWalkingScripts','TryStartStepCountScript','Mom_TryTriggerGiftCall'])assert(region.indexOf(x)<region.indexOf('PB_TryOptionalChapterCall()'));
 assert(region.includes('PLAYER_AVATAR_FLAG_FORCED_MOVE')&&region.includes('MetatileBehavior_IsForcedMovementTile'));
 assert(region.indexOf('PB_TryOptionalChapterCall()')<region.indexOf('UpdateRepelCounter()'));
 for(const p of ['src/mom_savings.c','data/scripts/mom_savings.inc','src/data/pb_professor_phone.inc','src/save.c','src/post_battle_event_funcs.c','data/pikayellow/maps/PalletTown_Frlg/scripts.inc'])assert.equal(result.files.get(p),files.get(p));
 const compiled=renderYellowChapterCalls(rows).c;
 const symbols=[...new Set(compiled.match(/\b(?:FLAG_[A-Z0-9_]+|VAR_[A-Z0-9_]+|TRAINER_[A-Z0-9_]+|MAP_TYPE_[A-Z0-9_]+|REGION_KANTO)\b/g))];
 const stub='#include <stdbool.h>\ntypedef unsigned char u8,bool8;\n#define IS_PIKAYELLOW 1\n#define TRUE 1\n#define FALSE 0\n'+symbols.map((s,i)=>'#define '+s+' '+(i+1)).join('\n')+'\nstruct {u8 mapType;} gMapHeader; struct { struct {int disableMatchCall;} challengeSettings;} *gSaveBlock3Ptr;\nint FlagGet(int); int VarGet(int); int HasTrainerBeenFought(int); int GetCurrentRegion(void); int IsFieldMessageBoxHidden(void); int IsMatchCallTaskActive(void); void ScriptContext_SetupScript(const u8*);\n';
 const c=spawnSync('cc',['-x','c','-std=c11','-fsyntax-only','-'],{input:stub+compiled,encoding:'utf8'});
 assert.equal(c.status,0,c.stderr);
 const drift=new Map(files),p='data/pikayellow/maps/PalletTown_Frlg/scripts.inc';
 drift.set(p,new TextEncoder().encode(dec.decode(files.get(p))+'\nsetflag 0x0F74u\n'));
 await assert.rejects(planYellowChapterCalls(drift,'pokeemerald',rows),/delivery flag collision/);
});
