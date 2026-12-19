// Asset/engine compatibility check, not a binary patch. These exact affected
// sources were taken from pret/pokefirered ce6406d. Do not overwrite a hack's
// existing item, script or evolution implementations if any contract differs.
import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';

const evo='src/data/pokemon/evolution.h',items='src/data/items.json',effects='src/data/pokemon/item_effects.h',constants='include/constants/items.h';
const icons='src/data/item_icon_table.h',mart='data/maps/ViridianCity_Mart/scripts.inc';
const common={[evo]:0x720c0c39,[items]:0x545e39bb,[effects]:0x255c646c,[constants]:0xe07b2cb6,'src/pokemon.c':0x486de9e8,'src/party_menu.c':0xd8a1c328};
const cableOnly={[icons]:0x9f333199,[mart]:0xbed91a9e};
const heldItems=['ITEM_KINGS_ROCK','ITEM_DEEP_SEA_TOOTH','ITEM_DEEP_SEA_SCALE','ITEM_METAL_COAT','ITEM_DRAGON_SCALE','ITEM_UP_GRADE'];
const simpleTargets=['SPECIES_ALAKAZAM','SPECIES_MACHAMP','SPECIES_GOLEM','SPECIES_GENGAR'];
const heldID=evo+'::POKEBACON_USE_TRADE_ITEMS',cableID=evo+'::POKEBACON_LINK_CABLE';
const hasProfile=(files,p)=>Object.entries(p).every(([path,expected])=>files.has(path)&&crc32(files.get(path))===expected);

export function isFireRedTradeOption(id){return id===heldID||id===cableID;}
export function fireRedTradeOptions(files,engine){
 if(engine!=='pokefirered'||!hasProfile(files,common))return [];
 const row=(id,label,description)=>({id,label,description,name:id.split('::')[1],path:evo,type:'boolean',value:false,locked:false,category:'Evolution options'});
 return [
  row(heldID,'Use trade items from the Bag','Use the original item directly instead of trading. Held effects and the National Dex gate still apply.'),
  ...(hasProfile(files,cableOnly)?[row(cableID,'Add Link Cable item','Viridian Mart sells a single-use Link Cable for 2,100 after Oak’s parcel. It replaces plain trade evolutions only.')]:[]),
 ];
}

function once(text,anchor,replacement){
 if(text.split(anchor).length!==2)throw Error('FireRed trade evolution source does not match the verified layout.');
 return text.replace(anchor,replacement);
}
export function applyFireRedTradeOptions(files,rows,changes){
 const held=changes[heldID]===true,cable=changes[cableID]===true;
 if(!held&&!cable)return files;
 const available=new Set(fireRedTradeOptions(files,'pokefirered').map(x=>x.id));
 if(held&&!available.has(heldID)||cable&&!available.has(cableID)||rows.some(r=>isFireRedTradeOption(r.id)&&r.locked))throw Error('A selected FireRed trade evolution option is unsupported.');
 const out=new Map(files);
 const get=p=>sourceText(files.get(p)),put=(p,s)=>out.set(p,sourceBytes(s));
 const data=JSON.parse(get(items)),used=[...(held?heldItems:[]),...(cable?['ITEM_LINK_CABLE']:[])];
 let evolution=get(evo);
 if(held){
  let matched=0;
  evolution=evolution.replace(/\{EVO_TRADE_ITEM, (ITEM_[A-Z_]+), (SPECIES_[A-Z_0-9]+)\}/g,(m,item,target)=>{
   if(!heldItems.includes(item))return m;matched++;return '{EVO_ITEM, '+item+', '+target+'}';
  });
  if(matched!==8)throw Error('Expected eight FireRed held-item evolution routes.');
  for(const item of data.items.filter(i=>heldItems.includes(i.itemId))){
   item.type='ITEM_TYPE_PARTY_MENU';
   item.fieldUseFunc='FieldUseFunc_EvoItem';
  }
 }
 let itemHeader=get(constants);
 if(cable){
  for(const target of simpleTargets)evolution=once(evolution,'{EVO_TRADE, 0, '+target+'}','{EVO_ITEM, ITEM_LINK_CABLE, '+target+'}');
  const empty=data.items[240];
  if(data.items.length!==375||empty?.itemId!=='ITEM_NONE'||empty.price!==0||data.items.some(i=>i.itemId==='ITEM_LINK_CABLE'))throw Error('Link Cable requires the reserved empty FireRed item slot.');
  data.items[240]={...empty,english:'LINK CABLE',itemId:'ITEM_LINK_CABLE',price:2100,description_english:'A cable that makes certain\\nPOKéMON evolve without\\nhaving to trade them.',type:'ITEM_TYPE_PARTY_MENU',fieldUseFunc:'FieldUseFunc_EvoItem'};
  itemHeader=once(itemHeader,'#define ITEM_0F0 240\n','#define ITEM_0F0 240\n#define ITEM_LINK_CABLE ITEM_0F0\n');
  // Use the existing electronic-item art; leave the VS Seeker itself unchanged.
  const original='    [ITEM_0F0]            = {gItemIcon_QuestionMark, gItemIconPalette_QuestionMark},';
  put(icons,once(get(icons),original,'    [ITEM_LINK_CABLE]     = {gItemIcon_VSSeeker, gItemIconPalette_VSSeeker},'));
  const last='\t.2byte ITEM_PARALYZE_HEAL\n\t.2byte ITEM_NONE';
  put(mart,once(get(mart),last,'\t.2byte ITEM_PARALYZE_HEAL\n\t.2byte ITEM_LINK_CABLE\n\t.2byte ITEM_NONE'));
 }
 put(evo,evolution);
 put(items,JSON.stringify(data,null,2)+'\n');
 const test='#define IS_POKEMON_ITEM(item) ((item) >= ITEM_POTION && (item) <= MAX_BERRY_INDEX)';
 put(constants,once(itemHeader,test,'#define IS_POKEMON_ITEM(item) (((item) >= ITEM_POTION && (item) <= MAX_BERRY_INDEX) || '+used.map(i=>'(item) == '+i).join(' || ')+')'));
 const tail='    [LAST_BERRY_INDEX - ITEM_POTION]   = NULL,\n';
 put(effects,once(get(effects),tail,tail+used.map(i=>'    ['+i+' - ITEM_POTION] = sItemEffect_MoonStone,\n').join('')));
 return out;
}

const clockFile='src/play_time.c',clockHeader='include/play_time.h',pokemonFile='src/pokemon.c';
const clockID=clockFile+'::POKEBACON_WORLD_CLOCK';
const clockProfile={[clockFile]:0xb3ccde89,[clockHeader]:0x5227e9c6,[pokemonFile]:0x486de9e8};
export const isFireRedClockOption=id=>id===clockID;
export function fireRedClockOptions(files,engine){
 return engine==='pokefirered'&&hasProfile(files,clockProfile)?[{id:clockID,label:'One-hour day/night cycle',description:'Advanced by active in-game time, starting at 08:00. Restores Espeon and Umbreon friendship evolutions. Does not change lighting or encounters.',name:'POKEBACON_WORLD_CLOCK',path:clockFile,type:'boolean',value:false,locked:false,category:'Starting options'}]:[];
}
export function applyFireRedClockOption(files,changes){
 if(changes[clockID]!==true)return files;
 if(!hasProfile(files,clockProfile))throw Error('The FireRed clock option requires the verified native evolution and play-time source.');
 const out=new Map(files),get=p=>sourceText(files.get(p)),put=(p,s)=>out.set(p,sourceBytes(s));
 const marker='void PlayTimeCounter_SetToMax(void);';
 put(clockHeader,once(get(clockHeader),marker,marker+'\n\nu16 GetWorldClockMinute(void);\nbool8 WorldClockIsDay(void);'));
 put(clockFile,get(clockFile)+
 '\nu16 GetWorldClockMinute(void)\n{\n    u32 seconds = 60u * gSaveBlock2Ptr->playTimeMinutes + gSaveBlock2Ptr->playTimeSeconds;\n    u32 frames = 60u * seconds + gSaveBlock2Ptr->playTimeVBlanks;\n    return (8u * 60u + frames / 150u) % (24u * 60u);\n}\n\nbool8 WorldClockIsDay(void)\n{\n    u16 minute = GetWorldClockMinute();\n    return minute >= 6u * 60u && minute < 18u * 60u;\n}\n');
 let source=once(get(pokemonFile),'#include "overworld.h"','#include "overworld.h"\n#include "play_time.h"');
 source=once(source,'            // FR/LG removed the time of day evolutions due to having no RTC.\n','            // Use the saved gameplay clock instead of cartridge RTC.\n');
 for(const [phase,cond] of [['DAY','WorldClockIsDay()'],['NIGHT','!WorldClockIsDay()']]){
  const r=new RegExp('(            case EVO_FRIENDSHIP_'+phase+':\\n)                /\\*\\n[\\s\\S]*?                \\*/\\n(                break;)','g');
  if([...source.matchAll(r)].length!==1)throw Error('FireRed time-of-day evolution case missing or ambiguous.');
  source=source.replace(r,(_,label,stop)=>label+'                if ('+cond+' && friendship >= 220)\n                    targetSpecies = gEvolutionTable[species][i].targetSpecies;\n'+stop);
 }
 put(pokemonFile,source);
 return out;
}
