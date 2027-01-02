// Portable progression access design. Native adapters are a separate capability.
const ident=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v),name=v=>typeof v==='string'&&v.trim().length>0&&v.length<=100;
const check=(v,m)=>{if(!v)throw Error('Progression access: '+m);};
export const PROGRESSION_CONDITION_KINDS=Object.freeze({nativeFlag:'Existing game flag',questFlag:'Named project flag',sceneCompletion:'Scene completed'});
export const PROGRESSION_GATE_KINDS=Object.freeze({mapEntry:'Enter a map (all reviewed entrances)',warp:'Warp / door access',connection:'Walking map connection'});
export const emptyProgressionAccess=()=>({version:1,conditions:[],groups:[],gates:[]});
const refKey=m=>m.kind+':'+m.ref;
export function validateProgressionAccess(project){
 const p=project?.progressionAccess;const stateRefs=project?.sourceEngine?.sourceMapStates?.records?.filter(r=>r.condition?.conditionId)||[];if(p===undefined){check(!stateRefs.length,'Map states still use named progression conditions.');return;}
 check(p&&p.version===1&&JSON.stringify(p).length<=600000&&Object.keys(p).every(k=>['version','conditions','groups','gates','review'].includes(k)),'Invalid or oversized design.');
 const checkList=(xs,max)=>{check(Array.isArray(xs)&&xs.length<=max&&xs.every(x=>x&&ident(x.id)&&name(x.name))&&new Set(xs.map(x=>x.id)).size===xs.length,'Invalid or duplicate named records.');};
 checkList(p.conditions,128);checkList(p.groups,128);checkList(p.gates,128);
 const conditions=new Set(p.conditions.map(c=>c.id)),groups=new Set(p.groups.map(g=>g.id));
 for(const r of stateRefs){const c=p.conditions.find(c=>c.id===r.condition.conditionId);check(c&&c.kind===r.condition.kind&&c.ref===r.condition.ref&&c.expected===r.condition.expected,'A map state uses this condition. Remove or rebind the state before changing its meaning.');}
 for(const c of p.conditions){
  check(Object.keys(c).length===5&&Object.hasOwn(PROGRESSION_CONDITION_KINDS,c.kind)&&typeof c.expected==='boolean'&&(c.kind==='nativeFlag'?/^FLAG_[A-Z0-9_]{1,115}$/.test(c.ref):ident(c.ref)),'Choose an existing native flag, named project flag or scene completion.');
 }
 for(const g of p.groups){
  check(Object.keys(g).length===3&&Array.isArray(g.members)&&g.members.length>0&&g.members.length<=2048&&new Set(g.members.map(refKey)).size===g.members.length,'Map groups need 1–2048 unique map references.');
  for(const m of g.members)check(m&&Object.keys(m).length===2&&['nativeMap','projectMap'].includes(m.kind)&&(m.kind==='nativeMap'?/^MAP_[A-Z0-9_]{1,115}$/.test(m.ref):ident(m.ref)),'Invalid map reference.');
 }
 for(const g of p.gates)check(Object.keys(g).length===6&&typeof g.enabled==='boolean'&&Object.hasOwn(PROGRESSION_GATE_KINDS,g.kind)&&groups.has(g.groupId)&&Array.isArray(g.conditionIds)&&g.conditionIds.length>0&&g.conditionIds.length<=16&&new Set(g.conditionIds).size===g.conditionIds.length&&g.conditionIds.every(id=>conditions.has(id)),'Each gate needs a map group and 1–16 existing conditions.');
 if(p.review!==undefined){const r=p.review;check(r&&r.version===1&&ident(r.profile)&&Number.isInteger(r.graphCrc)&&r.graphCrc>=0&&r.graphCrc<=0xffffffff&&Number.isInteger(r.baselineCrc)&&r.baselineCrc>=0&&r.baselineCrc<=0xffffffff&&typeof r.design==='string'&&r.design.length<=500000&&r.policy&&typeof r.policy==='object'&&JSON.stringify(r.policy).length<=200000&&Object.keys(r).length===6,'Invalid native review; review again against the attached source.');}
}
export function progressionDesignKey(p){return JSON.stringify({version:1,conditions:p.conditions,groups:p.groups,gates:p.gates});}
export function evaluateProgressionCondition(c,values){
 if(!c)return 'unknown';const v=values instanceof Map?values.get(c.kind+':'+c.ref):values?.[c.kind+':'+c.ref];
 return typeof v!=='boolean'?'unknown':v===c.expected?'met':'blocked';
}
export function evaluateProgressionAccess(project,target,values,kind='mapEntry'){
 const p=project?.progressionAccess||emptyProgressionAccess(),rules=p.gates.filter(g=>g.enabled&&g.kind===kind&&p.groups.find(x=>x.id===g.groupId)?.members.some(m=>refKey(m)===refKey(target)));
 const details=rules.map(g=>({id:g.id,name:g.name,conditions:g.conditionIds.map(id=>{const c=p.conditions.find(x=>x.id===id);return{id,name:c?.name,result:evaluateProgressionCondition(c,values)};})}));
 const results=details.flatMap(r=>r.conditions.map(c=>c.result));
 return{status:results.includes('blocked')?'blocked':results.includes('unknown')?'unknown':'allowed',rules:details};
}
export function progressionConditionChoices(project,catalog=null){
 const out=[];
 for(const f of project?.questFlags||[])if(!f.hidden)out.push({kind:'questFlag',ref:f.id,name:f.name});
 for(const m of project?.maps||[])for(const n of m.markers||[])if(n.runtime?.action==='scene'&&n.runtime.repeat==='once')out.push({kind:'sceneCompletion',ref:n.id,name:n.title||'Scene completion',detail:m.name});
 for(const f of catalog?.flags||[])out.push({kind:'nativeFlag',ref:f.symbol,name:f.name,detail:f.reviewed?'Reviewed native progression writer':'Source flag · design only'});
 return out;
}
export function progressionMapChoices(project,catalog=null){
 return[...(project?.maps||[]).filter(m=>!m.sourceCanvasBinding?.stateId).map(m=>({kind:'projectMap',ref:m.id,name:m.name,group:'Editable project maps'})),...(catalog?.maps||[]).map(m=>({kind:'nativeMap',ref:m.id,name:m.name,group:m.group,classification:m.classification,eligible:m.eligible}))];
}
export function progressionIssues(project){
 const p=project?.progressionAccess;if(!p)return[];const issues=[];
 for(const c of p.conditions){if(c.kind==='questFlag'&&!project.questFlags?.some(x=>x.id===c.ref&&!x.hidden))issues.push(c.name+': named project flag is missing.');if(c.kind==='sceneCompletion'&&!project.maps?.some(m=>m.markers?.some(n=>n.id===c.ref&&n.runtime?.action==='scene'&&n.runtime.repeat==='once')))issues.push(c.name+': one-time scene is missing.');}
 for(const g of p.groups)for(const m of g.members)if(m.kind==='projectMap'&&!project.maps?.some(x=>x.id===m.ref))issues.push(g.name+': project map is missing ('+m.ref+').');
 return issues;
}
export function assertNoProgressionAccessInBinary(project){const p=project?.progressionAccess;if(p?.gates.some(g=>g.enabled))throw Error('Enabled progression access rules need a reviewed native source adapter. Disable the draft rules or export the matching reviewed source; no binary ROM was written.');}
