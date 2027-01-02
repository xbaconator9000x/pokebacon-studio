// Profile-bound editing of existing (not newly allocated) native object events.
import {sha256Small} from './sha256.js';
import {inspectSourceDialogue,validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,assertFieldDialogueLayout} from './native-dialogue-composer.js';
import {sourceTrainerPlacementSpecies} from './source-trainer-placement.js';
import {validateNativeObjectActions,nativeOriginalActions,nativeOriginalActionBlock,nativeGeneratedActionBlock,nativeActionLabel,ownedNativeActionBlocks,sameNativeActions} from './native-object-actions-format.js';

const enc=new TextEncoder(),dec=new TextDecoder();
const read=(f,p)=>dec.decode(f.get(p)||new Uint8Array()),digest=s=>sha256Small(enc.encode(s));
const fail=s=>{throw Error('Native interaction: '+s);};
const labelOK=s=>typeof s==='string'&&/^[A-Za-z_]\w{0,127}$/.test(s),escapeRx=s=>s.replace(/[.*+?^$%{}()|[\]\\]/g,'\\$&');
const count=(raw,s)=>[...raw.matchAll(new RegExp('\\b'+escapeRx(s)+'\\b','g'))].length;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const macros='asm/macros/event.inc',commands='src/scrcmd.c';
const abi={
 [macros]:'effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47',
 [commands]:'3c725d094ba87afd46ebfb922dbecbc7f5500abbb39bcebbfb9e40f8ab8bb915',
 'data/scripts/std_msgbox.inc':'3fc9af3214b87d910c3536543a159761f7efdba35c3f6b7220984226e6c0b92f'
};
function checkABI(files,engine){
 if(engine!=='pokeemerald'||Object.entries(abi).some(([p,h])=>!files.has(p)||sha256Small(files.get(p))!==h))fail('This source interaction engine is not the reviewed Yellow profile.');
 if(!/^\s*\.4byte Std_MsgboxDefault\s+@ MSGBOX_DEFAULT\s*$/m.test(read(files,'data/event_scripts.s'))||!/^\s*\.include "data\/scripts\/std_msgbox\.inc"\s*$/m.test(read(files,'data/event_scripts.s'))||!/^#define FLAG_SYS_POKEDEX_GET\s+\(SYSTEM_FLAGS \+ 0x1\)\s*$/m.test(read(files,'include/constants/flags.h'))||!/^#define VAR_0x8004\s+0x8004\s*$/m.test(read(files,'include/constants/vars.h')))fail('Native interaction flag or message dispatch changed.');
 if(!/void\s+SetSeenMon\(void\)\s*\{\s*GetSetPokedexFlag\(SpeciesToNationalPokedexNum\(gSpecialVar_0x8004\),\s*(?:2|FLAG_SET_SEEN)\);\s*\}/.test(read(files,'src/field_specials.c'))||!/enum\s*\{\s*FLAG_GET_SEEN,\s*FLAG_GET_CAUGHT,\s*FLAG_SET_SEEN,\s*FLAG_SET_CAUGHT,?\s*\}/.test(read(files,'include/constants/pokedex.h')))fail('Native Pokédex Seen operation is not verified.');
}
function activePaths(files,map){
 if(!labelOK(map))fail('Invalid native map identity.');
 const active='data/pikayellow/maps/'+map+'/scripts.inc',inactive='data/maps/'+map+'/scripts.inc',host=read(files,'data/event_scripts.s'),region=host.match(/^\.if IS_PIKAYELLOW\s*\r?\n([\s\S]*?)^\.elseif IS_FRLG\s*\r?\n([\s\S]*?)^\.endif\s*$/m);
 if(!region||region[1].split(/\r?\n/).filter(l=>l.trim()==='.include "'+active+'"').length!==1||region[2].split(/\r?\n/).filter(l=>l.trim()==='.include "'+inactive+'"').length!==1)fail('The active native map script include is not reviewed.');
 return {active,inactive};
}
function getRow(files,map,pin,{positionMayChange=false}={}){
 if(pin.list!=='object_events'||!Number.isInteger(pin.index)||typeof pin.identity!=='string')fail('Choose an existing native NPC.');
 let doc,row,base;try{doc=JSON.parse(read(files,'data/maps/'+map+'/map.json'));row=doc.object_events?.[pin.index];base=JSON.parse(pin.identity);}catch{fail('Invalid native event source.');}
 if(!row||!base||row.trainer_type!=='TRAINER_TYPE_NONE'||String(row.flag??'0')!=='0'||!labelOK(row.script))fail('This is not an ordinary unflagged native NPC.');
 if(positionMayChange){const strip=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['x','y'].includes(k)));if(!same(strip(row),strip(base)))fail('Native event properties changed.');}else if(JSON.stringify(row)!==pin.identity)fail('Native event identity changed.');
 return row;
}
function literal(profile,label){
 const r=profile?.rows.find(r=>r.label===label);if(!r)fail('The original literal dialogue is not reviewed.');
 return r.text;
}
function selectedBlock(raw,label,profile){
 const owned=ownedNativeActionBlocks(raw).find(r=>r.meta.label===label);
 if(owned){const o=owned.meta.original,baseActions=nativeOriginalActions(o,o.kind==='message'?literal(profile,o.message):'');return {...owned,original:o,actions:owned.meta.actions,baseActions};}
 const find=body=>{const at=raw.indexOf(body);return at>=0&&raw.indexOf(body,at+1)===-1?{at,end:at+body.length,raw:body}:null;};
 const cry=new RegExp('^'+escapeRx(label)+'::\\n\\tlock\\n\\tfaceplayer\\n\\tplaymoncry (SPECIES_[A-Z0-9_]+), CRY_MODE_NORMAL\\n','m').exec(raw);
 if(cry){const original={kind:'crySeen',species:cry[1]},block=find(nativeOriginalActionBlock(label,original));if(block)return {...block,original,actions:nativeOriginalActions(original),baseActions:nativeOriginalActions(original)};}
 const msg=new RegExp('^'+escapeRx(label)+'::\\n\\tmsgbox ([A-Za-z_]\\w*), MSGBOX_NPC\\n\\tend\\n\\n','m').exec(raw);
 if(msg){const original={kind:'message',message:msg[1]},block=find(nativeOriginalActionBlock(label,original));if(block){const actions=nativeOriginalActions(original,literal(profile,original.message));return {...block,original,actions,baseActions:actions};}}
 fail('This interaction has a complex or unsupported script. Its original behavior is preserved.');
}
function ownedLabels(label,original,actions){
 const names=[label];if(original.kind==='crySeen')names.push(label+'_Done');
 for(const [i,a] of actions.entries())if(a.type==='seen'||a.type==='say')names.push(nativeActionLabel(label,i,a.type==='seen'?'Done':'Text'));
 return [...new Set(names)];
}
function uniqueUse(files,map,paths,label,block,nextActions){
 const raw=read(files,paths.active),outside=raw.slice(0,block.at)+raw.slice(block.end);
 const names=ownedLabels(label,block.original,block.actions);
 // Current and next action labels are indexed independently.
 for(const n of ownedLabels(label,block.original,nextActions))if(!names.includes(n))names.push(n);
 if(names.some(n=>count(outside,n)))fail('This event or generated action label is shared by another script.');
 if(block.original.kind==='message'&&count(outside,block.original.message)!==1)fail('The original message has another native caller.');
 let callers=0;
 for(const [p,b] of files){
  if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){const d=JSON.parse(dec.decode(b));for(const k of ['object_events','bg_events','coord_events'])for(const row of d[k]||[])if(row.script===label)callers++;}
  else if(/^(?:data|src|include)\/.+\.(?:inc|s|c|h)$/.test(p)&&p!==paths.active&&p!==paths.inactive&&!/^data\/maps\/[^/]+\/events\.inc$/.test(p)){
   const s=dec.decode(b);if(names.some(n=>s.includes(n)&&count(s,n))||block.original.kind==='message'&&s.includes(block.original.message)&&count(s,block.original.message))fail('Another native script references this interaction or its messages.');
  }
 }
 if(callers!==1)fail('This native event does not have exactly one existing map caller.');
}
export function sourceNativeObjectActionSpecies(files,engine){
 return sourceTrainerPlacementSpecies(files,engine);
}
function validateActions(files,engine,actions){
 validateNativeObjectActions(actions);const available=new Set(sourceNativeObjectActionSpecies(files,engine)),metrics=readFieldDialogueMetrics(files);
 if(!metrics)fail('Native dialogue box metrics are unavailable.');
 for(const a of actions){
  if((a.type==='cry'||a.type==='seen')&&!available.has(a.species))fail('That Pokémon is not in this reviewed source catalog.');
  if(a.type==='say'){validateDialogueText(a.text,read(files,'charmap.txt'));assertFieldDialogueLayout(a.text,metrics);}
 }
}
export function validateSourceNativeObjectActions(s){
 const rows=s?.sourceNativeObjectActions;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>32)fail('Invalid native interaction queue.');
 const keys=new Set();
 for(const r of rows){
  if(!r||Object.keys(r).length!==5||!labelOK(r.map)||!Number.isInteger(r.index)||r.index<0||r.index>255||typeof r.identity!=='string'||r.identity.length>4096||typeof r.before!=='string'||!/^[a-f0-9]{64}$/.test(r.before))fail('Invalid queued native event identity.');
  const key=r.map+':'+r.index;if(keys.has(key))fail('Duplicate native interaction.');keys.add(key);
  validateNativeObjectActions(r.actions);
 }
}
export function inspectNativeObjectActions(files,settings,map,pin){
 checkABI(files,settings.engine);validateSourceNativeObjectActions(settings);
 const row=getRow(files,map,pin),paths=activePaths(files,map),raw=read(files,paths.active),profile=inspectSourceDialogue(files,settings.engine).find(p=>p.path===paths.active);
 if(!profile)fail('This source map is not a reviewed native interaction profile.');
 const block=selectedBlock(raw,row.script,profile);
 if(block.original.kind==='message'&&settings.sourceDialogueEdits?.some(e=>e.path===paths.active&&e.label===block.original.message))fail('Export or remove the separately queued original dialogue before changing this sequence.');
 uniqueUse(files,map,paths,row.script,block,block.actions);
 const before=digest(block.raw),queued=settings.sourceNativeObjectActions?.find(r=>r.map===map&&r.index===pin.index);
 if(queued&&(queued.identity!==pin.identity||queued.before!==before))fail('Source or queued interaction changed; reopen it.');
 return {map,index:pin.index,identity:pin.identity,before,actions:structuredClone(queued?.actions??block.actions),originalActions:structuredClone(block.actions),queued:Boolean(queued),label:row.script,path:paths.active};
}
export function queueNativeObjectActions(files,settings,map,pin,actions){
 const live=inspectNativeObjectActions(files,settings,map,pin);validateActions(files,settings.engine,actions);const rows=(settings.sourceNativeObjectActions||[]).filter(r=>r.map!==map||r.index!==pin.index);
 if(!sameNativeActions(actions,live.originalActions))rows.push({map,index:pin.index,identity:pin.identity,before:live.before,actions:structuredClone(actions)});
 const next={...settings,sourceNativeObjectActions:rows};validateSourceNativeObjectActions(next);
 applySourceNativeObjectActions(files,files,next);return rows;
}
export function applySourceNativeObjectActions(original,files,settings){
 validateSourceNativeObjectActions(settings);const rows=settings.sourceNativeObjectActions;if(!rows?.length)return files;
 checkABI(files,settings.engine);const out=new Map(files);
 for(const r of rows){
  const pin={list:'object_events',index:r.index,identity:r.identity},live=inspectNativeObjectActions(original,settings,r.map,pin);if(live.before!==r.before)fail('Original interaction changed.');
  const sourceRow=getRow(original,r.map,pin),row=getRow(out,r.map,pin,{positionMayChange:true}),paths=activePaths(out,r.map),raw=read(out,paths.active),profile=inspectSourceDialogue(original,settings.engine).find(p=>p.path===paths.active);
  if(row.script!==sourceRow.script)fail('The event reference changed.');
  const block=selectedBlock(raw,row.script,profile);
  if(digest(block.raw)!==r.before)fail('Another source editor changed this interaction. Reattach before editing it.');
  uniqueUse(out,r.map,paths,row.script,block,r.actions);validateActions(out,settings.engine,r.actions);
  const replacement=sameNativeActions(r.actions,block.baseActions)?nativeOriginalActionBlock(row.script,block.original):nativeGeneratedActionBlock({version:1,label:row.script,original:block.original,actions:r.actions});
  out.set(paths.active,enc.encode(raw.slice(0,block.at)+replacement+raw.slice(block.end)));
 }
 return out;
}
