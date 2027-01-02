import {NATIVE_TRADE_C,originalNativeTradeSource,fixedNativeTradeSource} from './source-creature-trade-native.js';
// Source-only, verified Yellow/H&S gift, one-way trade, and trade-back services.
// The same native map/event semantics apply to every authored NPC. No binary hooks.
import {sourceText,sourceBytes} from './source-archive.js';
import {sha256Small} from './sha256.js';
import {sourceMapView,sourceMapWalkingCatalogue,blockCollision,blockElevation,blockMetatile} from './decomp-project.js';
import {readFieldDialogueMetrics,fitFieldDialogue} from './native-dialogue-composer.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {sourceTrainerSpeciesMetadata,sourceTrainerSpeciesAbilitySlots,sourceTrainerLearnMethods,trainerNativeMoves} from './source-trainer-learn-methods.js';
import {inspectSourceTrainerTeams} from './source-trainer-teams.js';
import {CREATURE_SERVICE_RUNTIME,CREATURE_SERVICE_C} from './source-creature-services-runtime.js';
export const SERVICE_META='studio/native-creature-services.json';
const SCRIPT='data/event_scripts.s',CAMP='include/constants/pikayellow_campaign.h',GFX='include/constants/event_objects.h',TRADE_HEADER='include/constants/trade.h',TRADE_TABLE='src/data/trade.h',FLAG_BASE=0xf80,MAX_SERVICES=16;
export const REVIEWED_CREATURE_SERVICE_PROFILE=Object.freeze({id:'yellow-hns-creature-services-v1',pins:Object.freeze({"src/pokemon.c":"d96b62615eba7f2287dc1bf27d61ffb3aa3b49266896ba2b83a65d26ba07788f","src/trade.c":"938dc2d5905fa5b1650a8556c6d8707c4e00bcde25c8b050fc482bba22c98a59","src/evolution_scene.c":"80b0657cc5e5751ae41321cff9ed7bcc2fa9ac1b772a6868f341688256bb1154","src/party_menu.c":"37ab797c9bb7c12ceefe6b4549931a233260f623e57b2a91ff668c5205367d1f","src/field_screen_effect.c":"69aa098fbba0c159ff8e48248551d6eebae4c55ae301ebd919f462a8bb6eee5e","src/script_pokemon_util.c":"ae9927a7c0b095c0d19c5f5bd592ecfa0bcf5f9c89748ced54486030f0c10da6","src/scrcmd.c":"3c725d094ba87afd46ebfb922dbecbc7f5500abbb39bcebbfb9e40f8ab8bb915","src/event_data.c":"c759a32c8537dbbf563e26bf55726d62804763ef4c4b7ab3afabc76a8eddf525","src/money.c":"1f6a799f6ab9aed4191b3f6805997e65e1ba99cb238bfc5aee07e1cd1d2047a3","src/randomizer.c":"83114fa9aecde58e3617172a3349e5a4db0ef041cdd7f3e0577b98f128670a9d","include/global.h":"dc80bf34707dddbef318ac711294160cadd590ac1212c16690927583ff736ceb","include/pokemon.h":"55ac58f135c9f730ce01497d00ad950665832c800c3bf56e80c07c13667cf9f3","include/script.h":"6cc0562b197bc07cb37444506faf3a4ee69ff07b42d2ee393cd1677da84f8b3a","include/evolution_scene.h":"050b73f7b79e3735a8fb431df728bbfcf5c1e8d7166f420724bdd322cffc2759","include/money.h":"7e7d8f3945f58e1b00bec2ee3cbd3a44a66c763047d14de9213864a10002e4fa","include/randomizer.h":"e265e52ca0aca7e485f5291f092c776bfd8997dd6604f0067854b7fcc53d9037","include/constants/flags.h":"6288455cc2427c9e867a0d20b1c5bf41e1fae46d3c33df78544a7443fdb4e262","include/constants/pokemon.h":"b27332e0b339ee2056334183734e1f713f23b83463caf1be80d80fb9e8c9c379","include/constants/species.h":"7c5e339da7a1d6e6a9e885dd2db3b5fb382b5165de126bafe2fbbf35b6e38443","include/config/species_enabled.h":"3ee382a5cc206e518d57d929ba8809377e34ba9920b049f54526ea6133614b82","asm/macros/event.inc":"effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47","include/constants/event_objects.h":"466b6a738a575155f02c30fa166c759b59d47b544b152c7772614c9940e65203","include/constants/global.h":"cd0ccc5434b637438e697d1a4abcb0436b30d01503ad5a93e8428c82856cd21e","include/config/pokemon.h":"dd9d746661d18a81dce3539603858eabe48e174213b6e1f7c67350b75b4030e2"}),tradeHeader:"3d7640b1c2291690408823ce2f4e1ee6a9edc4bdafe19aa254c3738f75eff808",tradeTable:"c8079ed4427783d45431034e8c5c1dc71daf1206cf0837dfc38f83e2d1e5c164"});
const fail=m=>{throw Error('Pokémon services: '+m);},check=(v,m)=>{if(!v)fail(m);},int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,token=(s,p)=>typeof s==='string'&&new RegExp('^'+p+'_[A-Z0-9_]+$').test(s);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),read=(f,p)=>{check(f.get(p) instanceof Uint8Array,'Missing '+p);return sourceText(f.get(p));};
const hash=b=>{check(b instanceof Uint8Array&&b.length<=2*1024*1024,'Missing or oversized review file.');return sha256Small(b);};
const doc=(f,p)=>JSON.parse(read(f,p)),mapPath=n=>'data/maps/'+n+'/map.json',mapName=n=>typeof n==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(n);
const directions=['up','down','left','right'],delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]},label=i=>'PB_CreatureService_'+String(i).padStart(2,'0'),local=i=>'LOCALID_PB_CREATURE_SERVICE_'+String(i).padStart(2,'0'),flag=i=>'0x'+(FLAG_BASE+i).toString(16).toUpperCase(),tradeID=i=>'INGAME_TRADE_'+label(i).toUpperCase();
const pathList=(f,n)=>['data/maps/'+n+'/scripts.inc','data/pikayellow/maps/'+n+'/scripts.inc'].filter(p=>f.has(p)&&read(f,SCRIPT).split('\n').some(l=>l.trim()==='.include "'+p+'"'));
export const SERVICE_DIALOGUE_KEYS=['offer','confirm','decline','party','pc','full','after','wrong','funds','notEvo','success'];
export const DEFAULT_SERVICE_DIALOGUE=Object.freeze({offer:'Would you like a Pokémon?',confirm:'Are you sure?',decline:'Maybe another time.',party:'You received a Pokémon!',pc:'Your new Pokémon was sent to the PC.',full:'Your party and PC are full. Make some room first.',after:'Take good care of your Pokémon.',wrong:'That is not the Pokémon I asked for.',funds:'You do not have enough money.',notEvo:'That Pokémon cannot evolve by trading right now.',success:'Here you go. All done!'});
export function serviceDefaults(kind){
 const t={...DEFAULT_SERVICE_DIALOGUE};
 if(kind==='trade')Object.assign(t,{offer:'Would you trade your {STR_VAR_1} for my {STR_VAR_2}?',after:'How is your new partner doing?',success:'Thanks for the trade!'});
 if(kind==='tradeback')Object.assign(t,{offer:'Want me to trade your Pokémon and give it back?',confirm:'{STR_VAR_1} can evolve into {STR_VAR_2}. Shall I do it?',success:'Here is your own Pokémon, safe and sound!'});
 return t;
}
function member(m,trade=false){
 check(m&&token(m.species,'SPECIES'),'Choose a native Pokémon.');
 const r={species:m.species};
 if(!trade){check(int(m.level,1,100),'Gift level must be 1–100.');r.level=m.level;}
 if(m.item){check(token(m.item,'ITEM'),'Invalid held item.');r.item=m.item;}
 if(m.nature){check(token(m.nature,'NATURE'),'Invalid nature.');r.nature=m.nature;}
 if(m.ability!==undefined&&m.ability!==null){check(int(m.ability,0,2),'Invalid native ability slot.');r.ability=m.ability;}
 if(m.ivs!==undefined){check(Array.isArray(m.ivs)&&m.ivs.length===6&&m.ivs.every(n=>int(n,0,31)),'IVs must be 0–31.');r.ivs=[...m.ivs];}
 if(m.evs!==undefined){check(!trade&&Array.isArray(m.evs)&&m.evs.length===6&&m.evs.every(n=>int(n,0,252))&&m.evs.reduce((a,b)=>a+b,0)<=510,'Gift EVs must total at most 510 (252 per stat).');r.evs=[...m.evs];}
 if(m.moves?.length){check(!trade&&Array.isArray(m.moves)&&m.moves.length<=4&&new Set(m.moves).size===m.moves.length&&m.moves.every(x=>token(x,'MOVE')),'Choose up to four distinct native gift moves.');r.moves=[...m.moves];if(m.allowNonstandard===true)r.allowNonstandard=true;}
 if(trade){r.ivs=r.ivs||[15,15,15,15,15,15];r.nature=r.nature||'NATURE_HARDY';r.ability=r.ability??0;}
 if(m.shiny!==undefined&&m.shiny!=='native'){check(!trade&&['always','never'].includes(m.shiny),'Invalid shiny mode.');r.shiny=m.shiny;}
 return r;
}
export function normalizeCreatureService(e){
 check(e&&int(e.slot,0,MAX_SERVICES-1)&&['gift','trade','tradeback'].includes(e.kind)&&typeof e.name==='string'&&e.name.trim()&&e.name.length<=50&&mapName(e.map)&&int(e.x,0,511)&&int(e.y,0,511)&&token(e.gfx,'OBJ_EVENT_GFX')&&directions.includes(e.facing),'Invalid NPC identity, map position or sprite.');
 check(e.dialogue&&SERVICE_DIALOGUE_KEYS.every(k=>typeof e.dialogue[k]==='string'&&e.dialogue[k].length>0&&e.dialogue[k].length<=420),'Each NPC message needs 1–420 characters.');
 check(typeof e.once==='boolean'&&int(e.fee,0,9999999),'Invalid repeatability or trade-back fee.');
 check(e.kind==='tradeback'?!e.once:e.fee===0,'Only trade-back services charge a fee; they are repeatable.');
 const r={slot:e.slot,kind:e.kind,name:e.name,map:e.map,x:e.x,y:e.y,gfx:e.gfx,facing:e.facing,once:e.once,fee:e.fee,dialogue:Object.fromEntries(SERVICE_DIALOGUE_KEYS.map(k=>[k,e.dialogue[k]]))};
 if(e.maxFriendship!==undefined)check(e.kind==='gift'&&typeof e.maxFriendship==='boolean','Only gifts may require maximum party happiness.');
 if(e.maxFriendship){check(typeof e.lockedDialogue==='string'&&e.lockedDialogue.trim()&&e.lockedDialogue.length<=420,'Write a locked-gift message.');r.maxFriendship=true;r.lockedDialogue=e.lockedDialogue;}
 if(e.kind!=='tradeback')r.member=member(e.member,e.kind==='trade');
 if(e.kind==='trade'){
  check(token(e.requested,'SPECIES')&&/^[A-Z0-9 ]{1,12}$/.test(e.nickname)&&/^[A-Z0-9 ]{1,10}$/.test(e.otName)&&['MALE','FEMALE'].includes(e.otGender),'Trade requires a requested species, nickname and native OT.');
  check(e.once,'New fixed native NPC trades are one-time only.');
  r.requested=e.requested;r.nickname=e.nickname;r.otName=e.otName;r.otGender=e.otGender;
 }
 return r;
}
const mapDocs=(f)=>{const out=new Map();for(const p of f.keys())if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){const n=p.split('/')[2];try{const d=doc(f,p);if(mapName(n)&&token(d.id,'MAP')&&Array.isArray(d.object_events)&&!d.shared_events_map&&!d.shared_scripts_map&&!d.object_events_no_include&&pathList(f,n).length)out.set(n,d.id);}catch{}}return out;};
const graphics=f=>[...new Set([...read(f,GFX).matchAll(/^\s*#define\s+(OBJ_EVENT_GFX_[A-Z0-9_]+)\s+\d+\s*$/gm)].map(m=>m[1]).filter(n=>/(WOMAN|GIRL|BOY|YOUNGSTER|LASS|OFFICER|MAN|CAMPER|HIKER|NURSE|FISHER|SCIENTIST|GENTLEMAN|LADY|BREEDER|BEAUTY|EXPERT|BUG_CATCHER|POKEMANIAC|ROCKET|GAMBLER|SUPER_NERD|SAILOR|ACE_TRAINER|CLERK)/.test(n)))].sort();
function catalog(f){
 const c=inspectSourceTrainerTeams(f,'pokeemerald')?.catalog,metadata=sourceTrainerSpeciesMetadata(f),slots=sourceTrainerSpeciesAbilitySlots(f);
 check(c&&metadata.size,'Verified species and native item/move data unavailable.');
 return {species:[...metadata.keys()].filter(v=>c.species.has(v)).sort(),slots,trainer:c,maps:mapDocs(f),gfx:graphics(f)};
}
function textValue(s,m,c){const raw=s.replaceAll('\r\n','\n').replace(/\n\s*\n/g,'\\p').replace(/\n/g,' ').trim(),fit=fitFieldDialogue(raw,m,{'{STR_VAR_1}':m.nameWidth*m.pokemonLength,'{STR_VAR_2}':m.nameWidth*m.pokemonLength});validateDialogueText(fit,c);check(!/(^|[^\\])["$]/.test(fit),'Use normal dialogue without literal assembler quotes or end markers.');return fit;}
function tradeIdentity(f,e){const n=Number(read(f,'include/constants/pokemon.h').match(new RegExp('^#define\\s+'+e.member.nature+'\\s+(\\d+)\\b','m'))?.[1]);check(int(n,0,24),'Native trade nature unavailable.');let pid=0x17000000+e.slot*0x1000;pid+=(n-pid%25+25)%25;return {pid,ot:0x42000000+e.slot*0x100+0x99};}
const nativeStatOrder=a=>a?[0,1,2,5,3,4].map(i=>a[i]):Array(6).fill('');
export function giftCommand(m){
 const fields=[m.species,m.level,m.item||'','',m.nature||'',m.ability??'','',...nativeStatOrder(m.evs),...nativeStatOrder(m.ivs),...Array.from({length:4},(_,i)=>m.moves?.[i]||''),m.shiny==='always'?'SHINY_MODE_ALWAYS':m.shiny==='never'?'SHINY_MODE_NEVER':''];
 while(fields.at(-1)==='')fields.pop();return '\tgivemon '+fields.join(', ')+'\n';
}
function nativeScript(f,e){
 const metrics=readFieldDialogueMetrics(f),charmap=read(f,'charmap.txt'),l=label(e.slot),s=k=>l+'_'+k;
 check(metrics,'Native field dialogue measurements unavailable.');
 const dialog={...e.dialogue};
 if(e.kind==='tradeback')dialog.confirm+=' The fee is '+e.fee+'.';
 const t=Object.fromEntries(SERVICE_DIALOGUE_KEYS.map(k=>[k,textValue(dialog[k],metrics,charmap)]));if(e.maxFriendship)t.locked=textValue(e.lockedDialogue,metrics,charmap);
 let body='\n// Begin PokéBacon creature service '+e.slot+' '+e.kind+'\n'+l+'::\n\tlock\n\tfaceplayer\n';
 const goto=(condition,k)=>'\t'+condition+', '+s(k)+'\n',msg=(k,yes=false)=>'\tmsgbox '+s('Text_'+k)+', '+(yes?'MSGBOX_YESNO':'MSGBOX_DEFAULT')+'\n',end=()=> '\trelease\n\tend\n';
 if(e.once)body+='\tgoto_if_set '+flag(e.slot)+', '+s('After')+'\n';
 if(e.kind==='trade'){
  body+='\tsetvar VAR_0x8005, '+tradeID(e.slot)+'\n\tspecialvar VAR_0x8009, GetInGameTradeSpeciesInfo\n';
 }
 if(e.maxFriendship)body+='\tcallnative PBCreatureGiftMaxFriendship, 1\n'+goto('goto_if_eq VAR_RESULT, FALSE','Locked');
 body+=msg('offer',true)+goto('goto_if_eq VAR_RESULT, NO','Decline');
 if(e.kind==='gift'){
  if(e.maxFriendship)body+='\tcallnative PBCreatureGiftMaxFriendship, 1\n'+goto('goto_if_eq VAR_RESULT, FALSE','Locked');
  body+=giftCommand(e.member)+goto('goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY','Party')+goto('goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC','PC')+'\tgoto '+s('Full')+'\n';
  for(const k of ['Party','PC'])body+='\n'+s(k)+'::\n'+(e.once?'\tsetflag '+flag(e.slot)+'\n':'')+'\tplayfanfare MUS_LEVEL_UP\n'+msg(k.toLowerCase())+'\twaitfanfare\n'+end();
  body+='\n'+s('Full')+'::\n'+msg('full')+end();
 }else{
  body+='\tspecial ChoosePartyMon\n\twaitstate\n\tlock\n\tfaceplayer\n'+goto('goto_if_ge VAR_0x8004, PARTY_SIZE','Decline');
  if(e.kind==='trade'){
   body+='\tspecialvar VAR_RESULT, GetTradeSpecies\n'+goto('goto_if_ne VAR_RESULT, '+e.requested,'Wrong');
   // Engine trade slot is 8004; trade ID is 8005. Do not reproduce legacy Norma script reversal.
   body+='\tsetvar VAR_0x8005, '+tradeID(e.slot)+'\n\tspecial CreateInGameTradePokemon\n\tspecial DoInGameTradeScene\n\twaitstate\n\tlock\n\tfaceplayer\n\tcallnative PBCreatureVerifyTradeReceipt, 1\n\t.4byte '+tradeIdentity(f,e).pid+'\n\t.4byte '+tradeIdentity(f,e).ot+'\n'+goto('goto_if_eq VAR_RESULT, FALSE','Wrong')+'\tsetflag '+flag(e.slot)+'\n'+msg('success')+end()+'\n'+s('Wrong')+'::\n'+msg('wrong')+end();
  }else{
   const checkResult=()=>goto('goto_if_eq VAR_RESULT, 2','Funds')+goto('goto_if_ne VAR_RESULT, 1','NotEvo');
   body+='\tcallnative PBCreatureTradeBackPreview, 1\n\t.4byte '+e.fee+'\n'+checkResult()+msg('confirm',true)+goto('goto_if_eq VAR_RESULT, NO','Decline')+'\tcallnative PBCreatureTradeBackCommit, 1\n\t.4byte '+e.fee+'\n'+checkResult()+msg('success')+end()+'\n'+s('Funds')+'::\n'+msg('funds')+end()+'\n'+s('NotEvo')+'::\n'+msg('notEvo')+end();
  }
 }
 body+='\n'+s('Decline')+'::\n'+msg('decline')+end();
 if(e.once)body+='\n'+s('After')+'::\n'+msg('after')+end();
 if(e.maxFriendship)body+='\n'+s('Locked')+'::\n'+msg('locked')+end();
 for(const k of [...SERVICE_DIALOGUE_KEYS,...(e.maxFriendship?['locked']:[])])body+='\n'+s('Text_'+k)+'::\n\t.string "'+t[k]+'$"\n';
 return body+'// End PokéBacon creature service '+e.slot+'\n';
}
const object=e=>({type:'object',local_id:local(e.slot),graphics_id:e.gfx,x:e.x,y:e.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_'+e.facing.toUpperCase(),movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:label(e.slot),flag:'0'});
function placement(f,e,d){
 const v=sourceMapView(f,e.map),rules=sourceMapWalkingCatalogue(f,e.map);check(v&&rules&&!d.shared_events_map&&!d.shared_scripts_map&&!d.object_events_no_include,'Shared event table is not a safe new NPC target.');
 check(['object_events','warp_events','coord_events','bg_events'].every(k=>Array.isArray(d[k]))&&d.object_events.length+1<=64,'Native map object capacity or table shape differs.');
 const occupied=(x,y)=>['object_events','warp_events','coord_events','bg_events'].some(k=>d[k].some(o=>o.x===x&&o.y===y));
 const ordinary=(x,y)=>{if(x<0||y<0||x>=v.width||y>=v.height)return false;const b=v.blocks[y*v.width+x],r=rules.get(blockMetatile(b));return blockCollision(b)===0&&blockElevation(b)===3&&r?.behavior===0;};
 const trainerSight=(x,y)=>d.object_events.some(o=>{if(o.trainer_type!=='TRAINER_TYPE_NORMAL')return false;const n=Number(o.trainer_sight_or_berry_tree_id),dir=/^MOVEMENT_TYPE_FACE_(UP|DOWN|LEFT|RIGHT)$/.exec(o.movement_type)?.[1]?.toLowerCase();if(!int(n,1,10))return false;if(!dir)return Math.abs(x-o.x)+Math.abs(y-o.y)<=n;const [dx,dy]=delta[dir];for(let i=1;i<=n;i++)if(o.x+i*dx===x&&o.y+i*dy===y)return true;return false;});
 // Native BG1 covers object event sprites. Normal and split metatiles
 // put their upper plane on BG1; covered metatiles put it on BG2 below
 // sprites. A zero tile ID is the transparent plane in this profile.
 // Conservatively refuse nonzero upper art on the feet or head cell rather
 // than claim that collision-zero always means a visible gift character.
 const clearForeground=(x,y)=>{if(x<0||y<0||x>=v.width||y>=v.height)return false;const r=rules.get(blockMetatile(v.blocks[y*v.width+x]));if(!r)return false;if(r.layer===1)return true;if(![0,2].includes(r.layer))return false;const a=String(r.art??'').split(',').map(Number);return a.length===16&&a.every(n=>int(n,0,255))&&[8,10,12,14].every(i=>((a[i]|a[i+1]<<8)&1023)===0);};
 for(const p of [e]){
  check(ordinary(p.x,p.y)&&!occupied(p.x,p.y)&&!trainerSight(p.x,p.y),'NPC tile '+p.x+','+p.y+' is not vacant ordinary ground outside native trainer sight.');
  check(clearForeground(p.x,p.y)&&clearForeground(p.x,p.y-1),'Native upper artwork may hide the gift sprite at '+p.x+','+p.y+'. Choose a visible tile away from roofs or tree canopies.');
 }
 const future=occupied;
 check(Object.values(delta).some(([dx,dy])=>ordinary(e.x+dx,e.y+dy)&&!future(e.x+dx,e.y+dy)),'NPC has no walkable interaction approach.');
}
function validateEntry(e,f,c){
 check(c.maps.has(e.map)&&c.gfx.includes(e.gfx),'Choose a verified independent map and native NPC graphic.');
 if(e.kind==='tradeback')return;
 const m=e.member;
 check(c.species.includes(m.species),'Pokémon is not enabled in the reviewed native source configurations.');
 if(m.item){check(c.trainer.items.has(m.item),'Held item not in this native catalogue.');if(e.kind==='trade')check(!/(?:_MAIL|MAIL_)\b/.test(m.item)&&!m.item.includes('MAIL'),'This normal trade editor cannot generate native mail records.');}
 if(m.nature)check(c.trainer.nature.has(m.nature),'Nature not in this native catalogue.');
 if(m.ability!==undefined)check(c.slots.get(m.species)?.has(m.ability),'This native ability slot is not verified for the selected species.');
 if(m.moves?.length){const methods=sourceTrainerLearnMethods(f,m.species),native=trainerNativeMoves(f);check(m.moves.every(x=>native.has(x)&& (m.allowNonstandard||methods?.labels.has(x)||c.trainer.movesBySpecies.get(m.species)?.has(x))),'Choose reviewed learnable moves, or explicitly allow other native moves.');}
 if(e.kind==='trade')check(c.species.includes(e.requested),'The requested Pokémon must be enabled in the reviewed source.');
}
const TRADE_BEGIN='    // Begin PokéBacon custom in-game trade IDs\n',TRADE_END='    // End PokéBacon custom in-game trade IDs\n',TABLE_BEGIN='    // Begin PokéBacon custom in-game trade records\n',TABLE_END='    // End PokéBacon custom in-game trade records\n';
function stripGenerated(text,start,end,table=false){
 const a=text.indexOf(start),b=text.indexOf(end);
 if(a<0&&b<0)return text;
 check(a>=0&&b>a&&text.indexOf(start,a+1)<0&&text.indexOf(end,b+1)<0,'Custom trade data markers are inconsistent.');
 if(table)check(text.slice(a-2,a)===' ,'.trim()+ '\n','Custom trade table delimiter differs.');
 return text.slice(0,table?a-2:a)+text.slice(b+end.length);
}
function tradeRows(f,entries,baseHeader,baseTable){
 const trades=entries.filter(e=>e.kind==='trade');if(!trades.length)return {header:baseHeader,table:baseTable};
 const delim='    INGAME_TRADE_SEEL,\n};';check(baseHeader.split(delim).length===2,'Native trade enum anchor changed.');
 const header=baseHeader.replace(delim,'    INGAME_TRADE_SEEL,\n'+TRADE_BEGIN+trades.map(e=>'    '+tradeID(e.slot)+',\n').join('')+TRADE_END+'};');
 const at=baseTable.indexOf('static const struct InGameTrade sIngameTrades[]'),end=baseTable.indexOf('\n};',at);check(at>=0&&end>=0&&baseTable.slice(end-5,end).trim()==='}','Native trade table anchor changed.');
 const natureNums=new Map([...read(f,'include/constants/pokemon.h').matchAll(/^#define\s+(NATURE_[A-Z0-9_]+)\s+(\d+)\b/gm)].map(m=>[m[1],+m[2]]));
 const rows=trades.map(e=>{
  const m=e.member,{pid,ot}=tradeIdentity(f,e);
  return '    ['+tradeID(e.slot)+'] =\n    {\n        .nickname = _("'+e.nickname+'"),\n        .species = '+m.species+',\n        .ivs = {'+nativeStatOrder(m.ivs).join(', ')+'},\n        .abilityNum = '+m.ability+',\n        .otId = '+ot+',\n        .conditions = {0, 0, 0, 0, 0},\n        .personality = '+pid+',\n        .heldItem = '+(m.item||'ITEM_NONE')+',\n        .mailNum = 255,\n        .otName = _("'+e.otName+'"),\n        .otGender = '+e.otGender+',\n        .sheen = 0,\n        .requestedSpecies = '+e.requested+'\n    },\n';
 }).join('');
 const table=baseTable.slice(0,end)+',\n'+TABLE_BEGIN+rows+TABLE_END+baseTable.slice(end+1);
 return {header,table};
}
function stripTable(text){const a=text.indexOf(TABLE_BEGIN),b=text.indexOf(TABLE_END);if(a<0&&b<0)return text;check(a>=2&&b>a&&text.slice(a-2,a)===',\n'&&text.indexOf(TABLE_BEGIN,a+1)<0&&text.indexOf(TABLE_END,b+1)<0,'Custom trade record markers or delimiter changed.');return text.slice(0,a-2)+'\n'+text.slice(b+TABLE_END.length);}
function registry(f){if(!f.has(SERVICE_META))return [];const m=doc(f,SERVICE_META);check(m.version===1&&m.profile===REVIEWED_CREATURE_SERVICE_PROFILE.id&&Array.isArray(m.entries)&&m.entries.length<=MAX_SERVICES,'Unreviewed native creature registry.');check(m.entries.every((e,i)=>same(normalizeCreatureService(e),e)&&e.slot===i),'Native creature registry differs.');return m.entries;}
function closure(f){const todo=[SCRIPT],seen=new Set();while(todo.length){const p=todo.pop();if(seen.has(p))continue;seen.add(p);check(f.has(p),'Missing event script include: '+p);for(const m of read(f,p).matchAll(/\.include\s+"([^"]+)"/g))todo.push(m[1]);}return seen;}
const reserved=/^(?:0x0*f8[0-9a-f]|396[89]|397[0-9]|398[0-3])$/i,flagsUsed='(?:0x0*f8[0-9a-f]|396[89]|397[0-9]|398[0-3])';
function assertReserved(f,entries,scripts){
 const byPath=new Map();for(const e of entries)for(const p of pathList(f,e.map)){const list=byPath.get(p)||[];list.push(nativeScript(f,e));byPath.set(p,list);}
 for(const [p,b]of f){
  if(!(b instanceof Uint8Array)||p===SERVICE_META||p===CREATURE_SERVICE_RUNTIME)continue;
  if(/^include\/constants\/.*\.h$/.test(p)){
   check(!new RegExp('^\\s*#define\\s+(?:FLAG_|PY_)[A-Z0-9_]+\\s+'+flagsUsed+'\\b','gmi').test(sourceText(b)),'Reserved creature-service flag already defined: '+p);
  }else if(scripts.has(p)){
   let t=sourceText(b);for(const s of byPath.get(p)||[]){check(t.split(s).length===2,'Installed NPC script changed: '+p);t=t.replace(s,'');}
   check(!new RegExp('^\\s*(?:setflag|clearflag|checkflag|goto_if_set|goto_if_unset)\\s+'+flagsUsed+'\\b','gmi').test(t),'Reserved creature-service flag in unrelated script: '+p);
  }else if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){
   const m=doc(f,p);for(const e of [...(m.object_events||[]),...(m.bg_events||[])])check(!reserved.test(String(e.flag??e.event_flag??'')),'Reserved creature-service flag in unrelated map: '+p);
  }else if(/^src\/.*\.c$/.test(p)){
   check(!new RegExp('\\bFlag(?:Get|Set|Clear)\\(\\s*'+flagsUsed+'\\b','gi').test(sourceText(b)),'Reserved creature-service flag used by native code: '+p);
  }
 }
}
function stageProfile(f,engine,profile=REVIEWED_CREATURE_SERVICE_PROFILE){
 check(engine==='pokeemerald'&&f instanceof Map,'Attach the reviewed Yellow/H&S source ZIP.');
 for(const [p,h]of Object.entries(profile.pins))check(hash(p===NATIVE_TRADE_C?sourceBytes(originalNativeTradeSource(read(f,p))):f.get(p))===h,'Native implementation drifted: '+p);
 const camp=read(f,CAMP);check(/#define PY_PROGRESSION_FLAG_BASE\s+0xE70\b/i.test(camp)&&/#define PY_PROGRESSION_FLAG_BYTES\s+64\b/.test(camp),'Reviewed persistent flag bank unavailable.');
 const entries=registry(f),head=read(f,TRADE_HEADER),table=read(f,TRADE_TABLE),baseHeader=stripGenerated(head,TRADE_BEGIN,TRADE_END),baseTable=stripTable(table);
 check(hash(sourceBytes(baseHeader))===profile.tradeHeader&&hash(sourceBytes(baseTable))===profile.tradeTable,'Native in-game trade table or ID layout drifted.');
 if(entries.some(e=>e.kind==='trade'))check(read(f,NATIVE_TRADE_C)===fixedNativeTradeSource(read(f,NATIVE_TRADE_C)),'Native one-way trade slot repair not installed.');
 const expectedTrade=tradeRows(f,entries,baseHeader,baseTable);check(head===expectedTrade.header&&table===expectedTrade.table,'Installed trade table differs from registry.');
 const has=entries.some(e=>e.kind!=='gift'||e.maxFriendship);check(has?read(f,CREATURE_SERVICE_RUNTIME)===CREATURE_SERVICE_C:!f.has(CREATURE_SERVICE_RUNTIME),'Native trade-back runtime missing or changed.');
 for(const e of entries){const p=mapPath(e.map),d=doc(f,p),objects=d.object_events.filter(x=>x.local_id===local(e.slot));check(objects.length===1&&same(object(e),objects[0]),'Installed NPC object differs: '+e.name);}
 return {entries,baseHeader,baseTable,remaining:MAX_SERVICES-entries.length};
}
const availableCache=new WeakMap(),inspectionCache=new WeakMap();
export function sourceCreatureServicesAvailable(f,engine){if(!(f instanceof Map)||engine!=='pokeemerald')return false;if(availableCache.has(f))return availableCache.get(f);try{stageProfile(f,engine);availableCache.set(f,true);return true;}catch{availableCache.set(f,false);return false;}}
export function inspectSourceCreatureServices(f,engine,{fresh=false}={}){if(!sourceCreatureServicesAvailable(f,engine))return null;if(!fresh&&inspectionCache.has(f))return inspectionCache.get(f);const p=stageProfile(f,engine),c=catalog(f);assertReserved(f,p.entries,closure(f));const result={...p,catalog:c};inspectionCache.set(f,result);return result;}
const bindings=(f,entries)=>[...new Set([SCRIPT,TRADE_HEADER,TRADE_TABLE,NATIVE_TRADE_C,...entries.flatMap(e=>[mapPath(e.map),...pathList(f,e.map)]),...(f.has(SERVICE_META)?[SERVICE_META]:[]),...(f.has(CREATURE_SERVICE_RUNTIME)?[CREATURE_SERVICE_RUNTIME]:[])])].sort().map(p=>({path:p,digest:hash(f.get(p))}));
export function validateSourceCreatureServices(s){const q=s.sourceCreatureServices;if(q===undefined)return;check(q?.version===1&&q.profile===REVIEWED_CREATURE_SERVICE_PROFILE.id&&Array.isArray(q.entries)&&q.entries.length>=1&&q.entries.length<=MAX_SERVICES&&q.entries.every(e=>same(normalizeCreatureService(e),e))&&new Set(q.entries.map(e=>e.slot)).size===q.entries.length&&Array.isArray(q.bindings)&&q.bindings.every(b=>typeof b.path==='string'&&/^[a-f0-9]{64}$/.test(b.digest)),'Invalid queued creature service settings.');}
export function queueSourceCreatureServices(f,engine,plans){const v=inspectSourceCreatureServices(f,engine,{fresh:true});check(v,'Attach the matching reviewed native source ZIP.');const entries=plans.map(normalizeCreatureService);check(entries.length&&entries.length<=v.remaining&&entries.every((e,i)=>e.slot===v.entries.length+i),'Use consecutive free creature service slots.');
 const docs=new Map();for(const e of entries){validateEntry(e,f,v.catalog);const p=mapPath(e.map),d=docs.get(p)||doc(f,p);placement(f,e,d);check(!d.object_events.some(x=>x.local_id===local(e.slot)||x.script===label(e.slot)),'NPC ID or script already used.');check(pathList(f,e.map).every(p=>!read(f,p).includes(label(e.slot)+'::')),'NPC script label already present.');nativeScript(f,e);d.object_events.push(object(e));docs.set(p,d);}
 const q={version:1,profile:REVIEWED_CREATURE_SERVICE_PROFILE.id,entries,bindings:bindings(f,entries)};validateSourceCreatureServices({sourceCreatureServices:q});return q;
}
export function applySourceCreatureServices(original,files,engine,s){validateSourceCreatureServices(s);const q=s.sourceCreatureServices;if(!q)return files;const expected=queueSourceCreatureServices(original,engine,q.entries);check(same(expected,q),'Queued creature service bindings changed. Reopen and review.');
 check(same(bindings(files,q.entries),q.bindings),'Other edits changed the same map, scripts or trade table. Export and reattach them first.');
 const v=inspectSourceCreatureServices(files,engine,{fresh:true});check(v,'Native creature service profile changed.');const out=new Map(files),docs=new Map(),scripts=new Map();
 for(const e of q.entries){const p=mapPath(e.map),d=docs.get(p)||doc(files,p);placement(files,e,d);d.object_events.push(object(e));docs.set(p,d);
 for(const p of pathList(files,e.map)){let t=scripts.get(p)||read(files,p);t+='\n'+nativeScript(files,e);scripts.set(p,t);}}
 for(const [p,d]of docs)out.set(p,sourceBytes(JSON.stringify(d,null,2)+'\n'));for(const [p,t]of scripts)out.set(p,sourceBytes(t));
 const entries=[...v.entries,...q.entries];out.set(SERVICE_META,sourceBytes(JSON.stringify({version:1,profile:REVIEWED_CREATURE_SERVICE_PROFILE.id,entries},null,2)+'\n'));
 const tr=tradeRows(files,entries,v.baseHeader,v.baseTable);if(tr.header!==read(files,TRADE_HEADER))out.set(TRADE_HEADER,sourceBytes(tr.header));if(tr.table!==read(files,TRADE_TABLE))out.set(TRADE_TABLE,sourceBytes(tr.table));
 if(entries.some(e=>e.kind==='trade'))out.set(NATIVE_TRADE_C,sourceBytes(fixedNativeTradeSource(read(files,NATIVE_TRADE_C))));
 if(entries.some(e=>e.kind!=='gift'||e.maxFriendship))out.set(CREATURE_SERVICE_RUNTIME,sourceBytes(CREATURE_SERVICE_C));
 check(inspectSourceCreatureServices(out,engine)?.entries.length===entries.length,'Native creature service export verification failed.');return out;
}
// Source map JSON or an exact unmodified ROM map identity, never a display-name match.
export function resolveSourceCreatureServiceCanvasMap(f,engine,map,x,y){
 const c=inspectSourceCreatureServices(f,engine)?.catalog;check(c,'Attach the matching reviewed source ZIP.');
 const groups=doc(f,'data/maps/map_groups.json');let name;
 if(map.sourceCanvasBinding){check(!map.sourceCanvasBinding.stateId,'Choose the original map, not an alternate state.');name=map.sourceCanvasBinding.name;}else if(map.sourceImport)name=map.sourceImport.name;
 else if(map.rom&&!map.rom.isCopy){const r=map.rom;check(int(r.bank,0,groups.group_order.length-1)&&int(r.index,0,255)&&r.key===r.bank+'.'+r.index,'Map JSON has no verified native map identity.');name=groups[groups.group_order[r.bank]]?.[r.index];}
 check(c.maps.has(name),'Choose a native map with an independent script owner.');
 const v=sourceMapView(f,name);check(map.width===v.width&&map.height===v.height&&int(x,0,v.width-1)&&int(y,0,v.height-1),'Map dimensions or coordinates do not match the attached source.');
 if(map.sourceCanvasBinding){const b=map.sourceCanvasBinding;check(b.layout===v.layout&&b.blockdata===v.blockdata&&same(b.original,v.blocks),'The native base map geometry has changed.');check(!(b.eventPins||[]).some(p=>p.x===x&&p.y===y),'Choose a vacant tile. Existing NPC actions must be preserved.');}
 else if(map.sourceImport)check(map.sourceImport.primary===v.primaryTileset&&map.sourceImport.secondary===v.secondaryTileset,'Native tilesets do not match the attached source.');
 else {const r=map.rom;check(r.originalWidth===v.width&&r.originalHeight===v.height&&Array.isArray(r.originalBlocks)&&r.originalBlocks.length===v.blocks.length&&!r.originalBlocks.some((b,i)=>b!==v.blocks[i]),'Original map blocks differ. Attach the matching source ZIP.');}
 check(!(map.markers||[]).some(m=>m.x===x&&m.y===y)&&!(map.fieldObjects||[]).some(m=>m.x===x&&m.y===y),'Choose an empty tile, not an existing event or field object.');
 const rule=map.movement?.[y*v.width+x];check(!rule||!(rule.collision>0||rule.elevation!==undefined&&rule.elevation!==3||!['original','walk'].includes(rule.mode)),'The edited tile is not ordinary walkable ground.');
 return {name,x,y};
}
