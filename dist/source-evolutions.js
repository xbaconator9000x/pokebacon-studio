// Stock evolution table tool. Parse only complete simple designated rows and
// require reviewed engine semantics and constants before exposing an editor.
import {sourceText,sourceBytes} from './source-archive.js';
import {crc32} from './zip.js';
const TABLE='src/data/pokemon/evolution.h',METHODS='include/constants/pokemon.h',SPECIES='include/constants/species.h',ITEMS='include/constants/items.h',ENGINE='src/pokemon.c';
const HEADER='const struct Evolution gEvolutionTable[NUM_SPECIES][EVOS_PER_MON] =\n{\n',END='};';
const profiles={
 pokefirered:{method:0x9585017f,species:0x8425eb74,item:0xe07b2cb6,fn:0x993333af,length:5465,arg:'type'},
 pokeemerald:{method:0x60272848,species:0x121c8eb3,item:0x4fb80878,fn:0x4d3dbc3b,length:5041,arg:'mode'}
};
const evoNames=['EVO_FRIENDSHIP','EVO_FRIENDSHIP_DAY','EVO_FRIENDSHIP_NIGHT','EVO_LEVEL','EVO_TRADE','EVO_TRADE_ITEM','EVO_ITEM','EVO_LEVEL_ATK_GT_DEF','EVO_LEVEL_ATK_EQ_DEF','EVO_LEVEL_ATK_LT_DEF','EVO_LEVEL_SILCOON','EVO_LEVEL_CASCOON','EVO_LEVEL_NINJASK','EVO_LEVEL_SHEDINJA','EVO_BEAUTY'];
export const evolutionLabels=Object.freeze(Object.fromEntries(evoNames.map((m,i)=>[m,['Friendship','Friendship (day)','Friendship (night)','Level up','Trade','Trade holding item','Use stone','Level: Attack > Defence','Level: Attack = Defence','Level: Attack < Defence','Level: Silcoon personality','Level: Cascoon personality','Level: Ninjask special','Level: Shedinja special','Beauty'][i]])));
const simple=new Set(['EVO_LEVEL','EVO_TRADE','EVO_TRADE_ITEM','EVO_ITEM','EVO_FRIENDSHIP','EVO_FRIENDSHIP_DAY','EVO_FRIENDSHIP_NIGHT']);
const stones=['ITEM_SUN_STONE','ITEM_MOON_STONE','ITEM_FIRE_STONE','ITEM_THUNDER_STONE','ITEM_WATER_STONE','ITEM_LEAF_STONE'];
const held=['ITEM_KINGS_ROCK','ITEM_DEEP_SEA_TOOTH','ITEM_DEEP_SEA_SCALE','ITEM_METAL_COAT','ITEM_DRAGON_SCALE','ITEM_UP_GRADE'];
const normal=s=>s.replaceAll('\r\n','\n'),text=(files,p)=>normal(sourceText(files.get(p))),hash=(files,p)=>crc32(sourceBytes(text(files,p)));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),key=/^SPECIES_[A-Z0-9_]+$/,method=/^EVO_[A-Z0-9_]+$/,param=/^(?:0|[1-9][0-9]{0,2}|ITEM_[A-Z0-9_]+)$/;
const need=(b,msg)=>{if(!b)throw Error(msg);};
export const evolutionParamMode=m=>m==='EVO_LEVEL'?'level':m==='EVO_ITEM'?'stone':m==='EVO_TRADE_ITEM'?'held':'none';
export const evolutionItemChoices=m=>m==='EVO_ITEM'?stones.slice():m==='EVO_TRADE_ITEM'?held.slice():[];
export const evolutionMethodChoices=engine=>[...simple].filter(m=>engine!=='pokefirered'||!['EVO_FRIENDSHIP_DAY','EVO_FRIENDSHIP_NIGHT'].includes(m));
export const evolutionDisplay=s=>s.replace(/^(?:SPECIES|ITEM)_/,'').toLowerCase().split('_').map(t=>t.charAt(0).toUpperCase()+t.slice(1)).join(' ');
function parseTable(raw,species){
 const s=normal(raw);need(s.startsWith(HEADER)&&s.trimEnd().endsWith(END),'Unsupported evolution table declaration.');
 const body=s.slice(HEADER.length,s.lastIndexOf(END)),rows=new Map(),positions=new Map();let at=0;
 const row=/\[([A-Z0-9_]+)\][ \t]*=[ \t]*\{((?:\s*\{[^{}]*\}\s*,?\s*)+)\},(?=\s|$)/g;
 for(const m of body.matchAll(row)){
  // Closing outer brace is distinct from each inner rule brace. Strict
  // full-body coverage prevents accidentally editing conditional C rows.
  need(!body.slice(at,m.index).trim(),'Unknown evolution table content.');
  const speciesId=m[1];need(species.has(speciesId)&&!rows.has(speciesId),'Invalid or repeated evolution species.');
  const rules=[];let end=0;
  const inner=/\{\s*(EVO_[A-Z0-9_]+)\s*,\s*(0|[1-9][0-9]{0,2}|ITEM_[A-Z0-9_]+)\s*,\s*(SPECIES_[A-Z0-9_]+)\s*\}/g;
  for(const r of m[2].matchAll(inner)){
   need(m[2].slice(end,r.index).trim()===(rules.length?',':''),'Unknown evolution rule content.');
   need(evoNames.includes(r[1])&&species.has(r[3]),'Unknown evolution method or target.');
   rules.push({method:r[1],param:r[2],target:r[3]});end=r.index+r[0].length;
  }
  need(rules.length>0&&rules.length<=5&&!m[2].slice(end).trim(),'Invalid evolution row.');
  rows.set(speciesId,rules);positions.set(speciesId,[HEADER.length+m.index,HEADER.length+m.index+m[0].length]);at=m.index+m[0].length;
 }
 need(!body.slice(at).trim(),'Unknown end of evolution table.');
 return {s,rows,positions};
}
export function inspectSourceEvolutions(files,engine){
 try{
  const p=profiles[engine];need(p&&[TABLE,METHODS,SPECIES,ITEMS,ENGINE].every(f=>files.has(f)),'Reviewed source components required.');
  need(hash(files,METHODS)===p.method&&hash(files,SPECIES)===p.species&&hash(files,ITEMS)===p.item,'Unreviewed evolution constants.');
  const code=text(files,ENGINE),sig='u16 GetEvolutionTargetSpecies(struct Pokemon *mon, u8 '+p.arg+', u16 evolutionItem)\n{';
  need(code.split(sig).length===2,'Evolution engine not unique.');
  const a=code.indexOf(sig),z=code.indexOf('\n}',a);need(z>=a,'Missing evolution engine.');
  const fn=sourceBytes(code.slice(a,z+2));need(fn.length===p.length&&crc32(fn)===p.fn,'Unreviewed evolution engine behavior.');
  const species=new Set([...text(files,SPECIES).matchAll(/^#define (SPECIES_[A-Z0-9_]+) (\d+)$/gm)].filter(m=>+m[2]>=1&&+m[2]<=411&&!m[1].startsWith('SPECIES_OLD_UNOWN_')).map(m=>m[1]));
  need(species.size===386,'Unexpected stock species catalogue.');
  const raw=sourceText(files.get(TABLE)),parsed=parseTable(raw,species);
  return {...parsed,raw,species};
 }catch{return null;}
}
export function validateSourceEvolutionEdits(s){
 if(s.evolutionEdits===undefined)return;
 const edits=s.evolutionEdits;need(Array.isArray(edits)&&edits.length<=386,'Invalid source evolution edits.');
 const seen=new Set();for(const e of edits){
  need(e&&Object.keys(e).length===3&&typeof e.species==='string'&&e.species.length<=64&&key.test(e.species)&&!seen.has(e.species),'Invalid evolution species edit.');seen.add(e.species);
  for(const rows of [e.before,e.rules]){
   need(Array.isArray(rows)&&rows.length<=5,'A stock species can have at most five evolution rules.');
   for(const r of rows)need(r&&Object.keys(r).length===3&&typeof r.method==='string'&&evoNames.includes(r.method)&&method.test(r.method)&&typeof r.param==='string'&&r.param.length<=64&&param.test(r.param)&&typeof r.target==='string'&&r.target.length<=64&&key.test(r.target),'Invalid evolution rule.');
  }
 }
}
export function editableEvolutionSpecies(engine,rows){
 // Complex native personality/stat/beauty and Nincada mechanics, plus
 // disabled stock FireRed time-of-day branches, stay untouched as a row.
 return rows.every(r=>evolutionMethodChoices(engine).includes(r.method));
}
export function checkEvolutionRows(profile,engine,species,rows,before){
 need(profile.species.has(species)&&editableEvolutionSpecies(engine,before),'This species has a special native evolution; leave its row unchanged.');
 need(Array.isArray(rows)&&rows.length<=5,'Up to five evolution rules are supported.');
 const seen=new Set();
 for(const r of rows){
  need(evolutionMethodChoices(engine).includes(r.method)&&profile.species.has(r.target)&&species!==r.target,'Choose a supported method and a different Pokémon.');
  const m=evolutionParamMode(r.method);
  need(m==='level'?/^[1-9]\d{0,2}$/.test(r.param)&&+r.param<=100:m==='none'?r.param==='0':evolutionItemChoices(r.method).includes(r.param),'Choose a valid level or evolution item.');
  const k=r.method+':'+r.param;need(!seen.has(k),'Duplicate evolution conditions would be ambiguous.');seen.add(k);
 }
}
function noCycles(rows){
 const done=new Set(),active=new Set();
 const visit=s=>{if(done.has(s))return;need(!active.has(s),'Evolution rules would create a cycle.');active.add(s);for(const r of rows.get(s)||[])visit(r.target);active.delete(s);done.add(s);};
 for(const s of rows.keys())visit(s);
}
export function applySourceEvolutionEdits(original,files,s){
 if(!s.evolutionEdits?.length)return files;validateSourceEvolutionEdits(s);
 const p=inspectSourceEvolutions(original,s.engine);need(p,'Source evolution profile has changed.');
 // Other features must not silently replace the same native table or engine.
 const live=inspectSourceEvolutions(files,s.engine);need(live,'Evolution engine or constants were changed by another feature. Export that feature separately.');
 const rows=new Map(live.rows),changes=[];
 for(const e of s.evolutionEdits){
  const old=p.rows.get(e.species)||[];
  need(eq(old,e.before)&&eq(live.rows.get(e.species)||[],old),'Evolution rule changed since import.');
  checkEvolutionRows(p,s.engine,e.species,e.rules,old);rows.set(e.species,e.rules);changes.push(e);
 }
 noCycles(rows);
 const fmt=e=>e.rules.length?'['+e.species+'] = {'+e.rules.map(r=>'{'+r.method+', '+r.param+', '+r.target+'}').join(',\n        ')+'},':'';
 let out=live.s;const add=[];
 for(const e of changes.filter(e=>live.positions.has(e.species)).sort((a,b)=>live.positions.get(b.species)[0]-live.positions.get(a.species)[0])){
  const [a,z]=live.positions.get(e.species);out=out.slice(0,a)+fmt(e)+out.slice(z);
 }
 for(const e of changes.filter(e=>!live.positions.has(e.species)&&e.rules.length))add.push('    '+fmt(e)+'\n');
 if(add.length)out=out.slice(0,out.lastIndexOf(END))+add.join('')+out.slice(out.lastIndexOf(END));
 const verified=parseTable(out,p.species);for(const e of changes)need(eq(verified.rows.get(e.species)||[],e.rules),'Evolution export verification failed.');
 const result=new Map(files);result.set(TABLE,sourceBytes(live.raw.includes('\r\n')?out.replaceAll('\n','\r\n'):out));return result;
}
