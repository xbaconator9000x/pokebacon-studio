// Source-only reviewed coordinate warp facing. Ordinary warps, warp IDs,
// dynamic coordinates, transitions and unknown native implementations are untouched.
import{sha256Small}from'./sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const PROFILE_ID='pikayellow-coordinate-arrival-v1';
const REVIEWED_PROFILE=Object.freeze({
 id:PROFILE_ID,
 macro:'effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47',
 runtime:Object.freeze(['f60051c534c0acb20659780f1644a9276b35e644fc02edb865e8f367c45d536d','d17e2ea7e2c18a0a54f1bbeb4a36e41d56e94b96cb9a71dda6839eec1bf641db'])
});
export const WARP_FACINGS=Object.freeze(['default','north','south','east','west']);
const mode=v=>WARP_FACINGS.includes(v);
const scriptPath=p=>typeof p==='string'&&/^data\/pikayellow\/maps\/[A-Za-z0-9_]+\/scripts\.inc$/.test(p)&&p.length<=220;
const labelName=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)&&s.length<=200;
const hash=b=>b instanceof Uint8Array&&b.length<=2*1024*1024?sha256Small(b):null;
function read(f,p,limit=2*1024*1024){const b=f.get(p);if(!(b instanceof Uint8Array)||!b.length||b.length>limit)return null;try{return dec(b);}catch{return null;}}
function json(f,p){const s=read(f,p);if(s===null)return null;try{return JSON.parse(s);}catch{return null;}}
const validCoordinate=n=>Number.isInteger(n)&&n>=0&&n<=127;
const command=/^([ \t]+)(warp|warp_facing)[ \t]+(MAP_[A-Z0-9_]+),[ \t]*(\d{1,3}),[ \t]*(\d{1,3})(?:,[ \t]*DIR_(NORTH|SOUTH|EAST|WEST))?([ \t]*(?:@[^\r\n]*)?)$/;
const terminal=(lines,i)=>/^[ \t]+waitstate[ \t]*(?:@.*)?$/.test(lines[i+1]||'')&&(/^[ \t]+end[ \t]*(?:@.*)?$/.test(lines[i+2]||'')||/^[ \t]+releaseall[ \t]*(?:@.*)?$/.test(lines[i+2]||'')&&/^[ \t]+end[ \t]*(?:@.*)?$/.test(lines[i+3]||''));
const fail=s=>{throw Error('Arrival facing: '+s);};
const sameBytes=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function targets(f){
 const groups=json(f,'data/maps/map_groups.json'),layouts=json(f,'data/layouts/layouts.json');const ids=new Map(),layoutIds=new Map();
 if(!Array.isArray(groups?.group_order)||groups.group_order.length>128||new Set(groups.group_order).size!==groups.group_order.length||!Array.isArray(layouts?.layouts)||layouts.layouts.length>3000)return ids;
 for(const l of layouts.layouts){if(!l||typeof l.id!=='string'||!Number.isInteger(l.width)||!Number.isInteger(l.height))continue;layoutIds.set(l.id,layoutIds.has(l.id)?null:l);}
 for(const [bank,group]of groups.group_order.entries()){
  const names=groups[group];if(!Array.isArray(names)||names.length>128)continue;
  for(const [index,name]of names.entries()){
   if(typeof name!=='string'||!/^[A-Za-z0-9_]+$/.test(name))continue;
   const m=json(f,'data/maps/'+name+'/map.json'),l=layoutIds.get(m?.layout);
   if(!m||!/^[A-Z][A-Z0-9_]*$/.test(m.id||'')||!m.id.startsWith('MAP_')||!l||l.width<1||l.height<1)continue;
   const record={map:m.id,name,bank,index,layout:m.layout,width:l.width,height:l.height};
   ids.set(m.id,ids.has(m.id)?null:record);
  }
 }
 return ids;
}
function registered(f){const s=read(f,'data/event_scripts.s');if(s===null)return [];return [...new Set([...s.matchAll(/^[ \t]*\.include[ \t]+"(data\/pikayellow\/maps\/[A-Za-z0-9_]+\/scripts\.inc)"[ \t]*(?:@[^\r\n]*)?\r?$/gm)].map(m=>m[1]))].filter(scriptPath).slice(0,2048);}
const sameDestination=(a,b)=>a?.map===b?.map&&a?.name===b?.name&&a?.bank===b?.bank&&a?.index===b?.index&&a?.layout===b?.layout&&a?.width===b?.width&&a?.height===b?.height;
function rows(f,p,ids){
 const text=read(f,p),digest=hash(f.get(p));if(text===null||!digest)return [];
 const raw=text.split(/\n/),lines=raw.map(l=>l.replace(/\r$/,'')),labels=new Map(),candidates=[];let label=null,offset=0;
 for(let i=0;i<lines.length;i++){
  const line=lines[i],m=line.match(/^([A-Za-z_][A-Za-z0-9_]*):{1,2}[ \t]*(?:@.*)?$/);
  if(m){label=m[1];labels.set(label,(labels.get(label)||0)+1);}
  const w=label&&line.match(command);
  if(w&&labelName(label)&&terminal(lines,i)&&(w[2]==='warp_facing')===Boolean(w[6])){
   const map=w[3],x=Number(w[4]),y=Number(w[5]),d=ids.get(map);
   if(d&&validCoordinate(x)&&validCoordinate(y)&&x<d.width&&y<d.height)candidates.push({path:p,label,line:i+1,digest,original:line,mode:w[6]?.toLowerCase()||'default',map,x,y,destination:d,offset,end:offset+line.length,indent:w[1],tail:w[7]});
  }
  offset+=raw[i].length+1;
 }
 return candidates.filter(r=>labels.get(r.label)===1);
}
const identity=r=>r.path+'#'+r.line;
const publicRow=r=>({path:r.path,label:r.label,line:r.line,digest:r.digest,original:r.original,map:r.map,x:r.x,y:r.y,mode:r.mode,destination:r.destination});
const allowedKeys=['path','label','line','digest','original','map','x','y','before','mode','destination'];
const isDest=d=>d&&Object.keys(d).length===7&&typeof d.map==='string'&&typeof d.name==='string'&&typeof d.layout==='string'&&validCoordinate(d.bank)&&validCoordinate(d.index)&&Number.isInteger(d.width)&&d.width>0&&Number.isInteger(d.height)&&d.height>0;
export function arrivalFacingTools(profile){
 function supported(f,engine){return engine==='pokeemerald'&&f instanceof Map&&hash(f.get('asm/macros/event.inc'))===profile.macro&&[profile.runtime].flat().includes(hash(f.get('src/overworld.c')));}
 function inspect(f,engine){if(!supported(f,engine))return [];const ids=targets(f);return registered(f).map(path=>({path,name:path.split('/').at(-2),rows:rows(f,path,ids).map(publicRow)})).filter(p=>p.rows.length);}
 function validate(s){const v=s?.sourceWarpFacingEdits;if(v===undefined)return;if(!v||v.version!==1||v.profile!==profile.id||Object.keys(v).length!==3||!Array.isArray(v.edits)||v.edits.length<1||v.edits.length>128)fail('Invalid reviewed warp facing edits.');
  const seen=new Set();for(const e of v.edits){const w=typeof e?.original==='string'&&e.original.match(command);if(!e||Object.keys(e).length!==allowedKeys.length||!allowedKeys.every(k=>Object.hasOwn(e,k))||!scriptPath(e.path)||!labelName(e.label)||!Number.isInteger(e.line)||e.line<1||e.line>100000||!/^([0-9a-f]{64})$/.test(e.digest)||!w||(w[2]==='warp_facing')!==Boolean(w[6])||e.before!==(w[6]?.toLowerCase()||'default')||!mode(e.before)||!mode(e.mode)||e.before===e.mode||e.map!==w[3]||e.x!==Number(w[4])||e.y!==Number(w[5])||!validCoordinate(e.x)||!validCoordinate(e.y)||!isDest(e.destination)||e.destination.map!==e.map||e.x>=e.destination.width||e.y>=e.destination.height||seen.has(identity(e)))fail('Invalid or duplicate coordinate warp edit.');seen.add(identity(e));}
 }
 function queue(s,f,engine,path,line,newMode){
  if(!mode(newMode))fail('Choose Default, North, South, East or West.');
  const r=inspect(f,engine).find(p=>p.path===path)?.rows.find(r=>r.line===line);if(!r)fail('No reviewed terminal coordinate warp at that location.');
  const existing=s?.sourceWarpFacingEdits;validate(s);const edits=(existing?.edits||[]).filter(e=>identity(e)!==identity(r));
  if(r.mode!==newMode){const {mode:before,...rest}=r;edits.push({...rest,before,mode:newMode});}
  if(!edits.length)return null;const result={version:1,profile:profile.id,edits};validate({sourceWarpFacingEdits:result});return result;
 }
 function apply(original,files,engine,s){
  validate(s);const setting=s?.sourceWarpFacingEdits;if(!setting)return files;
  if(!supported(original,engine)||!supported(files,engine))fail('The reviewed macro or native arrival implementation changed. Nothing is written.');
  const oldIds=targets(original),newIds=targets(files),oldPaths=new Set(registered(original)),newPaths=new Set(registered(files)),out=new Map(files);
  for(const path of new Set(setting.edits.map(e=>e.path))){
   if(!oldPaths.has(path)||!newPaths.has(path)||!sameBytes(original.get(path),files.get(path)))fail('Another queued edit changes this source script. Export and review those changes separately.');
   const originalRows=rows(original,path,oldIds),newRows=rows(files,path,newIds),replacements=[];
   for(const e of setting.edits.filter(e=>e.path===path)){
    const a=originalRows.find(r=>r.line===e.line),b=newRows.find(r=>r.line===e.line);
    if(!a||!b||a.digest!==e.digest||a.label!==e.label||a.original!==e.original||a.mode!==e.before||a.map!==e.map||a.x!==e.x||a.y!==e.y||!sameDestination(a.destination,e.destination)||!sameDestination(b.destination,e.destination))fail('Original command or destination layout changed: '+e.label);
    // Only this terminal coordinate command is replaced. Its destination, wait,
    // release/end and other original text are left byte-for-byte intact.
    const replacement=b.indent+(e.mode==='default'?'warp':'warp_facing')+' '+e.map+', '+e.x+', '+e.y+(e.mode==='default'?'':', DIR_'+e.mode.toUpperCase())+b.tail;
    replacements.push({...b,replacement});
   }
   let source=read(files,path);for(const r of replacements.sort((a,b)=>b.offset-a.offset))source=source.slice(0,r.offset)+r.replacement+source.slice(r.end);
   out.set(path,enc(source));
  }
  return out;
 }
 return{supported,inspect,validate,queue,apply};
}
const reviewed=arrivalFacingTools(REVIEWED_PROFILE);
export const sourceWarpFacingSupported=reviewed.supported,inspectSourceWarpFacings=reviewed.inspect,validateSourceWarpFacingEdits=reviewed.validate,queueSourceWarpFacingEdit=reviewed.queue,applySourceWarpFacingEdits=reviewed.apply;
