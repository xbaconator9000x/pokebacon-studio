// Reviewed PikaYellow native map-entry adapter. The original era classification,
// Warehouse progression, badge/HM routing and all existing recovery cases remain.
import{sourceText,sourceBytes}from'./source-archive.js';
import{crc32}from'./zip.js';
import{validateProgressionAccess,progressionDesignKey}from'./progression-access.js';
export const YELLOW_ACCESS_PROFILE='yellow-map-entry-v1';
export const YELLOW_ACCESS_FILES=Object.freeze({
 'Makefile':[23439,0xae50540c],
 'include/pikayellow_map_gate.h':[38158,0x05f5a893],
 'src/overworld.c':[130401,0x6994e885],
 'src/fieldmap.c':[34222,0x973a9522],
 'include/event_data.h':[1545,0x9b7b3d6b],
 'src/event_data.c':[9154,0x8967e574],
 'include/constants/pikayellow_campaign.h':[67209,0x9e432471],
 'include/constants/maps.h':[1164,0x24c646a6],
 'data/maps/map_groups.json':[54362,0xdad278c9],
 'data/event_scripts.s':[141773,0x9d28b281],
 'data/pikayellow/maps/FiveIsland_RocketWarehouse_Frlg/scripts.inc':[11647,0x0e910225],
 'data/pikayellow/maps/FourIsland_LoreleisHouse_Frlg/scripts.inc':[2099,0x5d50b69d],
 'data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc':[73734,0xe1b7e34e]
});
const HEADER='include/pikayellow_map_gate.h',OVERWORLD='src/overworld.c',GENERATED='include/pokebacon_progression_access.h';
const WAREHOUSE='FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE';
const FLAGS=Object.freeze({
 [WAREHOUSE]:{number:0xbb0,name:'Defeated the Rocket Warehouse admin',map:'MAP_FIVE_ISLAND_ROCKET_WAREHOUSE',path:'data/pikayellow/maps/FiveIsland_RocketWarehouse_Frlg/scripts.inc',writer:'FiveIsland_RocketWarehouse_EventScript_DefeatedAdmin2'},
 FLAG_PY_FRLG_RECOVERED_SAPPHIRE:{number:0xbb7,name:'Recovered the Sapphire',map:'MAP_FIVE_ISLAND_ROCKET_WAREHOUSE',path:'data/pikayellow/maps/FiveIsland_RocketWarehouse_Frlg/scripts.inc'},
 FLAG_PY_FRLG_TALKED_TO_LORELEI_AFTER_WAREHOUSE:{number:0xbaf,name:'Spoke to Lorelei after the Warehouse',map:'MAP_FOUR_ISLAND_LORELEIS_HOUSE',path:'data/pikayellow/maps/FourIsland_LoreleisHouse_Frlg/scripts.inc'},
 FLAG_PY_FRLG_SYS_POKEMON_GET:{number:0xbfb,name:'Received the first Pokémon',map:'MAP_PALLET_TOWN_PROFESSOR_OAKS_LAB',path:'data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc'},
});
const BASE_HEADER=`static inline int PikaYellowMapAllowed(unsigned id, int warehouseDefeated)
{
    return PikaYellowEarlyMap(id) || (warehouseDefeated && PikaYellowLaterMap(id));
}
#endif
`;
const PATCH_HEADER=`static inline int PikaYellowBaseMapAllowed(unsigned id, int warehouseDefeated)
{
    return PikaYellowEarlyMap(id) || (warehouseDefeated && PikaYellowLaterMap(id));
}
#include "event_data.h"
#include "pokebacon_progression_access.h"
static inline int PikaYellowMapAllowed(unsigned id, int warehouseDefeated)
{
    return PikaYellowBaseMapAllowed(id, warehouseDefeated) && PB_ProgressionMapAllowed(id);
}
#endif
`;
const BASE_WARP=`void ApplyCurrentWarp(void)
{
#if IS_PIKAYELLOW
    if (!PikaYellowMapAllowed((u8)sWarpDestination.mapNum | ((u16)(u8)sWarpDestination.mapGroup << 8),
                              FlagGet(FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE)))
    {
        if (PikaYellowEarlyMap((u8)gSaveBlock1Ptr->location.mapNum | ((u16)(u8)gSaveBlock1Ptr->location.mapGroup << 8)))
            SetWarpDestination(gSaveBlock1Ptr->location.mapGroup, gSaveBlock1Ptr->location.mapNum,
                               WARP_ID_NONE, gSaveBlock1Ptr->pos.x, gSaveBlock1Ptr->pos.y);
        else
            SetWarpDestination(MAP_GROUP(MAP_PALLET_TOWN_PLAYERS_HOUSE_2F), MAP_NUM(MAP_PALLET_TOWN_PLAYERS_HOUSE_2F),
                               WARP_ID_NONE, 6, 6);
    }
#endif
`;
const PATCH_WARP=`void ApplyCurrentWarp(void)
{
#if IS_PIKAYELLOW
    const unsigned pbDest = (u8)sWarpDestination.mapNum | ((u16)(u8)sWarpDestination.mapGroup << 8);
    const unsigned pbCurrent = (u8)gSaveBlock1Ptr->location.mapNum | ((u16)(u8)gSaveBlock1Ptr->location.mapGroup << 8);
    const int pbWarehouse = FlagGet(FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE);
    if (!PikaYellowMapAllowed(pbDest, pbWarehouse))
    {
        // Original era denial keeps its original recovery branch.
        // An additional rule denies entry without ejecting an allowed player.
        if ((!PikaYellowBaseMapAllowed(pbDest, pbWarehouse) && PikaYellowEarlyMap(pbCurrent))
         || (PikaYellowBaseMapAllowed(pbDest, pbWarehouse) && PikaYellowMapAllowed(pbCurrent, pbWarehouse)))
            SetWarpDestination(gSaveBlock1Ptr->location.mapGroup, gSaveBlock1Ptr->location.mapNum,
                               WARP_ID_NONE, gSaveBlock1Ptr->pos.x, gSaveBlock1Ptr->pos.y);
        else
            SetWarpDestination(MAP_GROUP(MAP_PALLET_TOWN_PLAYERS_HOUSE_2F), MAP_NUM(MAP_PALLET_TOWN_PLAYERS_HOUSE_2F),
                               WARP_ID_NONE, 6, 6);
    }
#endif
`;
const check=(v,m)=>{if(!v)throw Error('Native progression access: '+m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sort=a=>a.slice().sort(),unique=a=>new Set(a).size===a.length;
const bytesEqual=(a,b)=>a===b||a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]);
const text=(f,p)=>{check(f.has(p),'Missing source file '+p+'.');return sourceText(f.get(p));};
const crc=v=>crc32(sourceBytes(JSON.stringify(v))),emptyPolicy=()=>({version:1,allLater:[],maps:[]});
function replaceOnce(s,a,b){check(s.split(a).length===2,'Reviewed source anchor changed.');return s.replace(a,b);}
function validatePolicy(p){
 check(p&&p.version===1&&Object.keys(p).length===3&&Array.isArray(p.allLater)&&p.allLater.length<=16&&Array.isArray(p.maps)&&p.maps.length<=1024,'Invalid generated native policy.');
 const flags=a=>Array.isArray(a)&&a.length<=16&&unique(a)&&same(a,sort(a))&&a.every(f=>Object.hasOwn(FLAGS,f));
 check(flags(p.allLater),'Unknown native region flag.');
 check(unique(p.maps.map(r=>r.map))&&same(p.maps.map(r=>r.map),sort(p.maps.map(r=>r.map))),'Invalid or duplicate native map rules.');
 for(const r of p.maps)check(r&&Object.keys(r).length===2&&/^MAP_[A-Z0-9_]+$/.test(r.map)&&r.flags?.length>0&&flags(r.flags),'Invalid native map rule.');
 return p;
}
export function renderNativeProgressionPolicy(p){
 validatePolicy(p);const expr=f=>f.map(x=>'FlagGet('+x+')').join(' && ');
 let s='// PB_PROGRESSION_ACCESS '+JSON.stringify(p)+'\n#ifndef GUARD_PB_PROGRESSION_ACCESS_H\n#define GUARD_PB_PROGRESSION_ACCESS_H\nstatic inline int PB_ProgressionMapAllowed(unsigned id)\n{\n';
 if(p.allLater.length)s+='    if (PikaYellowLaterMap(id) && !('+expr(p.allLater)+'))\n        return 0;\n';
 s+='    switch (id) {\n';for(const r of p.maps)s+='    case '+r.map+': return '+expr(r.flags)+';\n';
 return s+'    default: return 1;\n    }\n}\n#endif\n';
}
function profile(files){
 check(files instanceof Map,'Attach a complete source project.');
 const installed=files.has(GENERATED);let policy=emptyPolicy(),header=text(files,HEADER),overworld=text(files,OVERWORLD);
 if(installed){const src=text(files,GENERATED),line=src.split('\n')[0];check(line.startsWith('// PB_PROGRESSION_ACCESS '),'Unknown generated policy.');policy=validatePolicy(JSON.parse(line.slice(25)));check(src===renderNativeProgressionPolicy(policy),'Generated policy has been edited outside the tool.');header=replaceOnce(header,PATCH_HEADER,BASE_HEADER);overworld=replaceOnce(overworld,PATCH_WARP,BASE_WARP);}
 const originals=new Map([[HEADER,sourceBytes(header)],[OVERWORLD,sourceBytes(overworld)]]);
 for(const [p,[len,hash]]of Object.entries(YELLOW_ACCESS_FILES)){const b=originals.get(p)||files.get(p);check(b?.length===len&&crc32(b)===hash,'Reviewed source profile differs at '+p+'. Native export is unavailable.');}
 const early=new Set([...header.split('static inline int PikaYellowEarlyMap')[1].matchAll(/case (MAP_[A-Z0-9_]+):/g)].map(m=>m[1])),later=new Set([...header.split('static inline int PikaYellowEarlyMap')[0].matchAll(/case (MAP_[A-Z0-9_]+):/g)].map(m=>m[1]));
 check(early.size&&later.size&&![...early].some(m=>later.has(m)),'Native era membership is ambiguous.');
 return{installed,policy,header,overworld,early,later};
}
const readable=s=>s.replace(/^MAP_|^FLAG_PY_FRLG_|^FLAG_|^gMapGroup_?/g,'').replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
function safeOptionalInterior(m,graph,files,includes){
 if(!['early','later'].includes(m.classification)||!/_HOUSE\d*$/.test(m.id)||/(PLAYER|RIVAL|PROFESSOR|LAB|LORELEI|BILL|FUJI|OAK|GREEN|BLUE|GYM|CENTER|CENTRE|MART|WAREHOUSE)/.test(m.id))return false;
 const d=m.data;if(d.map_type!=='MAP_TYPE_INDOOR'||d.shared_events_map||d.shared_scripts_map||d.object_events_no_include||d.coord_events?.length||d.connections?.length||d.bg_events?.some(x=>x.type!=='sign')||d.object_events?.some(x=>x.trainer_type!=='TRAINER_TYPE_NONE'||String(x.flag)!=='0'||String(x.graphics_id).includes('ITEM_BALL')))return false;
 const outs=graph.filter(e=>e.from===m.id),ins=graph.filter(e=>e.to===m.id);
 if(!outs.length||!ins.length||outs.some(e=>e.kind!=='warp'||!e.to.startsWith('MAP_'))||ins.some(e=>e.kind!=='warp')||new Set(outs.map(e=>e.to)).size!==1||ins.some(e=>e.from!==outs[0].to))return false;
 const preferred='data/pikayellow/maps/'+m.dir+'/scripts.inc',base='data/maps/'+m.dir+'/scripts.inc',path=m.classification==='early'&&includes.includes('.include "'+preferred+'"')?preferred:base;
 if(!files.has(path)||!includes.includes('.include "'+path+'"'))return false;
 const raw=text(files,path),labels=new Set([...raw.matchAll(/^([A-Za-z_][A-Za-z0-9_]*)(?:::|:)\s*$/gm)].map(x=>x[1]));
 if((d.object_events||[]).concat(d.bg_events||[]).some(e=>e.script&&!['0','0x0'].includes(String(e.script))&&!labels.has(e.script)))return false;
 // No calls, flags, gifts, shops, warp commands, trainer battles, or map-load
 // scripts. Only reviewed local dialogue/sign/cry instructions and text labels.
 if(raw.split('\n').some(l=>{const s=l.trim();return s&&!s.startsWith('//')&&!s.startsWith('@')&&!/^[A-Za-z_][A-Za-z0-9_]*(?:::|:)$/.test(s)&&!/^\.byte 0$/.test(s)&&!/^\.string "/.test(s)&&!/^msgbox [A-Za-z_][A-Za-z0-9_]*(?:, MSGBOX_(?:NPC|SIGN|DEFAULT|AUTOCLOSE))?$/.test(s)&&! /^(?:end|lock|faceplayer|waitse|waitmoncry|release)$/.test(s)&&!/^playmoncry SPECIES_[A-Z0-9_]+, CRY_MODE_NORMAL$/.test(s);}))return false;
 for(const x of raw.matchAll(/^\s*msgbox ([A-Za-z_][A-Za-z0-9_]*)/gm))if(!labels.has(x[1]))return false;
 m.optionalScriptCrc=crc32(files.get(path));m.optionalParent=outs[0].to;return true;
}
function sourceGraph(files,p){
 const groups=JSON.parse(text(files,'data/maps/map_groups.json')),maps=[],ids=new Set(),graph=[],groupIds=new Set(),includes=text(files,'data/event_scripts.s');
 check(Array.isArray(groups.group_order)&&unique(groups.group_order),'Invalid native registry.');
 for(const group of groups.group_order){check(typeof group==='string'&&Array.isArray(groups[group])&&!groupIds.has(group),'Invalid native group.');groupIds.add(group);
  for(const dir of groups[group]){check(/^[A-Za-z0-9_]+$/.test(dir),'Invalid native map directory.');const d=JSON.parse(text(files,'data/maps/'+dir+'/map.json')),id=d.id;check(/^MAP_[A-Z0-9_]+$/.test(id)&&!ids.has(id),'Unknown or duplicate native map ID.');ids.add(id);
   const classification=p.early.has(id)?'early':p.later.has(id)?'later':'excluded',m={id,dir,name:readable(id),group,classification,data:d,eligible:false};maps.push(m);
   for(const [i,w]of (d.warp_events||[]).entries())graph.push({from:id,to:w.dest_map,kind:'warp',index:i,x:w.x,y:w.y,destWarp:w.dest_warp_id});
   for(const [i,c]of (d.connections||[]).entries())graph.push({from:id,to:c.map,kind:'connection',index:i,direction:c.direction,offset:c.offset});
  }
 }
 check([...p.early,...p.later].every(id=>ids.has(id)),'Source registry does not contain every reviewed gate map.');
 const byId=new Map(maps.map(m=>[m.id,m]));
 const classOf=id=>byId.get(id)?.classification||'dynamic';
 for(const m of maps){m.eligible=safeOptionalInterior(m,graph,files,includes);m.reason=m.eligible?'Reviewed optional dialogue-only interior with a return warp.':m.classification==='later'?'May be gated with the complete registered later era; individual critical/complex maps need review.':m.classification==='early'?'Existing early progression/recovery or unreviewed complex map.':'Excluded from the existing campaign; no reclassification.';
 }
 const scriptEdges=[];
 // Show explicit native script warp targets separately. Dynamic/native function
 // travel is not exhaustively provable by a source JSON scan.
 for(const [path,b] of files){const m=/^data\/(?:pikayellow\/)?maps\/([A-Za-z0-9_]+)\/scripts\.inc$/.exec(path);if(!m||!includes.includes('.include "'+path+'"'))continue;
  const owner=maps.find(x=>x.dir===m[1]);if(!owner)continue;
  for(const x of sourceText(b).matchAll(/^\s*(warp\w*|set(?:dynamic)?warp\w*)\s+(MAP_[A-Z0-9_]+)\b/gm))scriptEdges.push({from:owner.id,to:x[2],kind:'script',path,command:x[1]});
 }
 for(const m of maps.filter(x=>x.eligible))if(scriptEdges.some(e=>e.to===m.id||e.from===m.id)){m.eligible=false;delete m.optionalParent;delete m.optionalScriptCrc;m.reason='Explicit scripted travel references this map; manual dependency review required.';}
 const edges=graph.map(e=>({...e,fromClass:classOf(e.from),toClass:classOf(e.to)})),cross=edges.filter(e=>e.fromClass!==e.toClass),liveCross=cross.filter(e=>e.fromClass!=='excluded'&&e.toClass!=='excluded'&&e.toClass!=='dynamic');
 const graphCrc=crc({maps:maps.map(({id,dir,group,classification,eligible,optionalScriptCrc,optionalParent})=>({id,dir,group,classification,eligible,optionalScriptCrc,optionalParent})),edges,scriptEdges});
 return{maps,byId,edges,scriptEdges,cross,liveCross,graphCrc};
}
function nativeFlags(files){
 const out=[],defs=text(files,'include/constants/pikayellow_campaign.h');
 for(const m of defs.matchAll(/^#define (FLAG_[A-Z0-9_]+)\s+(0x[0-9a-fA-F]+|\d+)\s*$/gm)){const rec=FLAGS[m[1]];out.push({symbol:m[1],number:Number(m[2]),name:rec?.name||readable(m[1]),reviewed:!!rec,writer:rec?.writer,path:rec?.path,map:rec?.map});}
 for(const [sym,r]of Object.entries(FLAGS)){check(out.filter(f=>f.symbol===sym&&f.number===r.number).length===1,'Reviewed flag binding missing: '+sym);check(new RegExp('^\\s*setflag '+sym+'\\s*$','m').test(text(files,r.path)),'Reviewed flag writer is missing: '+sym);}
 // Reject explicit clear/toggle of the reviewed permanent flags. New-game
 // save initialization and external save editing remain outside this audit.
 const re=new RegExp('(?:\\b(?:clearflag|toggleflag)\\s+|\\bFlag(?:Clear|Toggle)\\s*\\(\\s*)('+Object.keys(FLAGS).join('|')+')\\b');
 for(const [path,b]of files)if(/\.(?:inc|c|h|s)$/.test(path)&&re.test(sourceText(b)))check(false,'Reviewed progression flag is cleared or toggled in '+path+'.');
 return out;
}
export function inspectNativeProgressionAccess(files){
 const p=profile(files),g=sourceGraph(files,p),flags=nativeFlags(files);
 for(const r of Object.values(FLAGS))check(g.byId.get(r.map)?.classification==='early','A reviewed condition writer is no longer in the early campaign.');
 for(const r of p.policy.maps)check(g.byId.get(r.map)?.eligible,'Installed partial map rule no longer has a reviewed optional interior.');
 return{profile:YELLOW_ACCESS_PROFILE,...g,flags,early:[...p.early],later:[...p.later],installed:p.installed,policy:p.policy,baselineCrc:crc(p.policy),baseline:{condition:{kind:'nativeFlag',ref:WAREHOUSE,expected:true,name:FLAGS[WAREHOUSE].name},earlyName:'Existing early era',laterName:'Existing later era'}};
}
export function nativeProgressionCatalogue(files){try{return{catalog:inspectNativeProgressionAccess(files),problem:''};}catch(e){return{catalog:null,problem:e.message};}}
function buildPolicy(project,c){
 validateProgressionAccess(project);const p=project.progressionAccess||{conditions:[],groups:[],gates:[]},policy=emptyPolicy(),extra=new Map();const later=new Set(c.later),allFlags=new Set();

 for(const gate of p.gates.filter(g=>g.enabled)){
  check(gate.kind==='mapEntry','Warp-only and connection-only gates are portable designs; this reviewed adapter implements all map entrances.');
  const group=p.groups.find(g=>g.id===gate.groupId),mapIds=group.members.map(m=>{check(m.kind==='nativeMap','Choose a native source map rather than a project-only map.');return m.ref;});
  const flags=gate.conditionIds.map(id=>{const cond=p.conditions.find(x=>x.id===id);check(cond.kind==='nativeFlag'&&cond.expected===true&&Object.hasOwn(FLAGS,cond.ref),'This adapter requires a reviewed existing permanent native flag in its SET state. Clear-state and other condition kinds remain design-only.');return cond.ref;});
  for(const f of flags)check(!mapIds.includes(FLAGS[f].map),'A gate cannot block its own condition writer.');
  const allLater=mapIds.length===later.size&&mapIds.every(m=>later.has(m));
  if(allLater){for(const f of flags)allFlags.add(f);continue;}
  for(const id of mapIds){const m=c.byId.get(id);check(m?.eligible,'Map '+id+' is not a reviewed optional interior. Choose a complete later-era group or an eligible interior; critical hubs and excluded maps are protected.');check(!mapIds.includes(m.optionalParent),'The gated interior must retain its unblocked return map.');if(!extra.has(id))extra.set(id,new Set());for(const f of flags)extra.get(id).add(f);}
 }
 policy.allLater=sort([...allFlags]);policy.maps=[...extra].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([map,flags])=>({map,flags:sort([...flags].filter(f=>!later.has(map)||!allFlags.has(f)))})).filter(r=>r.flags.length);
 return validatePolicy(policy);
}
export function reviewNativeProgressionAccess(files,project,catalog=null){
 const c=catalog||inspectNativeProgressionAccess(files),p=project.progressionAccess;check(p,'Create a progression access design first.');
 const policy=buildPolicy(project,c);
 return{version:1,profile:c.profile,graphCrc:c.graphCrc,baselineCrc:c.baselineCrc,design:progressionDesignKey(p),policy};
}
export function applyNativeProgressionAccess(original,files,project){
 const p=project?.progressionAccess;if(!p)return{files,report:null};
 validateProgressionAccess(project);
 const enabled=p.gates.some(g=>g.enabled);
 if(!p.review){check(!enabled,'Enabled progression rules need native review (or disable them as drafts) before source export.');return{files,report:null};}
 const c=inspectNativeProgressionAccess(original),review=p.review,policy=buildPolicy(project,c);
 check(review.profile===c.profile&&review.graphCrc===c.graphCrc&&review.design===progressionDesignKey(p)&&same(policy,review.policy),'Native source, graph or draft changed. Review again.');
 check(review.baselineCrc===c.baselineCrc||same(policy,c.policy),'Installed gate policy changed. Reattach and review.');
 const current=inspectNativeProgressionAccess(files);check(current.graphCrc===c.graphCrc&&same(current.policy,c.policy),'Another source edit changed a gate dependency. Export map/script changes separately and reattach.');
 for(const k of [...Object.keys(YELLOW_ACCESS_FILES),GENERATED])check(bytesEqual(original.get(k),files.get(k)),'Another source edit changed '+k+'.');
 if(same(policy,c.policy))return{files,report:{profile:c.profile,policy,changed:false}};
 const normalized=profile(original),out=new Map(files),empty=!policy.allLater.length&&!policy.maps.length;
 if(empty){out.set(HEADER,sourceBytes(normalized.header));out.set(OVERWORLD,sourceBytes(normalized.overworld));out.delete(GENERATED);}
 else{out.set(HEADER,sourceBytes(replaceOnce(normalized.header,BASE_HEADER,PATCH_HEADER)));out.set(OVERWORLD,sourceBytes(replaceOnce(normalized.overworld,BASE_WARP,PATCH_WARP)));out.set(GENERATED,sourceBytes(renderNativeProgressionPolicy(policy)));}
 return{files:out,report:{profile:c.profile,policy,changed:true,native:'Map-entry predicate and safe blocked-warp fallback only; existing era membership and map/event data retained.'}};
}
