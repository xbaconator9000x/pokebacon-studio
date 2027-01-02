const enc=new TextEncoder(), dec=new TextDecoder();
const active='data/pikayellow/maps/CeladonCity_GameCorner_PrizeRoom_Frlg/scripts.inc', later='data/maps/CeladonCity_GameCorner_hns/';
const base='CeladonCity_GameCorner_PrizeRoom_EventScript_', txt='CeladonCity_GameCorner_PrizeRoom_Text_', prefix='PBCeladonPrizes_';
const marker='@ POKEBACON_CELADON_PRIZES_V1';
const get=(files,p)=>dec.decode(files.get(p)||new Uint8Array());
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const groups=['mon','tm','held','evolution','fossil'];
export function prizeProfile(files){
 const a=get(files,active), t=get(files,'include/constants/tms_hms.h').split('#else')[0], m=get(files,later+'map.json');
 if(!a.includes('CheckReceivedMon::')||!a.includes('FLAG_PY_FRLG_GOT_COIN_CASE')||!t.includes('#if IS_HNS')||!m.includes('GoldenrodCity_GameCorner_PrizeRoom_EventScript_PrizeClerkMons')&&!m.includes(prefix+'Mons'))return null;
 const species=new Set([...get(files,'include/constants/species.h').matchAll(/^#define\s+SPECIES_([A-Z0-9_]+)\s+\d+/gm)].map(m=>m[1]));
 const items=new Set([...get(files,'include/constants/items.h').matchAll(/^\s*ITEM_([A-Z0-9_]+)\s*=/gm)].map(m=>m[1]));
 const tm=new Map([...t.split('#define FOREACH_HM')[0].matchAll(/F\(([A-Z0-9_]+)\)/g)].map((m,i)=>[m[1],i+1]));
 return {species,items,tm,installed:a.includes(marker)};
}
export function validateSourcePrizeCatalog(s){
 if(!s.sourcePrizeCatalog)return;
 const p=s.sourcePrizeCatalog;
 if(p.version!==1||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>100)throw Error('Invalid prize catalogue.');
 const seen=new Set();
 for(const r of p.rows){
  if(!groups.includes(r.kind)||!(/^[A-Z0-9_]+$/.test(r.id))||!(/^[A-Za-z0-9 .'-]{1,20}$/.test(r.name))||!integer(r.coins,1,9999)||typeof r.late!=='boolean'||r.kind==='mon'&&!integer(r.level,1,100)||r.kind!=='mon'&&r.level!==undefined)throw Error('Invalid prize row: '+r.name);
  const key=r.kind==='mon'?'mon:'+r.id:'item:'+r.id;
  if(seen.has(key))throw Error('Duplicate prize: '+r.name);seen.add(key);
 }
}
export function applySourcePrizeCatalog(original,files,s){
 if(!s.sourcePrizeCatalog)return files;
 validateSourcePrizeCatalog(s);const profile=prizeProfile(original);
 if(!profile||profile.installed)throw Error('Unsupported or already installed prize catalogue source. Reattach reviewed unmodified profile.');
 const rows=s.sourcePrizeCatalog.rows;
 for(const r of rows){
  if(!(r.kind==='mon'?profile.species:r.kind==='tm'?profile.tm:profile.items).has(r.id))throw Error('Unavailable native prize: '+r.name);
  if(r.kind==='fossil'&&!['HELIX_FOSSIL','DOME_FOSSIL','OLD_AMBER','ROOT_FOSSIL','CLAW_FOSSIL','SKULL_FOSSIL','ARMOR_FOSSIL'].includes(r.id))throw Error('No reviewed restoration route for '+r.name);
  if(r.kind==='fossil'&&!r.late&&!['HELIX_FOSSIL','DOME_FOSSIL','OLD_AMBER'].includes(r.id))throw Error('Later fossils require the Johto unlock.');
 }
 for(const group of groups)if(rows.filter(r=>r.kind===group).length>30)throw Error('Too many rows in one prize category.');
 const out=new Map(files), q=x=>prefix+x, goto=x=>'\tgoto '+x+'\n', l=x=>x+'::\n';
 let a=get(files,active), generated='\n'+marker+'\n';
 function replaceClerk(id,target){
  const re=new RegExp('^'+base+id+'::\\n[\\s\\S]*?(?=^'+base+'[^\\n]+::)', 'm');
  if(!re.test(a))throw Error('Original prize clerk missing: '+id);
  a=a.replace(re,l(base+id)+goto(q(target))+'\tend\n\n');
 }
 function menu(name,opts,exit=base+'EndPrizeExchange'){
  if(!opts.length)return l(q(name))+goto(exit);
  return l(q(name))+'\tmessage '+txt+'WhichPrize\n\twaitmessage\n\tdynmultichoice 10, 0, FALSE, 6, 0, DYN_MULTICHOICE_CB_NONE, '+opts.map(o=>q(o.label)).concat(q('Cancel')).join(', ')+'\n\tswitch VAR_RESULT\n'+opts.map((o,i)=>'\tcase '+i+', '+q(o.target)+'\n').join('')+goto(exit)+'\tend\n\n';
 }
 function entry(name,target){return l(q(name))+'\tlock\n\tfaceplayer\n\tcheckitem ITEM_COIN_CASE\n\tgoto_if_eq VAR_RESULT, FALSE, '+base+'NeedCoinCase\n\tshowcoinsbox 1, 1\n\tmsgbox '+txt+'WeExchangeCoinsForPrizes\n'+goto(q(target))+'\tend\n\n';}
 const catnames={mon:'Pokemon',tm:'TMs',held:'Battle items',evolution:'Evolution items',fossil:'Fossils'};
 generated+=entry('Mons','mon')+entry('TMs','tm')+entry('Items','Categories')+entry('AllItems','AllCategories');
 generated+=menu('Categories',groups.filter(k=>k!=='mon'&&k!=='tm'&&rows.some(r=>r.kind===k)).map(k=>({label:'Cat_'+k,target:k})));
 generated+=menu('AllCategories',groups.filter(k=>k!=='mon'&&rows.some(r=>r.kind===k)).map(k=>({label:'Cat_'+k,target:k})));
 for(const k of groups){
  const opts=rows.map((r,i)=>({...r,i})).filter(r=>r.kind===k);
  const o=r=>({label:'Row_'+r.i,target:'Buy_'+r.i});
  if(opts.some(r=>r.late)){
   generated+=l(q(k))+'\tgoto_if_set FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE, '+q(k+'_Late')+'\n'+goto(q(k+'_Early'));
   generated+=menu(k+'_Early',opts.filter(r=>!r.late).map(o))+menu(k+'_Late',opts.map(o));
  }else generated+=menu(k,opts.map(o));
  generated+=q('Cat_'+k)+':\n\t.string "'+catnames[k]+'$"\n';
 }
 rows.forEach((r,i)=>{
  let label=r.kind==='tm'?'TM'+String(profile.tm.get(r.id)).padStart(2,'0')+' '+r.name:r.name;
  generated+=q('Row_'+i)+':\n\t.string "{FONT_SMALL}'+label.toUpperCase()+' '+r.coins+'$"\n'+l(q('Buy_'+i));
  if(r.late)generated+='\tgoto_if_unset FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE, '+base+'EndPrizeExchange\n';
  const id=r.kind==='mon'?'SPECIES_'+r.id:r.kind==='tm'?'ITEM_TM_'+r.id:'ITEM_'+r.id;
  generated+='\tsetvar VAR_TEMP_1, '+id+'\n\tsetvar VAR_TEMP_2, '+r.coins+'\n';
  if(r.kind==='mon')generated+='\tbufferspeciesname STR_VAR_1, VAR_TEMP_1\n\tmsgbox '+txt+'YouWantPrize, MSGBOX_YESNO\n\tgoto_if_eq VAR_RESULT, NO, '+base+'EndPrizeExchange\n\tcheckcoins VAR_RESULT\n\tgoto_if_lt VAR_RESULT, VAR_TEMP_2, '+base+'NotEnoughCoins\n\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n\tgivemon VAR_TEMP_1, '+r.level+'\n'+goto(base+'CheckReceivedMon');
  else if(r.kind==='tm')generated+='\tbuffermovename STR_VAR_2, MOVE_'+r.id+'\n'+goto(base+'ConfirmPrizeTM');
  else generated+=goto(base+'ConfirmPrizeItem');
  generated+='\tend\n\n';
 });
 generated+=q('Cancel')+':\n\t.string "NO THANKS$"\n';
 replaceClerk('PrizeClerkMons','Mons');replaceClerk('PrizeClerkTMs','TMs');replaceClerk('PrizeClerkItems','Items');
 out.set(active,enc.encode(a+generated));
 for(const basename of ['map.json','events.inc']){
  const path=later+basename;if(basename==='events.inc'&&!files.has(path))continue;const src=get(files,path);
  if(!src.includes('GoldenrodCity_GameCorner_PrizeRoom_EventScript_PrizeClerkMons')||!src.includes('MauvilleCity_GameCorner_EventScript_PrizeCornerTMs'))throw Error('Later Celadon clerks differ in '+path);
  out.set(path,enc.encode(src.replace('GoldenrodCity_GameCorner_PrizeRoom_EventScript_PrizeClerkMons',q('Mons')).replace('MauvilleCity_GameCorner_EventScript_PrizeCornerTMs',q('AllItems'))));
 }
 if(rows.some(r=>r.kind==='fossil'))installFossilServices(out);
 return out;
}

function fossilMenu(tag,rows,missing,exit){
 const n=x=>tag+x;let s='';
 for(let i=0;i<rows.length;i++)s+='\tcheckitem ITEM_'+rows[i][0]+'\n\tcall_if_eq VAR_RESULT, TRUE, '+n('Push'+i)+'\n';
 s+='\tdynmultipush '+n('Cancel')+', 126\n\tdynmultistack 0, 0, FALSE, 6, FALSE, 0, DYN_MULTICHOICE_CB_NONE\n\tswitch VAR_RESULT\n';
 rows.forEach((_,i)=>s+='\tcase '+i+', '+n('Pick'+i)+'\n');s+='\tgoto '+exit+'\n\tend\n\n';
 rows.forEach(([id,name,target],i)=>{
  s+=n('Push'+i)+'::\n\tdynmultipush '+n('Text'+i)+', '+i+'\n\treturn\n'+n('Text'+i)+':\n\t.string "'+name+'$"\n';
  s+=n('Pick'+i)+'::\n\tcheckitem ITEM_'+id+'\n\tgoto_if_eq VAR_RESULT, FALSE, '+missing+'\n\tgoto '+target+'\n\tend\n';
 });
 return s+n('Cancel')+':\n\t.string "NO THANKS$"\n';
}
function installFossilServices(out){
 const c='data/pikayellow/maps/CinnabarIsland_PokemonLab_ExperimentRoom_Frlg/scripts.inc', cb='CinnabarIsland_PokemonLab_ExperimentRoom_EventScript_', ct='CinnabarIsland_PokemonLab_ExperimentRoom_Text_';
 let src=get(out,c);
 const first=cb+'FossilScientist::', next=cb+'CheckAddHelixFossilToList::', i=src.indexOf(first),j=src.indexOf(next,i);
 if(i<0||j<0||!src.slice(i,j).includes('FLAG_PY_FRLG_REVIVED_AMBER'))throw Error('Cinnabar fossil service source differs.');
 const cm=fossilMenu('PB_CinnabarFossil_',[
 ['HELIX_FOSSIL','HELIX FOSSIL',cb+'ShowHelixFossil'],['DOME_FOSSIL','DOME FOSSIL',cb+'ShowDomeFossil'],['OLD_AMBER','OLD AMBER',cb+'ShowOldAmber']
 ],cb+'DontShowFossil',cb+'DontShowFossil');
 src=src.slice(0,i)+first+'\n\tlock\n\tfaceplayer\n\tgoto_if_eq VAR_PY_FRLG_MAP_SCENE_CINNABAR_ISLAND_POKEMON_LAB_EXPERIMENT_ROOM_REVIVE_STATE, 2, '+cb+'GiveRevivedMon\n\tgoto_if_eq VAR_PY_FRLG_MAP_SCENE_CINNABAR_ISLAND_POKEMON_LAB_EXPERIMENT_ROOM_REVIVE_STATE, 1, '+cb+'FossilStillReviving\n\tmessage '+ct+'HaveYouAFossilForMe\n\twaitmessage\n'+cm+'\n'+src.slice(j);
 out.set(c,enc.encode(src));
 const r='data/maps/RuinsOfAlph_Lab_hns/scripts.inc', rb='RuinsOfAlph_Lab_EventScript_',rt='RuinsOfAlph_Lab_Text_';
 let h=get(out,r), a=h.indexOf(rb+'FossilScientist::'),b=h.indexOf('@ This whole section',a);
 if(a<0||b<0||!h.slice(a,b).includes('ITEM_OLD_AMBER'))throw Error('Later fossil service source differs.');
 const species=[['ROOT_FOSSIL','ROOT FOSSIL','GiveRootFossil'],['CLAW_FOSSIL','CLAW FOSSIL','GiveClawFossil'],['HELIX_FOSSIL','HELIX FOSSIL','GiveHelixFossil'],['DOME_FOSSIL','DOME FOSSIL','GiveDomeFossil'],['OLD_AMBER','OLD AMBER','GiveOldAmber'],['SKULL_FOSSIL','SKULL FOSSIL','GiveSkullFossil'],['ARMOR_FOSSIL','ARMOR FOSSIL','GiveArmorFossil']];
 const menu=fossilMenu('PB_RuinsFossil_',species.map(([id,n,fn])=>[id,n,'PB_RuinsFossil_Confirm'+fn]),rb+'DeclineGiveFossil',rb+'DeclineGiveFossil');
 let replacement=rb+'FossilScientist::\n\tlock\n\tfaceplayer\n\tgoto_if_eq VAR_FOSSIL_RESURRECTION_STATE, 2, '+rb+'FossilMonReady\n\tgoto_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, '+rb+'StillRegenerating\n\tmsgbox '+rt+'DevelopDeviceToResurrectFossils, MSGBOX_DEFAULT\n'+menu;
 for(const [id,n,fn] of species){
  replacement+='PB_RuinsFossil_Confirm'+fn+'::\n\tmsgbox '+rt+'WantToBringFossilBackToLife, MSGBOX_YESNO\n\tgoto_if_eq VAR_RESULT, NO, '+rb+'DeclineGiveFossil\n\tgoto '+rb+fn+'\n\tend\n';
 }
 h=h.slice(0,a)+replacement+'\n'+h.slice(b);
 const end=rb+'AeroReady\n\tend';if(!h.includes(end))throw Error('Later fossil queue dispatch differs.');
 h=h.replace(end,rb+'AeroReady\n\tgoto_if_eq VAR_WHICH_FOSSIL_REVIVED, 6, '+rb+'CranidosReady\n\tgoto_if_eq VAR_WHICH_FOSSIL_REVIVED, 7, '+rb+'ShieldonReady\n\tend');
 const ready=h.slice(h.indexOf(rb+'AnorithReady::'),h.indexOf(rb+'OmanyteReady::'));
 const receive=h.slice(h.indexOf(rb+'ReceiveAnorith::'),h.indexOf(rb+'ReceiveOmanyte::'));
 if(!ready.includes('SPECIES_ANORITH')||!receive.includes('MON_GIVEN_TO_PC')||!receive.includes('VAR_FOSSIL_RESURRECTION_STATE, 0'))throw Error('Fossil delivery path differs.');
 for(const [item,fn,mon,index] of [['SKULL_FOSSIL','GiveSkullFossil','Cranidos',6],['ARMOR_FOSSIL','GiveArmorFossil','Shieldon',7]]){
  h+='\n'+rb+fn+'::\n\tbufferitemname STR_VAR_1, ITEM_'+item+'\n\tmsgbox '+rt+'HandedFossilToResearcher, MSGBOX_DEFAULT\n\tremoveitem ITEM_'+item+'\n\tsetvar VAR_FOSSIL_RESURRECTION_STATE, 1\n\tsetvar VAR_WHICH_FOSSIL_REVIVED, '+index+'\n\trelease\n\tend\n';
  h+=ready.replaceAll('Anorith',mon).replaceAll('ANORITH',mon.toUpperCase())+receive.replaceAll('Anorith',mon).replaceAll('ANORITH',mon.toUpperCase());
 }
 out.set(r,enc.encode(h));
}

