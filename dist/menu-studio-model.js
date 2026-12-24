// Menu Studio packs contain edit parameters and content identities, never
// donor ROM data, tile maps or executable code. The native operation below
// deliberately reuses the existing battle-panel writer only for exact builds.
import {digestBytes} from './playtest-core.js';
import {MENU_DONOR_CATALOG} from './menu-donor-catalog.js';
import {findBattlePanel, seeThroughTiles, tilePixels, validateBattlePanelEdits} from './battle-panel.js';
import {findStartMenu,GAMES as START_GAMES,limits as startLimits} from './start-menu.js';
import {findOptionsScreen} from './options-screen.js';
import {findTrainerCard} from './trainer-card.js';
import {inspectScreenPalettes,nativeScreenPaletteSize} from './menu-screen-palette.js';
import {inspectPartyPalette} from './menu-party-palette.js';
import {editsFor} from './game-edits.js';

export const MENU_FAMILIES = Object.freeze({
  menu:'Start & field menus', dex:'Pokédex', party:'Pokémon party', summary:'Pokémon summary / stats',
  bag:'Bag & items', pc:'PC storage', trainer:'Trainer card', options:'Options', shop:'Poké Mart & shops', battle:'Battle interface'
});
const STOCK = Object.freeze({
  '3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac':{name:'FireRed',revision:'English 1.0',game:'frlg',code:'BPRE'},
  '2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825':{name:'LeafGreen',revision:'English 1.1',game:'frlg',code:'BPGE'},
  'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af':{name:'Emerald',revision:'English 1.0',game:'emerald',code:'BPEE'},
  '0d80909998a901c7edef5942068585bc855a85aec7e083aa6aeff84a5b2f8ec0':{name:'Ruby',revision:'English 1.1',game:'rs',code:'AXVE'},
  '02ca41513580a8b780989dee428df747b52a0b1a55bec617886b4059eb1152fb':{name:'Sapphire',revision:'English 1.2',game:'rs',code:'AXPE'},
});
const BATTLE_PROFILE = Object.freeze({
  '3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac':{
    tiles:'dd20f2511141747c1a33dac547dc13941e05fc83fe7ff2fd7f0ad1b6e2ffca56',
    tileSites:[62548,64760,291228,329144], paletteSites:[62556,64800,72568,291236,329156],
    target:true,
  },
  '2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825':{
    tiles:'dd20f2511141747c1a33dac547dc13941e05fc83fe7ff2fd7f0ad1b6e2ffca56',
    tileSites:[62568,64780,291248,329164], paletteSites:[62576,64820,72588,291256,329176],
    target:true,
  },
  'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af':{
    tiles:'4d33e7b1b602978117aec11f95fe43f22bc5ac0ed833abba64d4c388fe5448eb',
    tileSites:[219864,222216,465144,504412], paletteSites:[219872,222256,233208,465152,504424],
    target:true,
  }
});
const MAP_SHA='469a866fe10af029afea67a23f5ab0c0102c675d6a16115089712d1717550d2d';
const HEX=/^#[0-9a-f]{6}$/i, SHA=/^[0-9a-f]{64}$/;
const roles=['paper','ink','border','accent','danger'];
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const short=(s,n)=>typeof s==='string'&&s.length<=n;
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const keys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k));
const safeStartLimits=menu=>({...startLimits(menu),top:[menu.window.top,menu.window.top]}); // fixed vertical baseline avoids the field-help footer
const validPalette=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(c=>HEX.test(c));

export async function identifyMenuDonor(bytes,name='Local ROM') {
  if (!(bytes instanceof Uint8Array) || bytes.length<0xc0 || bytes.length>32*1024*1024) throw Error('Choose an uncompressed GBA ROM up to 32 MiB.');
  const hash=await digestBytes(bytes), canonical=STOCK[hash], known=MENU_DONOR_CATALOG.find(d=>d.sha256===hash), code=String.fromCharCode(...bytes.subarray(0xac,0xb0));
  if(canonical&&canonical.code!==code) throw Error('The ROM header does not match its reviewed identity.');
  return {sha256:hash,name:canonical?.name||known?.title||String(name).replace(/\.gba$/i,'').slice(0,120),revision:canonical?.revision||(known?'Identified revision · draft only':'Unreviewed local revision'),game:canonical?.game||'unknown'};
}
export function stockMenuDonors(){return Object.entries(STOCK).map(([sha256,{name,revision,game}])=>({sha256,name,revision,game}));}
export const catalogueFamilies=family=>MENU_DONOR_CATALOG.map(({id,title,sha256,families})=>({id,title,sha256,...families[family]}));
export function catalogueMenuDonors(){const exact=stockMenuDonors();return [...exact,...MENU_DONOR_CATALOG.filter(d=>d.sha256&&!STOCK[d.sha256]).map(d=>({sha256:d.sha256,name:d.title,revision:'Identified revision · draft only',game:'unknown'}))];}
export async function reviewedBattlePanel(bytes) {
  const info=await identifyMenuDonor(bytes), expected=BATTLE_PROFILE[info.sha256];
  if(!expected)return null;
  const panel=findBattlePanel(bytes);
  if(!panel||panel.tiles.length!==8192||panel.map.length!==4096||
     await digestBytes(panel.tiles)!==expected.tiles||await digestBytes(panel.map)!==MAP_SHA||
     !equal(panel.tileSites,expected.tileSites)||!equal(panel.paletteSites,expected.paletteSites)||
     !equal([...seeThroughTiles(panel)],[0])||panel.tiles.subarray(0,32).some(Boolean))
    throw Error('The reviewed battle panel layout or native references have changed. No template was applied.');
  return {info,panel,target:expected.target};
}
// Only colour values and window geometry are retained as portable metadata.
// This records actual detected source structures, not a claim about all menus.
export async function inspectMenuDonor(bytes,filename) {
  const info=await identifyMenuDonor(bytes,filename), families={};
  const panel=await reviewedBattlePanel(bytes);
  if(panel)families.battle={kind:'reviewed-panel',palette:[...panel.panel.palette],note:'Matched native battle panel assets and tile map; target support reviewed separately.'};
  const party=await inspectPartyPalette(bytes);if(party)families.party={kind:'reviewed-palette',palette:[...party.palette],note:'Exact stock party background colours; separate from sprites and battle panels.'};
  for(const [family,p] of Object.entries(await inspectScreenPalettes(bytes)))families[family]={kind:'reviewed-palette',palette:[...p.palette],note:p.label+'; exact stock revision only.'};
  // The existing recognisers are limited to the exact reviewed stock builds.
  if(STOCK[info.sha256]&&info.game!=='rs'){
    const menu=findStartMenu(bytes);
    if(menu)families.menu={kind:'observed-windows',windows:{main:{left:menu.window.left,top:menu.window.top,width:menu.window.width,height:START_GAMES[menu.game].tall}},rows:[...START_GAMES[menu.game].labels],pitch:START_GAMES[menu.game].pitch,textTop:START_GAMES[menu.game].textTop,limits:safeStartLimits(menu)};
    for(const [family,screen] of [['trainer',findTrainerCard(bytes)],['options',findOptionsScreen(bytes)]]){
      if(screen)families[family]={kind:'observed-windows',windows:Object.fromEntries(Object.entries(screen.windows).map(([k,w])=>[k,{left:w.left,top:w.top,width:w.width,height:w.height}]))};
    }
  }
  return {info,families};
}

const el=(id,kind,x,y,width,height,text='',fill='paper',stroke='border',font=10,spacing=2)=>({id,kind,x,y,width,height,text,fill,stroke,font,spacing});
const rows={
  menu:['POKéDEX','POKéMON','BAG','PLAYER','SAVE','OPTION','EXIT'],
  dex:['NO. 001  BULBASAUR','NO. 002  IVYSAUR','NO. 003  VENUSAUR'],
  party:['BULBASAUR   Lv12   28/28','PIDGEY   Lv10   22/22','EMPTY','EMPTY','EMPTY','EMPTY'],
  summary:['HP  28/28','ATTACK  18','DEFENSE  17','SP. ATK  20','SP. DEF  19','SPEED  15'],
  bag:['POTION       ×2','POKé BALL    ×5','ANTIDOTE     ×1'],
  pc:['BOX 1','Move  Store  Withdraw','Summary   Exit'],
  trainer:['NAME  PLAYER','ID 00001','MONEY  ¥3000','BADGES  0'],
  options:['TEXT SPEED  MID','BATTLE SCENE  ON','SOUND  STEREO','FRAME  TYPE 1'],
  shop:['POTION       ¥300','POKé BALL    ¥200','ANTIDOTE     ¥100'],
  battle:['What will BULBASAUR do?','FIGHT    BAG','POKéMON  RUN'],
};
export function draftMenu(family){
  if(!MENU_FAMILIES[family])throw Error('Unknown menu family.');
  const base=[el('background','window',5,5,230,150),el('title','text',12,12,214,14,MENU_FAMILIES[family].toUpperCase(),'ink')];
  const start=family==='battle'?112:35;
  if(family==='battle'){base[0]=el('background','window',2,111,236,47);base[1]=el('title','text',8,8,224,14,'BATTLE INTERFACE · DESIGN','ink');}
  rows[family].forEach((value,i)=>base.push(el('row-'+i,'text',12,start+i*(family==='battle'?14:16),216,14,value,'ink','border',10,2)));
  if(family==='pc'||family==='dex')base.push(el('icon','icon',177,52,45,45,'ICON','accent'));
  return {family,donor:null,colours:{paper:'#f8f8e8',ink:'#283040',border:'#809060',accent:'#b8d878',danger:'#d86070'},elements:base,nativePalette:null};
}
export function newMenuStudio(){return {format:'pokebacon-menu-studio',version:1,menus:{}};}
export function validateMenuStudio(pack) {
  if(!plain(pack)||!keys(pack,['format','version','menus'])||pack.format!=='pokebacon-menu-studio'||pack.version!==1||!plain(pack.menus)||Object.keys(pack.menus).length>Object.keys(MENU_FAMILIES).length)throw Error('Invalid Menu Studio pack.');
  for(const [family,row] of Object.entries(pack.menus)){
    if(!MENU_FAMILIES[family]||!plain(row)||!keys(row,['family','donor','colours','elements','nativePalette'])||row.family!==family)throw Error('Unknown menu family.');
    const d=row.donor;
    if(d!==null&&(!plain(d)||!keys(d,['sha256','name','revision','game'])||!SHA.test(d.sha256)||!short(d.name,120)||!short(d.revision,120)||!['frlg','emerald','rs','unknown'].includes(d.game)))throw Error('Invalid donor identity.');
    if(!plain(row.colours)||Object.keys(row.colours).length!==roles.length||roles.some(k=>!HEX.test(row.colours[k])))throw Error('Use six-digit menu colours.');
    if(row.nativePalette!==null&&(!['battle','party','summary','dex','bag'].includes(family)||!d||!validPalette(row.nativePalette,nativeScreenPaletteSize[family]??(family==='party'?176:32))))throw Error('Native colours must match the reviewed screen palette banks.');
    if(!Array.isArray(row.elements)||!row.elements.length||row.elements.length>64)throw Error('Use 1–64 menu elements per screen.');
    const ids=new Set();
    for(const e of row.elements){
      if(!plain(e)||!keys(e,['id','kind','x','y','width','height','text','fill','stroke','font','spacing'])||!short(e.id,40)||!e.id||ids.has(e.id)||!['window','text','icon'].includes(e.kind)||!int(e.x,0,239)||!int(e.y,0,159)||!int(e.width,1,240-e.x)||!int(e.height,1,160-e.y)||!short(e.text,160)||!roles.includes(e.fill)||!roles.includes(e.stroke)||!int(e.font,6,16)||!int(e.spacing,0,8))throw Error('Keep every menu element within 240 × 160 with valid text and colours.');
      ids.add(e.id);
    }
  }
  return pack;
}
export function menuStudioFor(project){return validateMenuStudio(project.authoring?.presentation?.menuStudio||newMenuStudio());}
export function useMenuDonor(row,inspection) {
  if(!MENU_FAMILIES[row.family])throw Error('Unknown menu family.');
  const result=structuredClone(row), family=inspection.families?.[row.family];
  result.donor={...inspection.info};
  result.nativePalette=family?.palette?[...family.palette]:null;
  // Apply detected donor geometry to labelled draft rectangles. Other native
  // graphics or engine tables are not manufactured from screenshots.
  if(family?.windows){
    result.elements=Object.entries(family.windows).flatMap(([id,w])=>[
      el(id+'-window','window',w.left*8,w.top*8,w.width*8,w.height*8),
      el(id+'-label','text',w.left*8+2,w.top*8+1,Math.max(1,w.width*8-4),Math.max(1,Math.min(14,w.height*8-1)),id.toUpperCase(),'ink')
    ]);
  }
  if(result.family==='menu'&&family?.rows){
    const w=family.windows.main;
    result.elements=[el('main-window','window',w.left*8,w.top*8,w.width*8,w.height*8),...family.rows.map((label,i)=>el('menu-row-'+i,'text',w.left*8+2,w.top*8+family.textTop+i*family.pitch,Math.max(1,w.width*8-4),Math.min(12,w.height*8-family.textTop-i*family.pitch),label,'ink','border',8,0))];
  }
  validateMenuStudio({format:'pokebacon-menu-studio',version:1,menus:{[result.family]:result}});
  return result;
}

export async function battleTemplateCompatibility(targetBytes,donorBytes){
  const t=await reviewedBattlePanel(targetBytes), d=await reviewedBattlePanel(donorBytes);
  if(!t?.target||!d)return {ok:false,reason:'Native battle-panel transfer is reviewed only for the exact stock FireRed 1.0, LeafGreen 1.1 and Emerald 1.0 targets and exact matched stock donors. Keep other menu styles as design drafts.'};
  if(!equal(t.panel.map,d.panel.map)||t.panel.tiles.length!==d.panel.tiles.length)return {ok:false,reason:'The menu tile storage or layer layout differs.'};
  for(const tile of seeThroughTiles(t.panel))if(!equal(tilePixels(t.panel,null,tile),tilePixels(d.panel,null,tile)))return {ok:false,reason:'The donor would paint over the playfield.'};
  return {ok:true,target:t,donor:d};
}
export async function prepareNativeBattleTemplate(targetBytes,donorBytes,palette){
  const fit=await battleTemplateCompatibility(targetBytes,donorBytes);
  if(!fit.ok)throw Error(fit.reason);
  const {target,donor}=fit, next=palette??donor.panel.palette;
  if(!validPalette(next,32))throw Error('Choose exactly 32 battle panel colours.');
  // Explicitly replace the panel's complete style. The target keeps the tile
  // map, text/window placement, logic, health boxes, sprites and all other data.
  const tiles={};
  for(let i=0;i<target.panel.tiles.length/32;i++){
    const a=tilePixels(target.panel,null,i),b=tilePixels(donor.panel,null,i);
    if(!equal(a,b))tiles[i]=b;
  }
  const edit={};if(Object.keys(tiles).length)edit.tiles=tiles;
  if(!equal(next,target.panel.palette))edit.palette=[...next];
  validateBattlePanelEdits(edit);
  return {sourceSha:target.info.sha256,donorSha:donor.info.sha256,edit};
}
export async function writeNativeBattleTemplate(project,row,targetBytes,donorBytes){
  if(row.family!=='battle'||!row.donor)throw Error('Choose a battle panel donor first.');
  const compiled=await prepareNativeBattleTemplate(targetBytes,donorBytes,row.nativePalette);
  if(row.donor.sha256!==compiled.donorSha)throw Error('The loaded donor ROM differs from the selected template.');
  const all=editsFor(project,compiled.sourceSha,true);
  if(Object.keys(compiled.edit).length)all.battlePanel=compiled.edit;
  else delete all.battlePanel;
  return compiled;
}

// Exact stock start-menu position, not donor code/layout or menu logic.
export async function prepareStartMenuPosition(targetBytes,donorBytes,row,left,top){
 const [t,d]=await Promise.all([identifyMenuDonor(targetBytes),identifyMenuDonor(donorBytes)]);
 if(!STOCK[t.sha256]||!STOCK[d.sha256]||t.game==='rs'||d.game==='rs'||row.family!=='menu'||row.donor?.sha256!==d.sha256)throw Error('Native start menu position requires a reviewed exact FireRed, LeafGreen or Emerald menu donor.');
 const target=findStartMenu(targetBytes),donor=findStartMenu(donorBytes);
 if(!target||!donor||target.window.sites.left===null||target.window.sites.top===null)throw Error('The target start menu window is not reviewed.');
 const limits=safeStartLimits(target);
 if(!int(left,...limits.left)||!int(top,...limits.top))throw Error('Keep the native window within its target’s safe tile range.');
 const w=target.window,window={left,top,width:w.width};
 return {sourceSha:t.sha256,donorSha:d.sha256,window:left===w.left&&top===w.top?null:window};
}
export function moveStartMenuDraft(row,left,top){
 const r=structuredClone(row),w=r.elements.find(e=>e.id==='main-window');if(!w)throw Error('Choose a detected menu layout first.');
 const dx=left*8-w.x,dy=top*8-w.y;
 for(const e of r.elements){if(e.id!=='main-window'&&!e.id.startsWith('menu-row-'))continue;e.x=Math.max(0,Math.min(240-e.width,e.x+dx));e.y=Math.max(0,Math.min(160-e.height,e.y+dy));}
 return r;
}
