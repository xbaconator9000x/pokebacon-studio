// Read-only native trainer coverage. Never allocates IDs or patches teams.
// Source records are evidence, not gameplay approval or a snapshot of save RAM.
import {sourceText,sourceBytes} from './source-archive.js';
import {sourceRematchCatalog} from './source-rematch-catalog.js';
import {inspectNativeRematches,inspectNativeRematchRegistrySource} from './source-native-rematches.js';
const PARTY='src/data/trainers_pikayellow.party',HEADER='src/data/trainers_pikayellow.h';
const ID=/^TRAINER_[A-Z0-9_]+$/;
const read=(f,p)=>{try{return f?.get(p) instanceof Uint8Array?sourceText(f.get(p)):'';}catch{return '';}};
const add=(m,k,v)=>{const a=m.get(k)||[];a.push(v);m.set(k,a);};
const unique=a=>[...new Set(a)];
const LEVELS=['NORMAL','HARD','EASY'];
const speciesToken=s=>{const token=s.trim().replace(/\s+@.*$/,'').replace(/\s+\([MF]\)$/,'').trim().toUpperCase().replace(/['’]/g,'').replace(/[^A-Z0-9]+/g,'_');return token.startsWith('SPECIES_')?token:'SPECIES_'+token;};
const pending=(why='No separate native record.')=>({status:'pending',why,members:[]});
const unknown=why=>({status:'unverified',why,members:[]});
const na=why=>({status:'not applicable',why,members:[]});
export const sourceTrainerAuditAvailable=(f,engine)=>engine==='pokeemerald'&&f instanceof Map&&f.has(PARTY)&&read(f,'src/data.c').includes('#include "data/trainers_pikayellow.h"');
function sourceRows(s){
 const m=[...s.matchAll(/^=== (TRAINER_[A-Z0-9_]+) ===[ \t]*\r?$/gm)],out=new Map();
 for(const [i,x] of m.entries()){
  const text=s.slice(x.index+x[0].length,m[i+1]?.index??s.length).replaceAll('\r','').trim(),parts=text.split('\n\n'),head=parts[0],d=[...head.matchAll(/^Difficulty:\s*([^\n]+)$/gm)],difficulty=d.length?d[0][1].trim().toUpperCase():'NORMAL';
  const prop=k=>new RegExp('^'+k+':\\s*([^\\n]+)$','m').exec(head)?.[1]?.trim()||'';
  const levels=[...text.matchAll(/^Level:\s*(\d+)\s*$/gm)].map(x=>Number(x[1])),species=parts.slice(1).filter(p=>/^Level:\s*\d+/m.test(p)).map(p=>speciesToken(p.trim().split('\n')[0]));
  add(out,x[1]+':'+difficulty,{id:x[1],difficulty,name:prop('Name'),class:prop('Class'),pic:prop('Pic'),levels,species,valid:d.length<=1&&LEVELS.includes(difficulty)&&!!prop('Name')&&!!prop('Class')&&levels.length>=1&&levels.length<=6&&species.length===levels.length&&levels.every(n=>n>=1&&n<=100)});
 }
 return out;
}
function compiledRows(s){
 const m=[...s.matchAll(/^\s*\[DIFFICULTY_([A-Z_]+)\]\[\s*(TRAINER_[A-Z0-9_]+|\d+|0x[0-9a-f]+)\s*\]\s*=\s*$/gmi)],out=new Map();
 for(const [i,x]of m.entries()){
  const text=s.slice(x.index+x[0].length,m[i+1]?.index??s.length),members=[...text.matchAll(/\.species\s*=\s*(SPECIES_[A-Z0-9_]+)\s*,/g)].map(x=>({species:x[1]})),levels=[...text.matchAll(/\.lvl\s*=\s*(\d+)\s*,/g)].map(x=>Number(x[1])),size=Number(/\.partySize\s*=\s*(\d+)\s*,/.exec(text)?.[1]),name=/\.trainerName\s*=\s*_\("([^"]*)"\)/.exec(text)?.[1]||'',cls=/\.trainerClass\s*=\s*(TRAINER_CLASS_[A-Z0-9_]+)/.exec(text)?.[1]||'';
  const starts=[...text.matchAll(/\.species\s*=\s*(SPECIES_[A-Z0-9_]+)\s*,/g)];
  for(const [j,v]of members.entries()){
   v.level=levels[j];const part=text.slice(starts[j].index,starts[j+1]?.index??text.length),field=(k,p)=>new RegExp('\\.'+k+'\\s*=\\s*('+p+')\\s*,').exec(part)?.[1]||null;
   v.item=field('heldItem','ITEM_[A-Z0-9_]+');v.nature=field('nature','NATURE_[A-Z0-9_]+');
   v.ability=field('ability','ABILITY_[A-Z0-9_]+');v.abilityNum=field('abilityNum','[A-Z0-9_]+');
   const mv=/\.moves\s*=\s*\{([\s\S]*?)\}/.exec(part)?.[1]||'';v.moves=[...mv.matchAll(/\bMOVE_[A-Z0-9_]+\b/g)].map(x=>x[0]);
   v.ivs=/\.iv\s*=\s*TRAINER_PARTY_IVS\(([^)]+)\)/.exec(part)?.[1]?.split(',').map(x=>x.trim())||null;
   v.evs=/\.ev\s*=\s*\{([^}]+)\}/.exec(part)?.[1]?.split(',').map(x=>x.trim())||null;
  }
  add(out,x[2]+':'+x[1],{id:x[2],difficulty:x[1],members,levels,name,class:cls,ai:/\.aiFlags\s*=\s*([^,]+),/.exec(text)?.[1]?.trim()||null,items:[...(/\.items\s*=\s*\{([^}]+)\}/.exec(text)?.[1]||'').matchAll(/\bITEM_[A-Z0-9_]+\b/g)].map(x=>x[0]),valid:ID.test(x[2])&&LEVELS.includes(x[1])&&!!name&&!!cls&&members.length===size&&levels.length===size&&size>=1&&size<=6&&levels.every(n=>n>=1&&n<=100)&&text.includes('.party = (const struct TrainerMon[])')});
 }return out;
}
function numericIds(files){
 const direct=new Map(),alias=new Map(),conflicted=new Set();
 for(const p of ['include/constants/opponents.h','include/constants/opponents_hns.h','include/constants/opponents_frlg.h','include/constants/pikayellow_campaign.h'])for(const x of read(files,p).matchAll(/^\s*#define\s+(TRAINER_[A-Z0-9_]+)\s+(\d+|0x[0-9a-f]+|TRAINER_[A-Z0-9_]+)\s*(?:\/\/[^\n]*)?$/gmi)){
  const k=x[1],v=x[2];if(/^TRAINER_/.test(v)){if(alias.has(k)&&alias.get(k)!==v)conflicted.add(k);alias.set(k,v);}else{const n=Number(v);if(direct.has(k)&&direct.get(k)!==n)conflicted.add(k);direct.set(k,n);}
 }
 function resolve(k,seen=new Set()){if(conflicted.has(k)||seen.has(k))return null;if(direct.has(k))return direct.get(k);if(!alias.has(k))return null;seen.add(k);return resolve(alias.get(k),seen);}
 return resolve;
}
function team(src,gen,id,d){
 const a=src.get(id+':'+d)||[],b=gen.get(id+':'+d)||[];
 if(!a.length&&!b.length)return pending();
 if(a.length===1&&a[0].valid&&!b.length)return {...unknown('Source party exists, but generated native record is absent. Source-only roster below; compile/export before calling it configured.'),members:a[0].species.map((species,i)=>({species,level:a[0].levels[i]}))};
 if(a.length!==1||b.length!==1||!a[0].valid||!b[0].valid||a[0].name!==b[0].name||JSON.stringify(a[0].levels)!==JSON.stringify(b[0].levels)||JSON.stringify(a[0].species)!==JSON.stringify(b[0].members.map(m=>m.species)))return unknown('Source party and generated native row disagree, are duplicated, or use an unreviewed format.');
 return {status:'configured',why:'Separate source party and generated native row agree on identity, species, size and levels. Other generated fields are shown as authored, not independent legality or gameplay proof.',members:b[0].members,trainerAI:b[0].ai,trainerItems:b[0].items};
}
function mapRegionSets(files){
 const raw=read(files,'include/constants/region_map_sections.h'),template=read(files,'src/data/region_map/region_map_sections.constants.json.txt'),sectionData=read(files,'src/data/region_map/region_map_sections.json');
 let t=(raw||template).split('#if IS_HNS')[1]?.split(/^#else\b/m)[0]||'',names=[...t.matchAll(/^\s*(MAPSEC_[A-Z0-9_]+)\s*(?:=\s*1\s*)?,\s*$/gm)].map(x=>x[1]);
 // Source ZIPs can omit this generated header. Use the exact native Inja
 // template's declared ranges and the source HNS section order instead.
 if(!raw&&template.includes('for map_section in hns_map_sections'))try{const data=JSON.parse(sectionData);if(Array.isArray(data.hns_map_sections)&&data.hns_map_sections.every(x=>/^MAPSEC_[A-Z0-9_]+$/.test(x.id)))names=data.hns_map_sections.map(x=>x.id);}catch{}
 const range=(a,b)=>{const start=new RegExp('#define\\s+'+a+'\\s+(MAPSEC_[A-Z0-9_]+)').exec(t)?.[1],end=new RegExp('#define\\s+'+b+'\\s+(MAPSEC_[A-Z0-9_]+)').exec(t)?.[1],i=names.indexOf(start),j=names.indexOf(end);return new Set(i>=0&&j>=i?names.slice(i,j+1):[]);};
 const early=read(files,'include/pikayellow_map_gate.h').split('static inline int PikaYellowEarlyMap(unsigned id)')[1]?.split('static inline int PikaYellowMapAllowed')[0]||'';
 return {kanto:range('KANTO_MAPSEC_START','KANTO_MAPSEC_END'),johto:range('JOHTO_MAPSEC_START','JOHTO_MAPSEC_END'),alola:range('ALOLA_MAPSEC_START','ALOLA_MAPSEC_END'),early:new Set([...early.matchAll(/case (MAP_[A-Z0-9_]+):/g)].map(m=>m[1]))};
}
function mapEvidence(files){
 const sets=mapRegionSets(files),maps=new Map(),byTrainer=new Map(),scriptLabels=new Map(),registered=new Map(),entryPaths=new Set();
 // Only explicitly included paths are evidence. Do not guess by matching names.
 const todo=['data/event_scripts.s'];let complete=true;
 while(todo.length){const p=todo.pop();if(entryPaths.has(p))continue;entryPaths.add(p);const s=read(files,p);if(!s){complete=false;continue;}for(const m of s.matchAll(/\.include\s+"([^"]+)"/g))todo.push(m[1]);}
 for(const [p,b] of files){
  if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){try{const d=JSON.parse(sourceText(b));if(!/^MAP_[A-Z0-9_]+$/.test(d.id))continue;
   const region=sets.early.has(d.id)?'Early Kanto / Sevii':sets.johto.has(d.region_map_section)?'Johto':sets.kanto.has(d.region_map_section)?'Later Kanto':sets.alola.has(d.region_map_section)?'Other region':'Unclassified';maps.set(d.id,{map:d.id,name:p.split('/')[2],region,events:d.object_events||[]});}catch{complete=false;}}
  if(!entryPaths.has(p)||!/^data\/.*\.(?:inc|s)$/.test(p))continue;
  const t=read(files,p),labels=[...t.matchAll(/^([A-Za-z_][\w]*)(?:::|:)\s*$/gm)];
  for(const [i,m]of labels.entries()){
   const part=t.slice(m.index+m[0].length,labels[i+1]?.index??t.length),ids=unique([...part.matchAll(/^\s*trainerbattle(?:_[A-Za-z0-9_]+)?\s+(TRAINER_[A-Z0-9_]+)\s*,/gm)].map(x=>x[1])),calls=[...part.matchAll(/^\s*register_matchcall\s+(TRAINER_[A-Z0-9_]+)/gm)].map(x=>x[1]);
   if(ids.length)add(scriptLabels,m[1],{path:p,ids});for(const id of calls)add(registered,id,{path:p,label:m[1]});
  }
 }
 try{const groups=JSON.parse(read(files,'data/maps/map_groups.json'));if(!Array.isArray(groups.group_order)||groups.group_order.some(g=>!Array.isArray(groups[g])||groups[g].some(n=>!files.has('data/maps/'+n+'/map.json'))))complete=false;}catch{complete=false;}
 for(const map of maps.values()){
  for(const e of map.events){
   const refs=scriptLabels.get(e.script)||[];const local=refs.filter(x=>x.path===`data/maps/${map.name}/scripts.inc`||x.path===`data/pikayellow/maps/${map.name}/scripts.inc`);
   const shared=refs.filter(x=>x.path==='data/pikayellow/scripts/trainers_frlg.inc'),choices=local.length?local:shared;
   // If both overlay and original contain a different battle identity, do not
   // pretend that a textual search proved which branch runs.
   if(!choices.length)continue;
   const ids=unique(choices.flatMap(x=>x.ids));
   for(const id of ids)add(byTrainer,id,{map:map.map,name:map.name,region:map.region,evidence:choices.map(x=>x.path),ambiguous:ids.length!==1});
  }
 }
 return {maps,byTrainer,registered,complete};
}
function nativePhone(files,map){
 const battle=read(files,'src/battle_setup.c'),calls=read(files,'src/match_call.c');
 const block=/^#if IS_HNS\s*\nconst struct RematchTrainer gRematchTable\[[^\]]+\]\s*=\s*\{([\s\S]*?)^\};/m.exec(battle)?.[1];
 const info=/static const struct HnsMatchCallTrainerInfo sHnsMatchCallTrainers\[\]\s*=\s*\{([\s\S]*?)^\};/m.exec(calls)?.[1];
 const contacts=new Map(),chains=new Map(),warnings=[];
 if(!block||!info)return {contacts,chains,verified:false,warnings:['H&S native phone chain/contact table format not recognised.']};
 for(const line of block.split('\n').map(x=>x.trim()).filter(Boolean)){
  const x=/^\[(REMATCH_[A-Z0-9_]+)\]\s*=\s*REMATCH\(([^)]+)\),$/.exec(line);if(!x){warnings.push('Unparsed native H&S rematch row.');continue;}
  const parts=x[2].split(',').map(x=>x.trim()),base=parts[0],stages=parts.slice(1,-1),location=parts.at(-1);
  if(parts.length!==6||!ID.test(base)||stages.some(x=>!ID.test(x))||!/^MAP_[A-Z0-9_]+$/.test(location)||chains.has(base)){warnings.push('Ambiguous native H&S chain '+base);continue;}
  chains.set(base,{base,stages,map:location,region:map.maps.get(location)?.region||'Unclassified',index:x[1]});
 }
 for(const line of info.split('\n').map(x=>x.trim()).filter(Boolean)){
  const x=/^HNS_MC_(ENTRY[23]|ITEM[23])\(\s*([A-Za-z0-9_]+),\s*(TRAINER_[A-Z0-9_]+)(?:,[^)]*)?\),$/.exec(line);
  if(!x||contacts.has(x[3])){warnings.push('Ambiguous native H&S contact row.');continue;}
  contacts.set(x[3],{name:x[2],kind:x[1],dialogue:'MatchCall_HNS_'+x[2]+'_Battle',registration:map.registered.get(x[3])||[]});
 }
 if(contacts.size!==chains.size||[...contacts.keys()].some(k=>!chains.has(k)))warnings.push('Phone contacts and native rematch chains do not fully align.');
 return {contacts,chains,verified:warnings.length===0,warnings};
}
function difficultyInfo(files){
 const c=read(files,'include/config/battle.h'),s=read(files,'src/difficulty.c'),value=/^\s*#define\s+B_VAR_DIFFICULTY\s+([^\s/]+)/m.exec(c)?.[1]||null;
 const fallback=/gTrainers\[difficulty\]\[trainerId\]\.party\s*==\s*NULL\)\s*return DIFFICULTY_NORMAL;/.test(s);
 return {value,enabled:value===null?null:/^(?:0+|0x0+)$/i.test(value)?false:null,why:value===null?'Native difficulty setting not located.':/^(?:0+|0x0+)$/i.test(value)?'Native difficulty variable is disabled (B_VAR_DIFFICULTY = 0). Hard data remains pending independently.':'Nonzero difficulty setting located; save-locked new-game selection is not verified.',fallback};
}
export function inspectTrainerAudit(files,engine){
 if(!sourceTrainerAuditAvailable(files,engine))return null;
 const src=sourceRows(read(files,PARTY)),gen=compiledRows(read(files,HEADER)),resolve=numericIds(files),map=mapEvidence(files),phone=nativePhone(files,map),difficulty=difficultyInfo(files);
 const ids=new Set([...src.keys(),...gen.keys()].map(x=>x.split(':')[0])),candidates=new Map();
 try{
  // The separate existing writer's catalogue expects only one party per ID.
  // Give its read-only candidate search a temporary Normal-only view so the
  // presence of legitimate Hard/Easy rows cannot hide ordinary candidates.
  // The original source Map and all write eligibility checks remain unchanged.
  const raw=read(files,PARTY),blocks=[...raw.matchAll(/^=== (TRAINER_[A-Z0-9_]+) ===[ \t]*\r?$/gm)],normalOnly=raw.slice(0,blocks[0]?.index??raw.length)+blocks.map((m,i)=>raw.slice(m.index,blocks[i+1]?.index??raw.length)).filter(b=>!/^Difficulty:\s*(?:HARD|EASY)\s*$/mi.test(b)).join('');
  const view=new Map(files);view.set(PARTY,sourceBytes(normalOnly));for(const x of sourceRematchCatalog(view))candidates.set(x.base,x);
 }catch{}
 let installed=null;try{installed=inspectNativeRematches(files,engine);}catch{}
 const registry=files.has('src/data/pikayellow_rematch_registry.inc'),installedByBase=new Map((installed?.entries||[]).map(x=>[x.base,x]));let registrySource=[],registryMalformed=false;try{registrySource=inspectNativeRematchRegistrySource(files)||[];}catch{registryMalformed=true;}const authoredByBase=new Map(registrySource.map(x=>[x.base,x]));
 const stageParents=new Map();for(const chain of phone.chains.values())for(const id of chain.stages)if(id!==chain.base)add(stageParents,id,chain.base);
 for(const [base,v]of candidates)for(const st of v.stages)if(st.id!==base)add(stageParents,st.id,base);for(const v of registrySource)for(const st of v.stages)if(st.id!==v.base)add(stageParents,st.id,v.base);
 const stages=(xs,base,badges=[])=>xs.map((id,i)=>({id,numeric:resolve(id),stage:i+1,badgeGate:badges[i]??null,repeatsEarlier:id===base||xs.slice(0,i).includes(id),normal:team(src,gen,id,'NORMAL'),hard:team(src,gen,id,'HARD')}));
 const rows=[];let reserved=0;for(const id of ids){
  if(id==='TRAINER_NONE'&&resolve(id)===0){reserved++;continue;}
  const normal=team(src,gen,id,'NORMAL'),hard=team(src,gen,id,'HARD'),meta=(src.get(id+':NORMAL')||src.get(id+':HARD')||[])[0]||{},g=(gen.get(id+':NORMAL')||gen.get(id+':HARD')||[])[0]||{};
  const contact=phone.contacts.get(id),chain=phone.chains.get(id),candidate=candidates.get(id),inst=installedByBase.get(id),authored=authoredByBase.get(id),maps=unique((map.byTrainer.get(id)||[]).map(x=>x.map)).map(x=>map.maps.get(x)).filter(Boolean);
  if(chain&&map.maps.has(chain.map)&&!maps.some(x=>x.map===chain.map))maps.push(map.maps.get(chain.map));
  if(candidate&&map.maps.has(candidate.map)&&!maps.some(x=>x.map===candidate.map))maps.push(map.maps.get(candidate.map));if(authored&&map.maps.has(authored.map)&&!maps.some(x=>x.map===authored.map))maps.push(map.maps.get(authored.map));
  const parents=unique(stageParents.get(id)||[]),directMaps=maps.length;
  if(!directMaps)for(const base of parents){const loc=phone.chains.get(base)?.map||candidates.get(base)?.map||authoredByBase.get(base)?.map;if(map.maps.has(loc)&&!maps.some(x=>x.map===loc))maps.push(map.maps.get(loc));}
  const regions=unique(maps.map(x=>x.region)),region=regions.length===1?regions[0]:regions.length?'Ambiguous':'Unclassified';
  const role=parents.length&&!directMaps?'Rematch stage record':parents.length?'Initial or shared stage (review)':'Initial / standalone record';
  const ph=contact&&chain?{status:'configured',why:'Native H&S phone contact and shared rematch table match. Not a separate promoted phone roster.',contact,chain:chain.index,stages:stages(chain.stages,id),promotion:'Pending separate special phone upgrade team and permanent minimum tier; current/pending tier needs live save-state verification. Ordinary VS Seeker should use the current standard team, including native progression upgrades, not create a phone upgrade.'}:contact||chain?{status:'unverified',why:'Phone contact and native rematch chain do not both resolve.',contact,stages:chain?stages(chain.stages,id):[],promotion:'Unverified'}:{status:phone.verified?'not applicable':'unverified',why:phone.verified?'No current H&S phone contact; future selected contact applicability remains a planning decision.':'Complete native phone data not verified.',stages:[],promotion:'Not applicable to an unconfigured contact.'};
  const vs=inst?{status:'configured',why:'Reviewed native VS Seeker registry explicitly contains this trainer.',stages:stages(inst.stages.map(x=>x.id),id,inst.stages.map(x=>x.badges))}:authored?{status:'unverified',why:'The source registry explicitly names these stage IDs and badge gates, but the attached runtime/catalog is not independently verified.',stages:stages(authored.stages.map(x=>x.id),id,authored.stages.map(x=>x.badges))}:candidate?{status:'pending',why:registry?'Possible stage records found; installed registry not independently verified for this trainer.':'Ordinary progression candidate stages exist; no installed reviewed early-Kanto VS Seeker registry is configured.',stages:stages(candidate.stages.map(x=>x.id),id)}:chain?{status:'unverified',why:'H&S native chain may be shared by native systems; no separate reviewed VS Seeker roster or schedule for this trainer.',stages:[]}:{status:map.complete&&phone.verified&&files.has(HEADER)&&!registryMalformed?'not applicable':'unverified',why:map.complete&&phone.verified&&files.has(HEADER)&&!registryMalformed?'No reviewed VS Seeker chain found in the inspected source. Future applicability remains a planning decision.':'Native table/include evidence incomplete; applicability is unknown.',stages:[]};
  // No inferred Champion relation from levels, trainer names, or native
  // rematch rows. No separate route mapping installed/reviewed in this profile.
  const champ=region==='Johto'?{normal:pending('Separate Johto Champion initial route binding is not verified.'),hard:pending('Separate Johto Champion Hard route binding is not verified.'),rematches:ph.stages.length||vs.stages.length?'Pending separate Champion Normal and Hard stage bindings.':'No currently identified rematch stage; applicability review pending.'}:['Early Kanto / Sevii','Later Kanto','Other region'].includes(region)?{normal:na('Outside the Johto campaign route.'),hard:na('Outside the Johto campaign route.'),rematches:'Not applicable outside Johto.'}:{normal:unknown('Map/chapter association not yet resolved.'),hard:unknown('Map/chapter association not yet resolved.'),rematches:'Applicability pending map/chapter review.'};
  const newTrainer=region==='Johto'?{status:'unverified',why:'Native Johto-associated record located; separate New Trainer route binding and save selection are not verified.',nativeRecord:id}:['Early Kanto / Sevii','Later Kanto','Other region'].includes(region)?{status:'not applicable',why:'Outside Johto campaign route.'}:{status:'unverified',why:'Map/chapter applicability not resolved.'};
  rows.push({id,numeric:resolve(id),name:meta.name||g.name||id,class:meta.class||g.class||'',role,parents,region,maps:maps.map(({map,name,region})=>({map,name,region})),normal,hard,phone:ph,vs,newTrainer,champion:champ});
 }
 const numericRecords=new Map();for(const r of rows)if(r.numeric!==null)add(numericRecords,r.numeric,r.id);for(const r of rows)r.numericAliases=(numericRecords.get(r.numeric)||[]).filter(id=>id!==r.id);
 rows.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 // Keep every native party/table record, including orphaned stage IDs, review
 // conflicts and unused aliases. Counts are source coverage, not approval.
 const summary={records:rows.length,reserved,normal:rows.filter(r=>r.normal.status==='configured').length,hard:rows.filter(r=>r.hard.status==='configured').length,phone:rows.filter(r=>r.phone.status==='configured').length,vs:rows.filter(r=>r.vs.status==='configured').length,vsCandidates:rows.filter(r=>r.vs.status==='pending').length,johto:rows.filter(r=>r.region==='Johto').length,unclassified:rows.filter(r=>['Unclassified','Ambiguous'].includes(r.region)).length};
 return {profile:'Yellow / Heart & Soul native source',difficulty,summary,rows,warnings:[...(registryMalformed?['Authored native VS Seeker registry is malformed; do not assume rematch applicability or stage activation.']:[]),...(!files.has(HEADER)?['Generated trainer table is absent; all authored source parties remain unverified until the native table exists.']:[]),...phone.warnings,...(!map.complete?['Map/event include closure incomplete; unmatched map and contact applicability remain unverified.']:[])],sourceOnly:true};
}
