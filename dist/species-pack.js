// Portable, engine-independent Pokémon designs. No ROM IDs or bindings.
// Sprite frames are editable index grids, never resized or quantised on import.
import{spriteId,DEFAULT_PALETTE,validateSpriteStudio,VIEW_SIZES}from'./sprite-workbench.js';
import{crc32,makeZip}from'./zip.js';
import{sourcePath}from'./source-archive.js';
import{creatureDefaults,validateCreature}from'./creature-model.js';
import{EXPANDED_TYPE_NAMES}from'./expanded-form-native.js';

export const SPECIES_PACK_FORMAT='pokebacon-species-pack';
export const PACK_LIMIT=24*1024*1024;
export const PACK_ROLES=['front','back','icon','overworld','follower'];
const TYPES=['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','fire','water','grass','electric','psychic','ice','dragon','dark','fairy'];
const STAT_KEYS=['hp','attack','defense','speed','specialAttack','specialDefense'];
const LEARN_KEYS=['levelUp','tm','hm','tutor','egg'];
const META_KEYS=['key','name','kind','parent','types','stats','abilities','abilityDesigns','learnsets','evolutions','breeding','dex','catchRate','baseExperience','friendship','growthRate','evYield','heldItems','drops','formCriteria','notes'];
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const obj=(v,label,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw Error(label+' contains an invalid or unsupported field.');return v;};
const str=(v,label,n=128)=>{if(typeof v!=='string'||!v.trim()||v.length>n||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw Error('Invalid '+label+'.');return v;};
const text=(v,n,label)=>{if(typeof v!=='string'||v.length>n||v.includes('\0'))throw Error('Invalid '+label+'.');return v;};
const integer=(v,a,b,label)=>{if(!int(v,a,b))throw Error('Invalid '+label+'.');return v;};
const key=v=>{if(typeof v!=='string'||!(/^[a-z0-9][a-z0-9_-]{0,39}:[a-z0-9][a-z0-9_-]{0,79}$/).test(v))throw Error('Use a stable species key, e.g. gondara:platy.');return v;};
// New authoring inputs only. Imported/package keys and existing references remain strict.
export function normalizeNewSpeciesKey(value){
 if(typeof value!=='string')throw Error('Enter a species key, e.g. gondara:platy.');
 const parts=value.trim().toLowerCase().split(':');
 if(parts.length!==2)throw Error('Use project:species, e.g. gondara:platy.');
 const normalized=parts.map(p=>p.trim().replace(/\s+/g,'-')).join(':');
 try{return key(normalized);}catch{throw Error('Use project:species with letters, numbers, hyphens or underscores, e.g. gondara:platy. Project max 40 characters, species max 80.');}
}
export function suggestNewSpeciesKey(projectName,speciesName){
 const slug=(v,max,fallback)=>String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^[^a-z0-9]+/,'').slice(0,max).replace(/[-_]+$/,'')||fallback;
 return slug(projectName,40,'my-project')+':'+slug(speciesName,80,'pokemon');
}
export function reviewNewSpeciesKey(project,value){
 const normalized=normalizeNewSpeciesKey(value);
 if((project.spriteStudio?.groups||[]).some(g=>g.portableSpecies?.key===normalized))throw Error('Species key '+normalized+' is already in use. Open that Pokémon or choose another key; nothing has been replaced.');
 return normalized;
}
const ref=(v,label)=>{const n=str(v,label,96);if(/^\d+$/.test(n))throw Error('Use a semantic '+label+', not a ROM number.');return n;};
const opt=(out,input,k,fn)=>{if(Object.hasOwn(input,k)){out[k]=input[k]===null?null:fn(input[k]);}};
const list=(v,label,max,fn)=>{if(!Array.isArray(v)||v.length>max)throw Error('Invalid '+label+'.');return v.map(fn);};
const uniq=(rows,label)=>{if(new Set(rows).size!==rows.length)throw Error('Duplicate '+label+'.');return rows;};
function numericRecord(v,label,keys,min,max){obj(v,label,keys);const out={};for(const k of keys)if(Object.hasOwn(v,k))out[k]=integer(v[k],min,max,label+' '+k);return out;}
export function validateSpeciesMetadata(input){
 obj(input,'Pokémon metadata',META_KEYS);const out={key:key(input.key),name:str(input.name,'Pokémon name',80)};
 opt(out,input,'kind',v=>{if(!['new','regional','alternate','evolution'].includes(v))throw Error('Invalid Pokémon kind.');return v;});
 opt(out,input,'parent',key);
 opt(out,input,'types',v=>{const t=uniq(list(v,'types',2,x=>{const n=str(x,'type',16).toLowerCase();if(!TYPES.includes(n))throw Error('Unknown standard type: '+n);return n;}),'type');if(!t.length)throw Error('Choose one or two types.');return t;});
 opt(out,input,'stats',v=>numericRecord(v,'base stats',STAT_KEYS,1,255));
 opt(out,input,'abilities',v=>{obj(v,'abilities',['primary','secondary','hidden']);const a={};for(const k of ['primary','secondary','hidden'])opt(a,v,k,x=>typeof x==='object'?{custom:key(obj(x,'custom ability reference',['custom']).custom)}:ref(x,'ability name'));return a;});
 opt(out,input,'abilityDesigns',v=>{const rows=list(v,'ability designs',32,r=>{obj(r,'ability design',['key','name','description','rules']);const a={key:key(r.key),name:ref(r.name,'ability name'),description:text(r.description,1024,'ability description'),rules:list(r.rules,'ability rules',32,rule=>{obj(rule,'ability rule',['when','condition','target','effect','parameter','value']);const o={when:str(rule.when,'ability trigger',160),condition:str(rule.condition,'ability condition',160),effect:str(rule.effect,'ability effect',160)};opt(o,rule,'target',x=>str(x,'ability target',80));opt(o,rule,'parameter',x=>text(x,160,'ability parameter'));opt(o,rule,'value',x=>{if(typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>10000)throw Error('Invalid ability rule value.');return x;});return o;})};return a;});uniq(rows.map(r=>r.key),'ability design key');return rows;});
 for(const v of Object.values(out.abilities||{}))if(v?.custom&&!out.abilityDesigns?.some(a=>a.key===v.custom))throw Error('Custom ability recipe not embedded: '+v.custom);
 opt(out,input,'learnsets',v=>{obj(v,'learnsets',LEARN_KEYS);const a={};for(const k of LEARN_KEYS)opt(a,v,k,rows=>list(rows,k+' moves',512,r=>{if(k==='levelUp'){obj(r,'level-up entry',['level','move']);return{level:integer(r.level,0,255,'move level'),move:ref(r.move,'move name')};}return ref(r,'move name');}));return a;});
 opt(out,input,'evolutions',v=>list(v,'evolutions',32,r=>{obj(r,'evolution',['method','target','level','item','condition']);const e={method:str(r.method,'evolution method',80),target:key(r.target)};opt(e,r,'level',x=>integer(x,1,100,'evolution level'));opt(e,r,'item',x=>ref(x,'evolution item'));opt(e,r,'condition',x=>str(x,'evolution condition',160));return e;}));
 opt(out,input,'breeding',v=>{obj(v,'breeding',['eggGroups','genderRatio','eggCycles','hatchSpecies']);const a={};opt(a,v,'eggGroups',x=>uniq(list(x,'egg groups',2,r=>ref(r,'egg group')),'egg group'));opt(a,v,'genderRatio',x=>{if(x==='genderless')return x;if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>100)throw Error('Female percentage must be 0–100 or genderless.');return x;});opt(a,v,'eggCycles',x=>integer(x,0,255,'egg cycles'));opt(a,v,'hatchSpecies',key);return a;});
 opt(out,input,'dex',v=>{obj(v,'dex',['category','entry','heightDm','weightHg','regionalNumber','nationalNumber']);const a={};opt(a,v,'category',x=>text(x,80,'dex category'));opt(a,v,'entry',x=>text(x,4096,'dex entry'));for(const k of ['heightDm','weightHg','regionalNumber','nationalNumber'])opt(a,v,k,x=>integer(x,0,65535,k));return a;});
 for(const [k,limit] of [['catchRate',255],['baseExperience',65535],['friendship',255]])opt(out,input,k,x=>integer(x,0,limit,k));
 opt(out,input,'growthRate',v=>ref(v,'growth rate'));opt(out,input,'evYield',v=>numericRecord(v,'EV yield',STAT_KEYS,0,3));
 opt(out,input,'heldItems',v=>list(v,'held items',8,r=>{obj(r,'held item',['item','chance']);return{item:ref(r.item,'held item name'),chance:integer(r.chance,0,100,'held item chance')};}));
 opt(out,input,'drops',v=>list(v,'item drops',32,r=>{obj(r,'item drop',['item','chance','quantity','on']);if(!['defeat','capture','both'].includes(r.on))throw Error('Invalid item drop trigger.');return{item:ref(r.item,'item drop name'),chance:integer(r.chance,0,100,'item drop chance'),quantity:integer(r.quantity,1,999,'item drop quantity'),on:r.on};}));
 opt(out,input,'formCriteria',v=>{obj(v,'form criteria',['method','item','condition']);if(!['heldItem','custom'].includes(v.method))throw Error('Unknown form criterion.');const f={method:v.method};opt(f,v,'item',x=>ref(x,'held form item'));opt(f,v,'condition',x=>str(x,'form condition',160));if(v.method==='heldItem'&&(!f.item||f.condition)||v.method==='custom'&&(!f.condition||f.item))throw Error('Supply exactly the item name or custom condition for the chosen trigger.');return f;});
 if(out.formCriteria&&out.kind!=='alternate'&&out.kind!=='regional')throw Error('Form criteria belong to an alternate or regional form.');
 opt(out,input,'notes',v=>text(v,4096,'notes'));
 return out;
}
function palette(p,label){if(!Array.isArray(p)||p.length<1||p.length>16||p.some(c=>typeof c!=='string'||!/^#[a-f0-9]{6}$/i.test(c)))throw Error('Invalid '+label+' palette; 1–16 colours including index zero.');return [...p.map(c=>c.toLowerCase()),...Array(16-p.length).fill('#000000')];}
function dim(n){return int(n,8,128)&&n%8===0;}
function frame(p,w,h){if(!Array.isArray(p)||p.length!==w*h||p.some(n=>!int(n,0,15)))throw Error('Invalid sprite frame; supply exact palette indices, 0–15.');return [...p];}
function validateArt(input){
 obj(input,'sprite art',PACK_ROLES);const out={};
 for(const [role,v]of Object.entries(input)){
  obj(v,role+' view',['width','height','normal','shiny','frames']);
  if(!dim(v.width)||!dim(v.height))throw Error(role+' dimensions must be multiples of 8, 8–128 pixels.');
  if(!Array.isArray(v.frames)||!v.frames.length||v.frames.length>64)throw Error(role+' requires 1–64 frames.');
  const normal=palette(v.normal,'normal'),shiny=v.shiny!==undefined&&v.shiny!==null?palette(v.shiny,'shiny'):null,frames=v.frames.map(p=>frame(p,v.width,v.height));
  if(frames.some(p=>p.some(n=>n>=v.normal.length||shiny&&n>=v.shiny.length)))throw Error(role+' contains an index outside its supplied palette.');
  out[role]={width:v.width,height:v.height,normal,shiny,frames};
 }
 return out;
}
export function parseSpeciesPack(text){
 if(typeof text!=='string'||text.length>PACK_LIMIT)throw Error('Choose a Pokémon JSON under 24 MB.');
 let p;try{p=JSON.parse(text);}catch{throw Error('Invalid Pokémon package JSON.');}
 return normalizeSpeciesPack(p);
}
function normalizeSpeciesPack(p){
 obj(p,'Pokémon package',['format','version','species']);
 if(p.format!==SPECIES_PACK_FORMAT||p.version!==1||!Array.isArray(p.species)||!p.species.length||p.species.length>128)throw Error('Choose a version 1 Pokémon package containing 1–128 species.');
 let pixels=0;const species=p.species.map(s=>{obj(s,'Pokémon record',[...META_KEYS,'art']);const{art,...meta}=s;for(const v of Object.values(art??{})){if(Array.isArray(v?.frames))for(const f of v.frames)if(Array.isArray(f)&&(pixels+=f.length)>PACK_LIMIT/2)throw Error('Pokémon package contains too much indexed art.');}return{...validateSpeciesMetadata(meta),art:validateArt(art??{})};});
 uniq(species.map(s=>s.key),'species key');return{format:SPECIES_PACK_FORMAT,version:1,species};
}
export function speciesPackJSON(p){const text=JSON.stringify(normalizeSpeciesPack(p));if(new TextEncoder().encode(text).length>PACK_LIMIT)throw Error('Pokémon JSON exceeds 24 MB; export a smaller line.');return text;}
function metadataOf(s){const{art,...meta}=s;return meta;}
function groupFrom(s,id=spriteId()){
 const m=metadataOf(s),views={};for(const [role,v]of Object.entries(s.art)){
  views[role]={width:v.width,height:v.height,normal:[...v.normal],...(v.shiny?{shiny:[...v.shiny]}:{}),frames:v.frames.map(p=>[...p])};
 }
 // Blank role templates remain available for unfinished art. They are NOT
 // counted as completed sprites; no new colour or pixel is painted.
 for(const role of ['front','back','icon',...(views.follower?['follower']:['overworld'])]){
  if(views[role])continue;const[w,h,n]=VIEW_SIZES[role];
  views[role]={width:w,height:h,frames:Array.from({length:n},()=>Array(w*h).fill(0))};
 }
 const first=Object.values(s.art)[0],normal=first?.normal||DEFAULT_PALETTE;
 return{id,name:m.name,kind:'pokemon',normal:[...normal],shiny:[...(first?.shiny||normal)],views,portableSpecies:m,
   // Record which shiny palettes were supplied. The shared editor palette
   // is only a display fallback, not an invented shiny design.
   portableArtRoles:Object.keys(s.art),
   portableShinyRoles:Object.entries(s.art).filter(([,v])=>v.shiny).map(([r])=>r)};
}
function speciesFromGroup(g){
 if(!g.portableSpecies)throw Error('Only portable Pokémon can be exported in this format.');
 const meta=validateSpeciesMetadata({...g.portableSpecies,name:g.name}),art={};
 for(const role of PACK_ROLES){const v=g.views?.[role];if(!v||!v.frames.some(f=>f.some(Boolean))&&!(g.portableArtRoles||[]).includes(role))continue;
  art[role]={width:v.width,height:v.height,normal:v.normal||g.normal,shiny:(g.portableShinyRoles||[]).includes(role)?(v.shiny||g.shiny):null,frames:v.frames};
 }
 return{...meta,art:validateArt(art)};
}
export function exportSpeciesPack(groups){
 if(!Array.isArray(groups)||!groups.length)throw Error('Choose at least one portable Pokémon.');
 return normalizeSpeciesPack({format:SPECIES_PACK_FORMAT,version:1,species:groups.map(speciesFromGroup)});
}
function knownRefs(project){const refs=new Set((project.sourceEngine?.sprites||[]).map(x=>x.groupId));for(const e of Object.values(project.romEdits||{}))for(const f of e.forms||[])refs.add(f.groupId);
 for(const m of project.maps||[])for(const n of m.markers||[])if(n.creatureGift)refs.add(n.creatureGift.groupId);
 return refs;
}
export function validatePortableSpeciesProject(project){
 const seen=new Set(),bound=knownRefs(project);
 for(const g of project.spriteStudio?.groups||[]){
  if(g.portableSpecies===undefined)continue;
  if(g.kind!=='pokemon'||bound.has(g.id)||g.source||g.creature)throw Error('Portable Pokémon cannot hold native ROM bindings.');
  const packed=speciesFromGroup(g),k=packed.key;
  if(seen.has(k))throw Error('Duplicate portable Pokémon key '+k+'.');seen.add(k);
  if(!Array.isArray(g.portableArtRoles)||g.portableArtRoles.some(r=>!PACK_ROLES.includes(r)||!g.views[r])||new Set(g.portableArtRoles).size!==g.portableArtRoles.length)throw Error('Invalid portable sprite role list.');
  if(!Array.isArray(g.portableShinyRoles)||g.portableShinyRoles.some(r=>!PACK_ROLES.includes(r)||!g.views[r])||new Set(g.portableShinyRoles).size!==g.portableShinyRoles.length)throw Error('Invalid portable shiny palette selection.');
 }
}
export function nativeSpeciesDraftWarning(project){
 const n=(project.spriteStudio?.groups||[]).filter(g=>g.portableSpecies!==undefined).length;
 return n?n+' portable Pokémon '+(n===1?'design remains':'designs remain')+' in the project only; '+(n===1?'it will':'they will')+' not appear in the compiled game until a supported native species adapter is available. Export the Pokémon package to share '+(n===1?'it':'them')+'.':'';
}
export function speciesMissing(s,keys=new Set()){
 const missing=[];
 for(const k of ['kind','types','stats','abilities','learnsets','evolutions','breeding','dex','catchRate','baseExperience','friendship','growthRate','evYield','heldItems'])if(s[k]==null)missing.push(k);
 if(s.stats)for(const k of STAT_KEYS)if(s.stats[k]==null)missing.push('stats.'+k);
 if(s.evYield)for(const k of STAT_KEYS)if(s.evYield[k]==null)missing.push('evYield.'+k);
 if(s.abilities)for(const k of ['primary','secondary','hidden'])if(!Object.hasOwn(s.abilities,k))missing.push('abilities.'+k);
 if(s.learnsets)for(const k of LEARN_KEYS)if(s.learnsets[k]==null)missing.push('learnsets.'+k);
 if(s.breeding)for(const k of ['eggGroups','genderRatio','eggCycles'])if(s.breeding[k]==null)missing.push('breeding.'+k);
 if(s.dex)for(const k of ['category','entry','heightDm','weightHg'])if(s.dex[k]==null||s.dex[k]==='')missing.push('dex.'+k);
 if(s.kind&&s.kind!=='new'&&!s.parent)missing.push('parent species key');
 for(const k of ['front','back','icon',...(s.art.follower?['follower']:['overworld'])]){
  const v=s.art[k],need=VIEW_SIZES[k];if(!v||v.frames.length<need[2]||v.frames.some(f=>!f.some(Boolean)))missing.push(k+' art frames');
  if(!v?.shiny)missing.push(k+' shiny palette');
 }
 const links=[s.parent,s.breeding?.hatchSpecies,...(s.evolutions||[]).map(e=>e.target)].filter(Boolean);
 const unsupported=['Native species ID and Pokédex allocation', 'Target-engine save/species-table compatibility'];
 if(Object.values(s.abilities||{}).some(a=>a?.custom))unsupported.push('Custom ability references need a supported source adapter');
 else if(s.abilities||s.abilityDesigns?.length)unsupported.push('Ability name mapping and custom battle rules');
 if(s.learnsets)unsupported.push('Move name mapping and level-up/TM/HM/tutor/egg tables');
 if(s.evolutions?.length)unsupported.push('Native evolution methods and target species');
 if(s.drops?.length)unsupported.push('Custom item drop rules');
 if(s.formCriteria)unsupported.push('Native form criterion mapping');
 if(s.breeding)unsupported.push('Native breeding and hatch tables');
 if(Object.keys(s.art).length)unsupported.push('Target sprite dimensions, animation and palette binding');
 return{missing,unresolved:uniq([...new Set(links.filter(k=>!keys.has(k)))],'species reference'),unsupported};
}
export function reviewSpeciesPack(project,p){
 p=normalizeSpeciesPack(p);validatePortableSpeciesProject(project);
 const groups=project.spriteStudio?.groups||[],known=new Set([...groups.map(g=>g.portableSpecies?.key).filter(Boolean),...p.species.map(s=>s.key)]),bound=knownRefs(project);
 const rows=p.species.map(s=>{const old=groups.find(g=>g.portableSpecies?.key===s.key),drafts=old&&Object.keys(project.spriteStudio?.drafts||{}).some(k=>k.startsWith('custom:'+old.id+':')),result=speciesMissing(s,known);
  const blocked=!!old&&(bound.has(old.id)||drafts);const status=!old?'add':speciesPackJSON({format:SPECIES_PACK_FORMAT,version:1,species:[speciesFromGroup(old)]})===speciesPackJSON({format:SPECIES_PACK_FORMAT,version:1,species:[s]})?'same':blocked?'blocked':'replace';
  return{key:s.key,name:s.name,status,reason:blocked?'Existing sprite layers or native references would be affected. Keep both designs under different keys or resolve dependencies first.':'',...result};});
 return{pack:p,rows,capacity:128-groups.length};
}
export function applySpeciesPack(project,p,{replace=false}={}){
 const review=reviewSpeciesPack(project,p),s=project.spriteStudio||{version:1,groups:[],palettes:[],drafts:{}};
 if(replace&&review.rows.some(r=>r.status==='blocked'))throw Error('A replacement is blocked by existing sprite layers or references.');
 const added=review.rows.filter(r=>r.status==='add').length;
 if(added>review.capacity)throw Error('This project supports at most 128 sprite groups.');
 const groups=[...s.groups];let replaced=0;
 for(const [i,row]of review.rows.entries()){
  const incoming=review.pack.species[i];if(row.status==='add')groups.push(groupFrom(incoming));
  else if(row.status==='replace'&&replace){const j=groups.findIndex(g=>g.portableSpecies?.key===row.key);groups[j]=groupFrom(incoming,groups[j].id);replaced++;}
 }
 const next={...s,groups},candidate={...project,spriteStudio:next};
 validateSpriteStudio(candidate,new Set((project.assets||[]).map(a=>a.id)));validatePortableSpeciesProject(candidate);
 project.spriteStudio=next;
 return{added,replaced,skipped:review.rows.length-added-replaced};
}
export function updatePortableSpecies(project,groupId,input){
 const meta=validateSpeciesMetadata(input),s=project.spriteStudio,g=s?.groups.find(g=>g.id===groupId);
 if(!g?.portableSpecies)throw Error('Portable Pokémon no longer exists.');
 if(meta.key!==g.portableSpecies.key)throw Error('The stable species key cannot be changed; create a separate Pokémon.');
 const next={...g,name:meta.name,portableSpecies:meta},candidate={...project,spriteStudio:{...s,groups:s.groups.map(x=>x.id===groupId?next:x)}};
 validatePortableSpeciesProject(candidate);validateSpriteStudio(candidate,new Set((project.assets||[]).map(a=>a.id)));Object.assign(g,next);
}
// Explicit independent-species conversion of an existing editable group.
 // Keep its UUID and draft keys, so layers, references and artwork are not copied,
 // resized or flattened. Native numeric IDs are deliberately not inferred.
 export function reviewGroupPromotion(project,groupId,input){
  const s=project.spriteStudio,g=s?.groups.find(g=>g.id===groupId);
  if(!g||g.kind!=='pokemon'||g.portableSpecies!==undefined)throw Error('Choose an ordinary custom Pokémon sprite group.');
  if(g.source||knownRefs(project).has(groupId))throw Error('This group has native source, form or gift bindings; keep that group and create an independent design separately.');
  const c=validateCreature(creatureDefaults(structuredClone(g)));
  if(c.category!=='new')throw Error('A native form or evolution design is not an independent new species. Keep its existing form workflow.');
  if(c.parent&&!input.detachTemplate)throw Error('Confirm that the native parent/template is not the identity of the new independent species.');
  const types=[...new Set(c.types.map(t=>EXPANDED_TYPE_NAMES[t]?.toLowerCase()))];
  if(types.some(t=>!t||!TYPES.includes(t)))throw Error('Choose standard Pokémon types before registering the group.');
  if(Object.keys(g.views).some(r=>!PACK_ROLES.includes(r)))throw Error('This group contains unsupported sprite views.');
  const event=(project.spriteStudio?.abilities||[]).some(a=>a.groupId===groupId);
  if(event)throw Error('Resolve existing native ability bindings first.');
  const newKey=reviewNewSpeciesKey(project,input.key);
  if(c.evolutions.some(r=>r.method==='trade'&&r.param!==0))throw Error('Resolve nonzero trade evolution parameters before independent registration.');
  const name=g.name.trim(),designs=c.abilityDesigns.map(a=>{
   if(a.native?.enabled)throw Error('Disable and resolve native ability bindings before registration.');
   return{key:key(newKey.split(':')[0]+':ability-'+a.id.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,65)),name:a.name,description:a.description||'',rules:structuredClone(a.rules)};
  });
  const abilities={};for(const [i,k] of ['primary','secondary','hidden'].entries()){
   const n=c.abilities[i];if(n)abilities[k]=ref(input.abilityNames?.[n],k+' ability name');else if(i>0)abilities[k]=null;
  }
  const learnsets={levelUp:c.learnset.map(r=>({level:r.level,move:ref(input.moveNames?.[r.move],'move name')}))};
  const evolutions=c.evolutions.map(r=>({method:r.method,target:key(input.evolutionKeys?.[r.target]),...(r.method==='level'?{level:r.param}:r.method==='item'?{item:ref(input.itemNames?.[r.param],'item name')}:{})}));
  const meta=validateSpeciesMetadata({key:newKey,name,kind:'new',types,stats:Object.fromEntries(STAT_KEYS.map((k,i)=>[k,c.stats[i]])),abilities,abilityDesigns:designs,learnsets,evolutions,dex:{category:c.dexCategory||'',entry:c.description,heightDm:c.height,weightHg:c.weight},catchRate:c.catchRate,baseExperience:c.baseExp,friendship:c.friendship});
  // Preserve the old editable native data as an exact project-local snapshot.
  // The portable definition contains only semantic names and explicit unknowns.
  const next={...g,name:meta.name,portableSpecies:meta,legacyCreature:structuredClone(g.creature??c),
   portableArtRoles:Object.keys(g.views).filter(r=>g.views[r].frames.some(f=>f.some(Boolean))),
   portableShinyRoles:Object.keys(g.views).filter(r=>input.shinyConfirmed===true&&g.views[r].frames.some(f=>f.some(Boolean)))};
  delete next.creature;
  const candidate={...project,spriteStudio:{...s,groups:s.groups.map(x=>x.id===groupId?next:x)}};
  validateSpriteStudio(candidate,new Set((project.assets||[]).map(a=>a.id)));validatePortableSpeciesProject(candidate);
  const mon=speciesFromGroup(next),report=speciesMissing(mon,new Set([...s.groups.map(x=>x.portableSpecies?.key).filter(Boolean),meta.key]));
  return{next,report};
 }
 export function promoteSpriteGroup(project,groupId,input){
  const {next,report}=reviewGroupPromotion(project,groupId,input),s=project.spriteStudio;
  s.groups=s.groups.map(g=>g.id===groupId?next:g);return{group:next,report};
 }
export function portableSpeciesCopy(g){
 const copy=structuredClone(g);copy.id=spriteId();copy.name=(g.name+' copy').slice(0,80);
 if(copy.portableSpecies){
  const old=copy.portableSpecies.key,ns=old.split(':')[0],slug=old.split(':')[1].slice(0,46)+'-copy-'+copy.id.replace(/[^a-z0-9]/gi,'').toLowerCase().slice(-24);
  copy.portableSpecies={...copy.portableSpecies,key:key(ns+':'+slug),name:copy.name};
 }
 return copy;
}

// The package reader accepts only an exact root pokemon.json plus referenced
// PNG files. No source archives, BIOS, ROMs, symlinks or arbitrary extraction.
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
async function inflateBounded(b,size){
 if(typeof DecompressionStream==='undefined')throw Error('Deflated ZIP not supported by this browser; use a stored ZIP or JSON.');
 const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),out=new Uint8Array(size);let at=0;
 try{for(;;){const{value,done}=await reader.read();if(done)break;if(at+value.length>size)throw Error('ZIP exceeds declared file size.');out.set(value,at);at+=value.length;}}finally{await reader.cancel();}
 if(at!==size)throw Error('Incomplete ZIP file.');return out;
}
async function readPackZip(input){
 const b=new Uint8Array(input),v=new DataView(b.buffer);if(b.length<22||b.length>PACK_LIMIT)throw Error('Choose a Pokémon ZIP under 24 MB.');
 let end=-1;for(let p=b.length-22;p>=Math.max(0,b.length-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===b.length){end=p;break;}
 if(end<0)throw Error('Incomplete ZIP archive.');
 const count=v.getUint16(end+10,true),offset=v.getUint32(end+16,true);
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||!count||count>2048||offset+v.getUint32(end+12,true)!==end)throw Error('Use one ZIP archive, at most 2,048 files, without ZIP64.');
 const entries=new Map(),ranges=[];let at=offset,total=0;
 for(let i=0;i<count;i++){
  if(at+46>end||v.getUint32(at,true)!==0x02014b50)throw Error('Invalid ZIP directory.');
  const flags=v.getUint16(at+8,true),method=v.getUint16(at+10,true),crc=v.getUint32(at+16,true),packed=v.getUint32(at+20,true),size=v.getUint32(at+24,true),n=v.getUint16(at+28,true),extra=v.getUint16(at+30,true),comment=v.getUint16(at+32,true),local=v.getUint32(at+42,true),mode=v.getUint32(at+38,true)>>>16;
  if(at+46+n+extra+comment>end)throw Error('Truncated ZIP directory.');
  const raw=decoder.decode(b.subarray(at+46,at+46+n)),directory=raw.endsWith('/'),name=sourcePath(directory?raw.slice(0,-1):raw);at+=46+n+extra+comment;
  if((mode&0xf000)===0xa000||flags&1||![0,8].includes(method))throw Error('Use an unencrypted ZIP without symbolic links.');
  if(directory){if(size||packed)throw Error('ZIP directory contains data.');continue;}
  if(entries.has(name)||!['pokemon.json'].includes(name)&&!/^sprites\/[a-zA-Z0-9_./-]+\.png$/i.test(name))throw Error('Unexpected or duplicate ZIP file: '+name);
  if(size>(name==='pokemon.json'?PACK_LIMIT:256*1024)||(total+=size)>32*1024*1024)throw Error('Pokémon ZIP exceeds the unpacked data limit.');
  if(local+30>offset||v.getUint32(local,true)!==0x04034b50)throw Error('Missing ZIP header.');
  const ln=v.getUint16(local+26,true),le=v.getUint16(local+28,true),dataAt=local+30+ln+le,finish=dataAt+packed;
  if(dataAt>offset||finish>offset||decoder.decode(b.subarray(local+30,local+30+ln))!==raw||v.getUint16(local+6,true)!==flags||v.getUint16(local+8,true)!==method||ranges.some(([start,end])=>local<end&&finish>start))throw Error('ZIP header mismatch or overlapping entries.');
  ranges.push([local,finish]);
  const bytes=method===0?b.slice(dataAt,finish):await inflateBounded(b.subarray(dataAt,finish),size);
  if(bytes.length!==size||crc32(bytes)!==crc)throw Error('Corrupt ZIP file: '+name);
  entries.set(name,bytes);
 }
 if(at!==end||!entries.has('pokemon.json'))throw Error('ZIP must contain pokemon.json at its root.');
 return entries;
}
const rgbHex=(data,at)=>'#'+Array.from(data.slice(at,at+3),n=>n.toString(16).padStart(2,'0')).join('');
const pngHeader=(bytes,width,height)=>{
 if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||decoder.decode(bytes.subarray(12,16))!=='IHDR')throw Error('Expected a PNG sprite.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(8)!==13||view.getUint32(16)!==width||view.getUint32(20)!==height)throw Error('PNG sprite dimensions do not match the manifest; import never resizes artwork.');
};
export async function browserDecodeSpeciesPNG(bytes,width,height){
 pngHeader(bytes,width,height);const im=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 try{if(im.width!==width||im.height!==height)throw Error('Wrong PNG sprite dimensions.');const c=document.createElement('canvas');c.width=width;c.height=height;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(im,0,0);
 return ctx.getImageData(0,0,width,height).data;
 }finally{im.close();}
}
function validAlpha(data,w,h){if(!data||data.length!==w*h*4)throw Error('Invalid PNG pixels.');for(let i=3;i<data.length;i+=4)if(data[i]!==0&&data[i]!==255)throw Error('PNG sprite uses partial transparency; use only transparent or opaque pixels.');}
async function resolveArt(v,entries,used,decodePNG,role){
 obj(v,role+' view',['width','height','normal','shiny','frames','shinyFrames','previews']);
 const{width:w,height:h}=v;if(!dim(w)||!dim(h)||!Array.isArray(v.frames)||!v.frames.length||v.frames.length>64)throw Error('Invalid '+role+' dimensions or frame count.');
 const paths=v.frames.every(f=>typeof f==='string');
 if(!paths&&v.shinyFrames!==undefined)throw Error('Shiny PNGs require normal PNG frames as references.');
 if(paths&&v.previews!==undefined)throw Error('PNG references already are the sprites, not previews.');
 const read=async path=>{if(typeof path!=='string'||!/^sprites\/[a-zA-Z0-9_./-]+\.png$/i.test(path)||!entries.has(path))throw Error('Missing PNG sprite: '+path);used.add(path);const bytes=entries.get(path);pngHeader(bytes,w,h);const data=await decodePNG(bytes,w,h);validAlpha(data,w,h);return data;};
 if(!paths){
  const{previews,...data}=v;if(previews===undefined)return data;
  obj(previews,'PNG previews',['normal','shiny']);
  const exact=validateArt({[role]:data})[role];
  for(const kind of ['normal','shiny']){
   const files=previews[kind];if(files===undefined)continue;
   const colors=exact[kind];if(!colors||!Array.isArray(files)||files.length!==exact.frames.length)throw Error('PNG preview frames do not match indexed sprite.');
   for(let f=0;f<files.length;f++){
    const pixels=await read(files[f]);for(let i=0;i<w*h;i++){
     const index=exact.frames[f][i],alpha=pixels[i*4+3];if((index===0)!==(alpha===0)||index&&rgbHex(pixels,i*4)!==colors[index])throw Error('PNG preview differs from the lossless indexed sprite data.');
    }
   }
  }
  return data;
 }
 // Colour zero is transparency. Exact matching, not a closest-colour
 // fallback. A PNG may establish its palette if none was specified.
 const normal=v.normal===undefined?['#000000']:palette(v.normal,'normal').slice(0,v.normal.length),frames=[];
 for(const p of v.frames){
  const data=await read(p),indices=[];for(let i=0;i<data.length;i+=4){
   if(data[i+3]===0){indices.push(0);continue;}
   const color=rgbHex(data,i);let n=normal.indexOf(color,1);
   if(n<0){if(v.normal!==undefined)throw Error('PNG contains an opaque colour missing from its declared palette.');if(normal.length===16)throw Error('PNG uses more than 15 visible colours.');n=normal.push(color)-1;}
   indices.push(n);
  }frames.push(indices);
 }
 let shiny=v.shiny;
 if(v.shinyFrames!==undefined){
  if(!Array.isArray(v.shinyFrames)||v.shinyFrames.length!==frames.length)throw Error('Shiny PNGs must correspond to every normal pose.');
  const colors=palette(shiny??['#000000'],'shiny'),seen=new Map();
  for(let f=0;f<frames.length;f++){const data=await read(v.shinyFrames[f]);for(let i=0;i<frames[f].length;i++){
   const n=frames[f][i];if((!n)!==(data[i*4+3]===0))throw Error('Shiny and normal PNGs need identical transparent pixels.');if(!n)continue;
   const c=rgbHex(data,i*4);if(seen.has(n)&&seen.get(n)!==c||shiny!==undefined&&shiny!==null&&colors[n]!==c)throw Error('The shiny PNG is not a palette swap of the normal indexed poses.');seen.set(n,c);colors[n]=c;
  }}
  shiny=colors;
 }
 return{width:w,height:h,normal,shiny:shiny??null,frames};
}
export async function readSpeciesPackFile(file,{decodePNG=browserDecodeSpeciesPNG}={}){
 if(!file||!int(file.size,1,PACK_LIMIT))throw Error('Choose a Pokémon JSON or ZIP below 24 MB.');
 if(!/\.zip$/i.test(file.name||''))return parseSpeciesPack(await file.text());
 const entries=await readPackZip(await file.arrayBuffer()),used=new Set(['pokemon.json']);let p;
 try{p=JSON.parse(decoder.decode(entries.get('pokemon.json')));}catch{throw Error('Invalid pokemon.json in the ZIP.');}
 obj(p,'Pokémon package',['format','version','species']);
 if(p.format!==SPECIES_PACK_FORMAT||p.version!==1||!Array.isArray(p.species)||!p.species.length||p.species.length>128)throw Error('Invalid Pokémon package manifest.');
 for(const s of p.species){obj(s,'Pokémon record',[...META_KEYS,'art']);obj(s.art??{},'sprite art',PACK_ROLES);for(const[role,v]of Object.entries(s.art||{}))s.art[role]=await resolveArt(v,entries,used,decodePNG,role);}
 if([...entries.keys()].some(k=>!used.has(k)))throw Error('The ZIP contains an unreferenced sprite; list each PNG in pokemon.json.');
 return normalizeSpeciesPack(p);
}
// Standards-compliant PNG8 with 8-bit palette indices, transparency index zero,
// and uncompressed zlib blocks. The manifest keeps the exact index grids.
const concat=parts=>{const n=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const be32=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n>>>0);return b;};
function pngChunk(name,body){const type=encoder.encode(name),payload=concat([type,body]);return concat([be32(body.length),payload,be32(crc32(payload))]);}
function zlibStore(data){const parts=[new Uint8Array([0x78,0x01])];for(let at=0;at<data.length;){const n=Math.min(65535,data.length-at),inv=(~n)&65535;parts.push(new Uint8Array([at+n===data.length?1:0,n&255,n>>>8,inv&255,inv>>>8]),data.subarray(at,at+n));at+=n;}let a=1,b=0;for(const n of data){a=(a+n)%65521;b=(b+a)%65521;}parts.push(be32(b*65536+a));return concat(parts);}
export function speciesFramePNG(view,frameIndex,kind='normal'){
 const data=view.frames[frameIndex],colors=view[kind],w=view.width,h=view.height;
 if(!colors||!data)throw Error('No requested sprite frame or palette.');
 const ihdr=concat([be32(w),be32(h),new Uint8Array([8,3,0,0,0])]),plte=new Uint8Array(colors.length*3);
 colors.forEach((c,i)=>{const n=parseInt(c.slice(1),16);plte.set([n>>>16,n>>>8&255,n&255],i*3);});
 const raw=new Uint8Array((w+1)*h);for(let y=0;y<h;y++)raw.set(data.slice(y*w,(y+1)*w),y*(w+1)+1);
 return concat([new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),pngChunk('PLTE',plte),pngChunk('tRNS',new Uint8Array([0])),pngChunk('IDAT',zlibStore(raw)),pngChunk('IEND',new Uint8Array())]);
}
export function exportSpeciesPackZip(p){
 const manifest=normalizeSpeciesPack(p),entries=[];
 for(const mon of manifest.species)for(const [role,view]of Object.entries(mon.art)){
  const slug=mon.key.replace(':','/');view.previews={};
  for(const kind of ['normal','shiny']){
   if(!view[kind])continue;const paths=[];
   for(let i=0;i<view.frames.length;i++){const name='sprites/'+slug+'/'+role+'-'+kind+'-'+(i+1)+'.png';paths.push(name);entries.push([name,speciesFramePNG(view,i,kind)]);}
   view.previews[kind]=paths;
  }
 }
 const str=JSON.stringify(manifest);entries.unshift(['pokemon.json',encoder.encode(str)]);
 if(entries.length>2048||entries.reduce((total,[name,bytes])=>total+bytes.length+128+name.length*2,0)>PACK_LIMIT)throw Error('This ZIP would be too large; export a smaller Pokémon line or use JSON.');
 return makeZip(entries);
}
