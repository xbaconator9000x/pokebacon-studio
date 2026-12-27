import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBytes as b,sourceText as t} from '../dist/source-archive.js';
import {scanFeatures,applyFeatures} from '../dist/source-features.js';
const C='src/safari_zone.c',S='data/maps/FuchsiaCity_SafariZone_Entrance/scripts.inc',T='data/maps/FuchsiaCity_SafariZone_Entrance/text.inc',p='FuchsiaCity_SafariZone_Entrance_';
const id=n=>C+'::POKEBACON_SAFARI_'+n;
function fixture(eol='\n'){
 const files=new Map([['Makefile',b('ROM_NAME = pokefirered')],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')]]);
 const put=(path,content)=>files.set(path,b(content.replaceAll('\n',eol)));
 put(C,`EWRAM_DATA u8 gNumSafariBalls = 0;
EWRAM_DATA u16 gSafariZoneStepCounter = 0;
void EnterSafariMode(void)
{
    IncrementGameStat(GAME_STAT_ENTERED_SAFARI_ZONE);
    SetSafariZoneFlag();
    gNumSafariBalls = 30;
    gSafariZoneStepCounter = 600;
}
void ExitSafariMode(void)
{
    ResetSafariZoneFlag();
    gNumSafariBalls = 0;
    gSafariZoneStepCounter = 0;
}
void take(void)
{
    gSafariZoneStepCounter--;
    if (gSafariZoneStepCounter == 0)
        stop();
    if (gNumSafariBalls != 0)
        keep();
}
`);
 put(S,`${p}Ask::
\tmsgbox ${p}Text_PlaySafariGameFor500, MSGBOX_YESNO

${p}EventScript_TryEnterSafariZone::
\tcheckmoney 500
\tgoto_if_eq VAR_RESULT, FALSE, ${p}EventScript_NotEnoughMoney
\tremovemoney 500
\tupdatemoneybox
\tmsgbox ${p}Text_ThatllBe500WeOnlyUseSpecialBalls
\tmessage ${p}Text_PlayerReceived30SafariBalls
\tspecial EnterSafariMode
\tend

${p}Other::
\tend
`);
 put(T,`${p}Text_PlaySafariGameFor500::
    .string "For just ¥500, you can play the\\n"
    .string "SAFARI GAME.$"

${p}Text_ThatllBe500WeOnlyUseSpecialBalls::
    .string "That'll be ¥500, please!\\p"
    .string "You can enter.$"

${p}Text_PlayerReceived30SafariBalls::
    .string "{PLAYER} received 30 SAFARI BALLS\\n"
    .string "from the attendant.$"
`);
 return files;
}
const values=files=>Object.fromEntries(scanFeatures(files).map(r=>[r.id,r.value]));
for(const eol of ['\n','\r\n']) test('Safari admissions preserve ownership, all three edits compose and reverse '+JSON.stringify(eol),()=>{
 const f=fixture(eol),original=values(f),next={[id('FEE')]:1200,[id('STEPS')]:730,[id('BALLS')]:45};
 assert.deepEqual(original,{[id('BALLS')]:30,[id('FEE')]:500,[id('STEPS')]:600});
 for(const edits of [next,Object.fromEntries(Object.entries(next).reverse())]){
  const out=applyFeatures(f,scanFeatures(f),edits);assert.deepEqual(values(out),edits);
  assert.match(t(out.get(S)),/checkmoney 1200/);assert.match(t(out.get(S)),/removemoney 1200/);assert.equal(t(out.get(T)).match(/¥1200/g).length,2);assert.match(t(out.get(T)),/received 45 SAFARI BALLS/);
  assert.match(t(out.get(C)),/gNumSafariBalls = 45;/);assert.match(t(out.get(C)),/gSafariZoneStepCounter = 730;/);assert.match(t(out.get(C)),/gNumSafariBalls = 0;/);
  for(const p of f.keys())if(![C,S,T].includes(p))assert.deepEqual(out.get(p),f.get(p));
  const reset=applyFeatures(out,scanFeatures(out),original);for(const p of f.keys())assert.deepEqual(reset.get(p),f.get(p));
 }
});
test('mismatched money or receipts, custom entry and unsupported values fail closed',()=>{
 for(const [path,from,to,missing] of [[S,'removemoney 500','removemoney 501','FEE'],[T,'¥500, please','¥400, please','FEE'],[T,'received 30','received 31','BALLS'],[S,'special EnterSafariMode','special CustomMode','BALLS'],[T,'SAFARI BALLS','POKé BALLS','BALLS']]){
  const f=fixture(),r=scanFeatures(f);f.set(path,b(t(f.get(path)).replace(from,to)));
  assert.ok(!Object.hasOwn(values(f),id(missing)));assert.throws(()=>applyFeatures(f,r,{[id(missing)]:25}),/implementation changed/);
 }
 const f=fixture(),r=scanFeatures(f);for(const [n,v]of [['FEE',10000],['FEE',0],['BALLS',100],['BALLS',0],['BALLS',1.5]])assert.throws(()=>applyFeatures(f,r,{[id(n)]:v}),/Invalid setting/);
});
