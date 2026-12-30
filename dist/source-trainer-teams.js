// Reviewed base-campaign trainerproc teams. Native trainer IDs, class, AI,
// flags, battle scripts and advanced pool/difficulty records are not rewritten.
import{sha256Small}from'./sha256.js';
const PARTY='src/data/trainers_pikayellow.party',HEADER='src/data/trainers_pikayellow.h';
const REVIEWED_PROFILE=Object.freeze({id:'pikayellow-trainerproc-base-v1',extraItems:Object.freeze({'src/data/items.h':'d8d199c3f69111198c434898e348d33ab3d50388aa0a4094f6bc2ab91927886a','include/constants/items.h':'313650e37dd3f88c93c87803a984900673819d9dfdc36b720d1184c6d94d3c64'}),files:Object.freeze({'trainer_rules.mk':'f40a0ac28c04d6fd710b85b39f2058c12aad0d1cab482078bfde69c6e5c7eb37','tools/trainerproc/main.c':'a39ad0602d193b98c9a0eb7b8c30945644792a4c9a92873120ffb8cb9c67fb04','src/data.c':'27883fd7b8fc21100535b85f1b046ff0c080aabec31b3f81bc6a7a11c4a72f77','include/constants/species.h':'7c5e339da7a1d6e6a9e885dd2db3b5fb382b5165de126bafe2fbbf35b6e38443','include/constants/moves.h':'70b94d464e71b5c3ce3eeb0ba00480e11763f4d5577e35e3a36646af3d4363d2','include/constants/items.h':'313650e37dd3f88c93c87803a984900673819d9dfdc36b720d1184c6d94d3c64'})});
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
function hash(b){if(!(b instanceof Uint8Array)||b.length>16*1024*1024)return null;if(b.length<=2*1024*1024)return sha256Small(b);const parts=[];for(let i=0;i<b.length;i+=1024*1024)parts.push(sha256Small(b.subarray(i,i+1024*1024)));return sha256Small(enc('source-trainer-chunks-v1:'+b.length+':'+parts.join(':')));}
const read=(f,p)=>{const b=f.get(p);if(!(b instanceof Uint8Array)||!b.length||b.length>16*1024*1024)return null;try{const s=dec(b);return !s.includes('\r')?s:null;}catch{return null;}};
const same=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=s=>{throw Error('Trainer team: '+s);};
export const sourceBaseTrainerRole=id=>typeof id==='string'&&/^TRAINER_PY_FRLG_(?:LEADER_[A-Z0-9_]+|RIVAL_[A-Z0-9_]+)$/.test(id);
const nativeId=(s,p)=>typeof s==='string'&&new RegExp('^'+p+'_[A-Z0-9_]{1,120}$').test(s);
const nameToken=s=>typeof s==='string'&&s.length>0&&s.length<=100&&/^[A-Za-z0-9_ .'-]+$/.test(s)&&s===s.trim();
function nativeToken(s,p){
 if(!nameToken(s))return null;if(nativeId(s,p))return s;
 const base=s.toUpperCase().replace(/'/g,'');const id=p+'_'+(p==='SPECIES'?base.replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,''):base.replace(/[^A-Z0-9]/g,'_'));
 return nativeId(id,p)?id:null;
}
const ivsOK=x=>Array.isArray(x)&&x.length===6&&x.every(n=>Number.isInteger(n)&&n>=0&&n<=31);
const validMember=m=>m&&Object.keys(m).length===5&&nativeId(m.species,'SPECIES')&&Number.isInteger(m.level)&&m.level>=1&&m.level<=100&&(m.item===null||nativeId(m.item,'ITEM'))&&Array.isArray(m.moves)&&m.moves.length<=4&&m.moves.every(x=>nativeId(x,'MOVE'))&&new Set(m.moves).size===m.moves.length&&ivsOK(m.ivs);
const validTeam=a=>Array.isArray(a)&&a.length>=1&&a.length<=6&&a.every(validMember);
const stats=a=>a.map((n,i)=>n+' '+['HP','Atk','Def','SpA','SpD','Spe'][i]).join(' / ');
const ivPattern=/^IVs: (\d{1,2}) HP \/ (\d{1,2}) Atk \/ (\d{1,2}) Def \/ (\d{1,2}) SpA \/ (\d{1,2}) SpD \/ (\d{1,2}) Spe$/;
function parseMember(m){
 const lines=m.split('\n'),head=lines[0].split(' @ '),level=lines[1]?.match(/^Level: ([1-9][0-9]?|100)$/),ivs=lines[2]?.match(ivPattern);
 if(head.length>2||!level||!ivs||lines.length>7||lines.length<3)return null;
 const species=nativeToken(head[0],'SPECIES'),item=head.length===2?nativeToken(head[1],'ITEM'):null,moves=lines.slice(3).map(l=>l.startsWith('- ')?nativeToken(l.slice(2),'MOVE'):null),member={species,level:Number(level[1]),item,moves,ivs:ivs.slice(1).map(Number)};
 if(!species||head.length===2&&!item||!validMember(member))return null;return{member,raw:{species:head[0],item:head[1]??null,moves:lines.slice(3).map(l=>l.slice(2))},lineCount:lines.length};
}
function cMember(m,line){
 let s='            {\n#line '+line+'\n            .species = '+m.species+',\n            .gender = TRAINER_MON_RANDOM_GENDER,\n';
 if(m.item)s+='#line '+line+'\n            .heldItem = '+m.item+',\n';
 s+='#line '+(line+2)+'\n            .iv = TRAINER_PARTY_IVS('+[m.ivs[0],m.ivs[1],m.ivs[2],m.ivs[5],m.ivs[3],m.ivs[4]].join(', ')+'),\n#line '+(line+1)+'\n            .lvl = '+m.level+',\n            .ball = POKEBALL_COUNT,\n            .nature = NATURE_HARDY,\n            .dynamaxLevel = MAX_DYNAMAX_LEVEL,\n';
 if(m.moves.length)s+='            .moves = {\n#line '+(line+3)+'\n'+m.moves.map(x=>'                '+x+',\n').join('')+'            },\n';
 return s+'            },\n';
}
function cParty(members,start){let s='        .partySize = '+members.length+',\n        .party = (const struct TrainerMon[])\n        {\n';for(const m of members){s+=cMember(m,start);start+=3+m.moves.length+1;}return s+'        },\n    },\n';}
const validHeaderFields=new Set(['Name','Class','Pic','Gender','Music','Double Battle','AI','Items','Mugshot','Back Pic']);
function catalog(source,header,f,profile){
 const sourceLines=source.split('\n'),species=new Map(),moves=new Map(),items=new Map();
 const observe=(map,id,raw,kind)=>{if(!nativeId(id,kind)||/(?:_NONE|_EGG|_DEFAULT|_UNAVAILABLE)$/.test(id))return;const token=nativeToken(raw,kind)===id?raw:id;const old=map.get(id);if(!old||old===id&&token!==id)map.set(id,token);};
 for(const m of header.matchAll(/^#line (\d+)\n            \.species = (SPECIES_[A-Z0-9_]+),$/gm)){const raw=sourceLines[Number(m[1])-1]?.split(' @ ')[0];observe(species,m[2],raw,'SPECIES');}
 for(const m of header.matchAll(/^#line (\d+)\n            \.heldItem = (ITEM_[A-Z0-9_]+),$/gm)){const raw=sourceLines[Number(m[1])-1]?.split(' @ ')[1];observe(items,m[2],raw,'ITEM');}
 for(const r of header.matchAll(/^            \.moves = \{\n#line (\d+)\n((?:                MOVE_[A-Z0-9_]+,\n)+)            \},$/gm)){let line=Number(r[1]);for(const m of r[2].matchAll(/^                (MOVE_[A-Z0-9_]+),$/gm))observe(moves,m[1],sourceLines[line++-1]?.replace(/^- /,''),'MOVE');}
 // Extend held items only from the exact reviewed native item table: literal
 // non-NONE hold effects with a real native enum, never guessed key items.
 if(profile.extraItems&&Object.entries(profile.extraItems).every(([p,h])=>hash(f.get(p))===h)){
  const data=read(f,'src/data/items.h'),constants=read(f,'include/constants/items.h'),ids=new Set([...constants.matchAll(/^    (ITEM_[A-Z0-9_]+) = [0-9]+,/gm)].map(m=>m[1]));
  for(const m of data.matchAll(/^    \[(ITEM_[A-Z0-9_]+)\] =\n    \{\n([\s\S]*?)\n    \},/gm)){
   if(!ids.has(m[1])||!/^        \.holdEffect = HOLD_EFFECT_(?!NONE\b)[A-Z0-9_]+,[ \t]*$/m.test(m[2]))continue;
   const raw=m[2].match(/^        \.name = ITEM_NAME\("([^"\\]+)"\),$/m)?.[1];observe(items,m[1],raw,'ITEM');
  }
 }
 for(const [kind,map,path]of [['SPECIES',species,'include/constants/species.h'],['MOVE',moves,'include/constants/moves.h'],['ITEM',items,'include/constants/items.h']]){
  const text=read(f,path);if(!text){map.clear();continue;}
  const ids=new Set([...text.matchAll(new RegExp('^(?:[ \\t]*#define[ \\t]+|[ \\t]+)('+kind+'_[A-Z0-9_]+)(?:[ \\t]+(?:=|[^\\n])|,)', 'gm'))].map(m=>m[1]));
  for(const id of map.keys())if(!ids.has(id))map.delete(id);
 }
 const aliases=new Map([...read(f,'include/constants/moves.h').matchAll(/^[ \t]*(MOVE_[A-Z0-9_]+)[ \t]*=[ \t]*(MOVE_[A-Z0-9_]+),/gm)].map(m=>[m[1],m[2]])),moveCanonical=new Map();
 for(const id of moves.keys()){let n=id,seen=new Set();while(aliases.has(n)&&!seen.has(n)){seen.add(n);n=aliases.get(n);}moveCanonical.set(id,n);}
 return {species,moves,items,moveCanonical};
}
function supportedFiles(f,engine,profile){return engine==='pokeemerald'&&f instanceof Map&&Object.entries(profile.files).every(([p,h])=>hash(f.get(p))===h)&&f.has(PARTY)&&f.has(HEADER);}
function inspect(f,engine,profile){
 if(!supportedFiles(f,engine,profile))return null;const s=read(f,PARTY),h=read(f,HEADER);
 if(!s||!h||!h.startsWith('//\n// DO NOT MODIFY THIS FILE! It is auto-generated from '+PARTY+'\n')||/^#line\s+\d+/m.test(s)||[...h.matchAll(/^#line \d+ "([^"]+)"/gm)].some(m=>m[1]!==PARTY))return null;
 const src=[...s.matchAll(/^=== (TRAINER_[A-Z0-9_]+) ===[ \t]*\n/gm)],heads=[...h.matchAll(/^#line (\d+)\n    \[DIFFICULTY_([A-Z_]+)\]\[(TRAINER_[A-Z0-9_]+)\] =\n/gm)],groups=[],unsupported=[],cat=catalog(s,h,f,profile);
 for(const [i,m]of src.entries()){
  const id=m[1];if(!sourceBaseTrainerRole(id))continue;const recordEnd=src[i+1]?.index??s.length,bodyStart=m.index+m[0].length,body=s.slice(bodyStart,recordEnd),sep=body.indexOf('\n\n');
  const bad=()=>unsupported.push(id);
  if(sep<0||src.filter(x=>x[1]===id).length!==1){bad();continue;}const prefix=body.slice(0,sep),attrs=prefix.split('\n').map(l=>l.match(/^([^:]+): (.*)$/)),keys=new Set(attrs.filter(Boolean).map(x=>x[1]));
  if(attrs.some(a=>!a||!validHeaderFields.has(a[1]))||keys.size!==attrs.length||!prefix.includes('Double Battle: No')||!keys.has('Name')||!keys.has('Class')){bad();continue;}
  const membersStart=bodyStart+sep+2,raw=s.slice(membersStart,recordEnd);if(!raw.endsWith('\n\n')){bad();continue;}
  const parsed=raw.slice(0,-2).split('\n\n').map(parseMember);if(parsed.some(m=>!m)||!validTeam(parsed.map(m=>m.member))){bad();continue;}
  const hits=heads.map((x,j)=>({x,j})).filter(({x})=>x[3]===id);if(hits.length!==1||hits[0].x[2]!=='NORMAL'){bad();continue;}
  const {x,j}=hits[0],headerEnd=heads[j+1]?.index??h.length,record=h.slice(x.index,headerEnd),needle='        .partySize = '+parsed.length+',\n',begin=record.indexOf(needle);
  const startLine=s.slice(0,membersStart).split('\n').length,endLine=s.slice(0,recordEnd).split('\n').length,recordLine=s.slice(0,m.index).split('\n').length;
  const members=parsed.map(p=>p.member);
  if(Number(x[1])!==recordLine||begin<0||record.indexOf(needle,begin+1)!==-1||record.slice(begin)!==cParty(members,startLine)||members.some(m=>!cat.species.has(m.species)||m.item&&!cat.items.has(m.item)||m.moves.some(x=>!cat.moves.has(x)))){bad();continue;}
  groups.push({trainer:id,name:attrs.find(a=>a[1]==='Name')[2],role:id.includes('_LEADER_')?'Gym leader':'Rival branch',members,parsed,membersStart,recordEnd,startLine,endLine,headerStart:x.index+begin,headerEnd});
 }
 return{groups,unsupported,catalog:cat,partyDigest:hash(f.get(PARTY)),headerDigest:hash(f.get(HEADER)),source:s,header:h};
}
const publicGroup=g=>({trainer:g.trainer,name:g.name,role:g.role,members:g.members});
const nameFor=(map,id)=>map.get(id)||id;
function memberSource(m,cat,old){
 const keep=(key,id,lookup)=>old&&old.member[key]===id?old.raw[key]:nameFor(lookup,id);
 return keep('species',m.species,cat.species)+(m.item?' @ '+keep('item',m.item,cat.items):'')+'\nLevel: '+m.level+'\nIVs: '+stats(m.ivs)+m.moves.map((v,i)=>'\n- '+(old&&old.member.moves[i]===v?old.raw.moves[i]:nameFor(cat.moves,v))).join('');
}
function legal(team,cat){return validTeam(team)&&team.every(m=>cat.species.has(m.species)&&(!m.item||cat.items.has(m.item))&&m.moves.every(x=>cat.moves.has(x))&&new Set(m.moves.map(x=>cat.moveCanonical.get(x)||x)).size===m.moves.length);}
export function trainerTeamTools(profile){
 function supported(f,engine){return supportedFiles(f,engine,profile);}
 function view(f,engine){const p=inspect(f,engine,profile);return p?{groups:p.groups.map(publicGroup),unsupported:p.unsupported,catalog:p.catalog,partyDigest:p.partyDigest,headerDigest:p.headerDigest}:null;}
 function validate(s){const q=s?.sourceTrainerTeamEdits;if(q===undefined)return;if(!q||Object.keys(q).length!==3||q.version!==1||q.profile!==profile.id||!Array.isArray(q.edits)||q.edits.length<1||q.edits.length>64)fail('Invalid reviewed trainer team settings.');const seen=new Set();for(const e of q.edits){if(!e||Object.keys(e).length!==5||!sourceBaseTrainerRole(e.trainer)||!/^([0-9a-f]{64})$/.test(e.partyDigest)||!/^([0-9a-f]{64})$/.test(e.headerDigest)||!validTeam(e.before)||!validTeam(e.after)||equal(e.before,e.after)||seen.has(e.trainer))fail('Invalid or duplicate trainer team edit.');seen.add(e.trainer);}}
 function queue(s,f,engine,id,team){
  validate(s);const p=inspect(f,engine,profile),g=p?.groups.find(g=>g.trainer===id);if(!g)fail('This exact normal-mode party and generated header are not reviewed.');if(!legal(team,p.catalog))fail('Choose one to six Pokémon, level 1–100, up to four distinct reviewed moves and a reviewed held item or none.');
  const edits=(s?.sourceTrainerTeamEdits?.edits||[]).filter(e=>e.trainer!==id);if(!equal(team,g.members))edits.push({trainer:id,partyDigest:p.partyDigest,headerDigest:p.headerDigest,before:structuredClone(g.members),after:structuredClone(team)});
  if(!edits.length)return null;const q={version:1,profile:profile.id,edits};validate({sourceTrainerTeamEdits:q});return q;
 }
 function apply(original,files,engine,s){
  validate(s);const q=s?.sourceTrainerTeamEdits;if(!q)return files;
  if(!supportedFiles(files,engine,profile)||!same(original.get(PARTY),files.get(PARTY))||!same(original.get(HEADER),files.get(HEADER)))fail('Another edit changes this trainer source or generated header. Export it separately.');
  const p=inspect(original,engine,profile);if(!p)fail('The exact reviewed trainerproc profile changed.');
  const edits=[];for(const e of q.edits){const g=p.groups.find(r=>r.trainer===e.trainer);if(!g||e.partyDigest!==p.partyDigest||e.headerDigest!==p.headerDigest||!equal(e.before,g.members)||!legal(e.after,p.catalog))fail('The original trainer or its available native data changed: '+e.trainer);
   const newSource=e.after.map((m,i)=>memberSource(m,p.catalog,g.parsed[i])).join('\n\n')+'\n\n',oldLines=g.endLine-g.startLine,newLines=newSource.split('\n').length-1;edits.push({...g,newSource,delta:newLines-oldLines,after:e.after});}
  edits.sort((a,b)=>a.membersStart-b.membersStart);if(edits.some((e,i)=>i>0&&(e.membersStart<edits[i-1].recordEnd||e.headerStart<edits[i-1].headerEnd)))fail('Trainer source/header order is not reviewed.');let source='',sourceAt=0,header='',headerAt=0,offset=0;
  const shift=n=>edits.reduce((v,e)=>v+(n>=e.endLine?e.delta:0),n);
  const shiftHeader=s=>s.replace(/^#line ([1-9]\d*)$/gm,(_,n)=>'#line '+shift(Number(n)));
  for(const e of edits){source+=p.source.slice(sourceAt,e.membersStart)+e.newSource;sourceAt=e.recordEnd;header+=shiftHeader(p.header.slice(headerAt,e.headerStart))+cParty(e.after,e.startLine+offset);headerAt=e.headerEnd;offset+=e.delta;}
  source+=p.source.slice(sourceAt);header+=shiftHeader(p.header.slice(headerAt));
  const out=new Map(files);out.set(PARTY,enc(source));out.set(HEADER,enc(header));
  const checked=inspect(out,engine,profile);if(!checked||q.edits.some(e=>!equal(checked.groups.find(g=>g.trainer===e.trainer)?.members,e.after)))fail('The rebuilt normal-party source and header do not match. Nothing was written.');return out;
 }
 return{supported,view,validate,queue,apply};
}
const reviewed=trainerTeamTools(REVIEWED_PROFILE);
export const sourceTrainerTeamsSupported=reviewed.supported,inspectSourceTrainerTeams=reviewed.view,validateSourceTrainerTeamEdits=reviewed.validate,queueSourceTrainerTeamEdit=reviewed.queue,applySourceTrainerTeamEdits=reviewed.apply;
