// Native decomp gameplay options. Require the original function structure and
// preserve original formatting/CRLF; custom implementations remain untouched.
import {sourceText,sourceBytes} from './source-archive.js';
const SAFARI='src/safari_zone.c',FISHING='src/field_player_avatar.c';
const SAFARI_ID=SAFARI+'::POKEBACON_SAFARI_STEPS',FISHING_ID=FISHING+'::POKEBACON_SIMPLE_FISHING';
const definitions={
 [SAFARI_ID]:{id:SAFARI_ID,path:SAFARI,name:'POKEBACON_SAFARI_STEPS',label:'Safari Zone step limit',category:'World & travel',type:'number',min:1,max:65535,locked:false,description:'Steps on a new Safari visit. Ball limit and entrance text are unchanged.'},
 [FISHING_ID]:{id:FISHING_ID,path:FISHING,name:'POKEBACON_SIMPLE_FISHING',label:'Simplified fishing',category:'World & travel',type:'boolean',locked:false,description:'One successful A press after a bite; timing, missed bites and rod encounters stay unchanged.'}
};
const normal=s=>s.replaceAll('\r\n','\n'),unique=(s,part)=>s.indexOf(part)>=0&&s.indexOf(part)===s.lastIndexOf(part);
function safariAnchor(files,engine){
 const counter=engine==='pokefirered'?'gSafariZoneStepCounter':engine==='pokeemerald'?'sSafariZoneStepCounter':null;
 if(!counter||!files.has(SAFARI))return null;
 const original=sourceText(files.get(SAFARI)),text=normal(original),sig='void EnterSafariMode(void)\n{\n';
 if(!unique(text,sig)||!new RegExp('^EWRAM_DATA (?:static )?u16 '+counter+' = 0;$','m').test(text)||!text.includes(counter+'--;')||!text.includes('if ('+counter+' == 0)'))return null;
 const body=text.slice(text.indexOf(sig),text.indexOf('\n}',text.indexOf(sig))+2),re=new RegExp('^    '+counter+' = ([0-9]{1,5});$','m'),m=body.match(re);
 if(!m||!unique(text,m[0])||!body.includes('    IncrementGameStat(GAME_STAT_ENTERED_SAFARI_ZONE);\n    SetSafariZoneFlag();')||!body.includes('    gNumSafariBalls = 30;')||Number(m[1])<1||Number(m[1])>65535)return null;
 return {original,originalPart:m[0],value:Number(m[1]),replacement:v=>'    '+counter+' = '+v+';'};
}
const FISH_SIG='static bool8 Fishing_CheckMoreDots(struct Task *task)\n{\n';
const FISH_MARK='    return FALSE; // PokeBacon: one successful fishing hook\n';
function fishingAnchor(files,engine){
 if(engine!=='pokeemerald'||!files.has(FISHING))return null;
 const original=sourceText(files.get(FISHING)),text=normal(original);
 if(!unique(text,FISH_SIG)||!text.includes('    Fishing_WaitForA,\n    Fishing_CheckMoreDots,\n    Fishing_MonOnHook,'))return null;
 const at=text.indexOf(FISH_SIG),end=text.indexOf('\n}',at),body=text.slice(at,end+2),prefix='    AlignFishingAnimationFrames();\n    task->tStep++;\n',rest='    if (task->tRoundsPlayed < task->tMinRoundsRequired)\n';
 if(!body.includes('[OLD_ROD]   = {0, 0},\n        [GOOD_ROD]  = {40, 10},\n        [SUPER_ROD] = {70, 30}')||!body.includes('task->tStep = FISHING_START_ROUND;')||!body.includes('moreDotsChance[task->tFishingRod][task->tRoundsPlayed] > probability'))return null;
 const value=body.includes(prefix+FISH_MARK+rest),part=prefix+(value?FISH_MARK:'')+rest;
 if(!unique(text,part))return null;
 const eol=original.includes('\r\n')?'\r\n':'\n',fmt=s=>s.replaceAll('\n',eol);
 return {original,originalPart:fmt(part),value,replacement:v=>fmt(prefix+(v?FISH_MARK:'')+rest)};
}
const anchor=(id,files,engine)=>id===SAFARI_ID?safariAnchor(files,engine):id===FISHING_ID?fishingAnchor(files,engine):null;
export const isSourceGameplayOption=id=>Object.hasOwn(definitions,id);
export function sourceGameplayOptions(files,engine,rows=[]){
 return Object.keys(definitions).flatMap(id=>{
  if(id===SAFARI_ID&&rows.some(r=>r.name==='SAFARI_ZONE_MAX_STEPS'))return [];
  const a=anchor(id,files,engine);return a?[{...definitions[id],value:a.value}]:[];
 });
}
export function applySourceGameplayOptions(files,engine,changes){
 const out=new Map(files);
 for(const [id,v] of Object.entries(changes))if(isSourceGameplayOption(id)){
  const r=definitions[id];if(r.type==='boolean'?typeof v!=='boolean':!Number.isInteger(v)||v<r.min||v>r.max)throw Error('Invalid setting: '+r.label);
  const a=anchor(id,out,engine);if(!a)throw Error('The source gameplay implementation changed.');
  if(v!==a.value)out.set(definitions[id].path,sourceBytes(a.original.replace(a.originalPart,a.replacement(v))));
 }
 return out;
}
