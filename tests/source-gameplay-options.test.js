import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBytes as b,sourceText as t} from '../dist/source-archive.js';
import {scanFeatures,applyFeatures} from '../dist/source-features.js';
const start='src/new_game.c::POKEBACON_START_NATIONAL_DEX',
 safari='src/safari_zone.c::POKEBACON_SAFARI_STEPS',
 fish='src/field_player_avatar.c::POKEBACON_SIMPLE_FISHING';
function fixture(engine,eol='\n'){
 const em=engine==='pokeemerald',counter=em?'sSafariZoneStepCounter':'gSafariZoneStepCounter',
 files=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')]]);
 const put=(path,s)=>files.set(path,b(s.replaceAll('\n',eol)));
 put('src/safari_zone.c',`EWRAM_DATA ${em?'static ':''}u16 ${counter} = 0;
void EnterSafariMode(void)
{
    IncrementGameStat(GAME_STAT_ENTERED_SAFARI_ZONE);
    SetSafariZoneFlag();
    gNumSafariBalls = 30;
    ${counter} = ${em?500:600};
}
void ExitSafariMode(void)
{
    ${counter} = 0;
}
bool8 SafariZoneTakeStep(void)
{
    ${counter}--;
    if (${counter} == 0)
    {
        return TRUE;
    }
    return FALSE;
}
`);
 if(em){
 put('src/new_game.c',`#include "event_data.h"
void NewGameInitData(void)
{
    ClearPokedexFlags();
    InitEventData();
    RunScriptImmediately(EventScript_ResetAllMapFlags);
    ResetTrainerHillResults();
    ResetContestLinkResults();
}
`);
 put('src/event_data.c',`void EnableNationalPokedex(void)
{
    u16 *nationalDexVar = GetVarPointer(VAR_NATIONAL_DEX);
    gSaveBlock2Ptr->pokedex.nationalMagic = 0xDA;
    *nationalDexVar = 0x302;
    FlagSet(FLAG_SYS_NATIONAL_DEX);
    gSaveBlock2Ptr->pokedex.mode = DEX_MODE_NATIONAL;
    gSaveBlock2Ptr->pokedex.order = 0;
    ResetPokedexScrollPositions();
}
`);
 put('include/event_data.h','void EnableNationalPokedex(void);\n');
 put('src/field_player_avatar.c',`const FishingTasks[] = {
    Fishing_WaitForA,
    Fishing_CheckMoreDots,
    Fishing_MonOnHook,
};
static bool8 Fishing_CheckMoreDots(struct Task *task)
{
    const s16 moreDotsChance[][2] =
    {
        [OLD_ROD]   = {0, 0},
        [GOOD_ROD]  = {40, 10},
        [SUPER_ROD] = {70, 30}
    };
    AlignFishingAnimationFrames();
    task->tStep++;
    if (task->tRoundsPlayed < task->tMinRoundsRequired)
    {
        task->tStep = FISHING_START_ROUND;
    }
    else if (task->tRoundsPlayed < 2)
    {
        s16 probability = Random() % 100;
        if (moreDotsChance[task->tFishingRod][task->tRoundsPlayed] > probability)
            task->tStep = FISHING_START_ROUND;
    }
    return FALSE;
}
`);
 }
 return files;
}
for(const eol of ['\n','\r\n'])test('Emerald source gameplay options are opt-in, reversible and preserve line endings '+JSON.stringify(eol),()=>{
 const files=fixture('pokeemerald',eol),rows=scanFeatures(files),off={[start]:false,[safari]:500,[fish]:false},on={[start]:true,[safari]:73,[fish]:true};
 assert.equal(rows.length,3);const changed=applyFeatures(files,rows,on),opened=scanFeatures(changed);
 for(const r of opened)assert.equal(r.value,on[r.id]);
 assert.match(t(changed.get('src/new_game.c')),/ResetContestLinkResults\(\);\r?\n    EnableNationalPokedex/);
 assert.match(t(changed.get('src/safari_zone.c')),/sSafariZoneStepCounter = 73;/);
 assert.match(t(changed.get('src/field_player_avatar.c')),/task->tStep\+\+;\r?\n    return FALSE; \/\/ PokeBacon: one successful fishing hook/);
 const restored=applyFeatures(changed,opened,off);for(const [path,original] of files)assert.deepEqual(restored.get(path),original);
});
test('FireRed source step limit works but no redundant simple-fishing switch',()=>{
 const files=fixture('pokefirered'),rows=scanFeatures(files);assert.equal(rows.length,1);assert.equal(rows[0].id,safari);assert.equal(rows[0].value,600);
 const out=applyFeatures(files,rows,{[safari]:80});assert.match(t(out.get('src/safari_zone.c')),/gSafariZoneStepCounter = 80;/);
 assert.throws(()=>applyFeatures(files,rows,{[safari]:65536}),/Invalid setting/);
});
test('ambiguous/custom source and invalid values fail closed',()=>{
 const files=fixture('pokeemerald');
 files.set('src/new_game.c',b(t(files.get('src/new_game.c')).replace('ResetContestLinkResults();','DifferentFunction();')));
 files.set('src/field_player_avatar.c',b(t(files.get('src/field_player_avatar.c')).replace('Fishing_MonOnHook,','AnotherStep,')));
 files.set('src/safari_zone.c',b(t(files.get('src/safari_zone.c')).replace('u16 sSafari','u8 sSafari')));
 assert.equal(scanFeatures(files).length,0);
});
