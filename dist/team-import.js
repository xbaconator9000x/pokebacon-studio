// Strict subset of Showdown text; unsupported mechanics are reported, never discarded.
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
export function parseTrainerTeam(text,data){
 const entries=String(text).trim().split(/\n\s*\n/).filter(Boolean);if(!entries.length||entries.length>6)throw Error('Import one to six Pokémon, separated by blank lines.');
 const find=(key,name)=>{const row=data[key].find(r=>norm(r.name)===norm(name));if(!row||!row.id)throw Error('Unknown '+key+': '+name);return row.id;};
 const team=entries.map((block,i)=>{
  const lines=block.split('\n').map(s=>s.trim()).filter(Boolean),header=lines.shift().replace(/\s*\([MF]\)$/,'');const [mon,held]=header.split(/\s+@\s+/),species=mon.match(/\(([^)]+)\)$/)?.[1]||mon;
  let automatic=false;const row={species:find('species',species),level:5,ivQuality:0,heldItem:held?find('items',held):0,moves:[]};
  for(const line of lines){if(/^Moves:\s*Automatic$/i.test(line)){automatic=true;continue;}if(line.startsWith('- ')){if(row.moves.length===4)throw Error('Pokémon '+(i+1)+' has more than four moves.');row.moves.push(find('moves',line.slice(2)));}else if(/^Level:\s*\d+$/i.test(line)){row.level=+line.split(':')[1];if(row.level<1||row.level>100)throw Error('Levels must be 1–100.');}else if(/^IV Quality:\s*\d+$/i.test(line)){row.ivQuality=+line.split(':')[1];if(row.ivQuality>255)throw Error('IV quality must be 0–255.');}else throw Error('Unsupported trainer field: '+line+'. Native trainer data cannot preserve this field.');}
  if(automatic&&row.moves.length)throw Error('Choose automatic moves or explicit moves, not both.');if(!row.moves.length&&!automatic)throw Error('List at least one move for each Pokémon.');while(row.moves.length<4)row.moves.push(0);return row;
 });if(team.some(m=>m.moves.some(Boolean))&&team.some(m=>!m.moves.some(Boolean)))throw Error('This native trainer format needs either explicit moves for the whole party or automatic moves for the whole party.');return team;
}
export function exportTrainerTeam(party,data){const name=(k,id)=>data[k].find(r=>r.id===id)?.name||String(id);return party.map(m=>name('species',m.species)+(m.heldItem?' @ '+name('items',m.heldItem):'')+'\nLevel: '+m.level+'\nIV Quality: '+m.ivQuality+'\n'+((m.moves||[]).some(Boolean)?m.moves.filter(Boolean).map(id=>'- '+name('moves',id)).join('\n'):'Moves: Automatic')).join('\n\n');}
export function parseEncounterTable(text,kind,data){
 const lines=String(text).trim().split('\n').map(s=>s.trim()).filter(Boolean);if(lines.length!==kind.count+1||!/^Rate:\s*\d+$/i.test(lines[0]))throw Error('Use Rate: N followed by '+kind.count+' rows: Species | minimum | maximum.');const rate=+lines.shift().split(':')[1];if(rate<0||rate>100)throw Error('Rate must be 0–100.');
 const slots=lines.map(line=>{const parts=line.split('|').map(s=>s.trim());if(parts.length!==3)throw Error('Use Species | minimum | maximum.');const species=data.species.find(r=>norm(r.name)===norm(parts[0]));const minLevel=Number(parts[1]),maxLevel=Number(parts[2]);if(!species?.id||!Number.isInteger(minLevel)||!Number.isInteger(maxLevel)||minLevel<1||maxLevel>100||minLevel>maxLevel)throw Error('Invalid species or level range: '+line);return{species:species.id,minLevel,maxLevel};});return{rate,slots};
}
export function exportEncounterTable(group,data){return 'Rate: '+group.rate+'\n'+group.slots.map(s=>(data.species.find(r=>r.id===s.species)?.name||s.species)+' | '+s.minLevel+' | '+s.maxLevel).join('\n');}

// Versioned weighted table package. Exact source identity and native species
// IDs are kept separate from display names; importing never changes the
// destination map or time variant. Legacy text remains unchanged above.
import {NATIVE_WEIGHT_DEFAULTS,validateNativeWeights} from './native-encounter-weights.js';
export const ENCOUNTER_PACKAGE_FORMAT='pokebacon-encounter-table-v1';
const pkgCheck=(ok,msg)=>{if(!ok)throw Error('Encounter package: '+msg);};
const pkgKeys=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const pkgInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const pkgStr=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/[\x00-\x1f]/.test(s);
const pkgBinding=b=>pkgKeys(b,['kind','id'])&&typeof b.id==='string'&&(b.kind==='rom'?/^[a-f0-9]{64}$/.test(b.id):b.kind==='source'&&/^[a-f0-9]{40}$/.test(b.id));
function pkgValidate(p,{binding,method,species,weightSupport,includeWeights=false}){
 pkgCheck(pkgKeys(p,['format','binding','origin','method','rate','slots','weights'])&&p.format===ENCOUNTER_PACKAGE_FORMAT,'Unsupported JSON format.');
 pkgCheck(pkgBinding(p.binding)&&pkgBinding(binding)&&p.binding.kind===binding.kind&&p.binding.id===binding.id,'Species identities belong to a different ROM or reviewed source profile.');
 pkgCheck(pkgKeys(p.origin,['map','variant'])&&pkgStr(p.origin.map,160)&&pkgStr(p.origin.variant,160),'Invalid source map/variant label.');
 pkgCheck(Object.hasOwn(NATIVE_WEIGHT_DEFAULTS,method)&&p.method===method,'Choose a matching encounter method, including fishing rod groups.');
 const maxRate=binding.kind==='rom'?100:255;
 pkgCheck(pkgInt(p.rate,0,maxRate)&&Array.isArray(p.slots)&&p.slots.length===NATIVE_WEIGHT_DEFAULTS[method].length,'Wrong encounter rate or native slot count.');
 validateNativeWeights(method,p.weights);
 pkgCheck(!includeWeights||weightSupport,'This destination does not support importing custom percentages. Uncheck the percentage option to import species and levels only.');
 const slots=p.slots.map(s=>{pkgCheck(pkgKeys(s,['id','name','minLevel','maxLevel'])&&pkgStr(s.name,120)&&pkgInt(s.minLevel,1,100)&&pkgInt(s.maxLevel,s.minLevel,100),'Invalid species identity or level range.');
  const matches=species.filter(x=>x.id===s.id);
  pkgCheck(matches.length===1&&matches[0].name===s.name&&((binding.kind==='rom'&&pkgInt(s.id,1,65535))||(binding.kind==='source'&&/^SPECIES_[A-Z0-9_]{1,100}$/.test(s.id)&&s.id!=='SPECIES_NONE')),'Species ID/name is missing or incompatible: '+s.name);
  return{species:s.id,minLevel:s.minLevel,maxLevel:s.maxLevel};
 });
 return{rate:p.rate,slots,...(includeWeights?{weights:[...p.weights]}:{}),origin:{...p.origin}};
}
export function exportWeightedEncounterPackage({binding,origin,method,rate,slots,weights},species){
 const p={format:ENCOUNTER_PACKAGE_FORMAT,binding,origin,method,rate,slots:slots.map(s=>({id:s.species,name:species.find(x=>x.id===s.species)?.name,minLevel:s.minLevel,maxLevel:s.maxLevel})),weights:[...weights]};
 pkgValidate(p,{binding,method,species,weightSupport:true,includeWeights:true});
 return JSON.stringify(p,null,2);
}
export function parseWeightedEncounterPackage(text,context){
 pkgCheck(typeof text==='string'&&text.length<=65536,'Use a JSON package under 64 KB.');
 let p;try{p=JSON.parse(text);}catch{throw Error('Encounter package: invalid JSON.');}
 return pkgValidate(p,context);
}

export function weightedEncounterPackageMarkup(weightSupport){
 return '<details class="encounter-advanced"><summary>Weighted encounter package (JSON)</summary><p>Share the current method, species, levels and base percentages with another map on the same verified ROM or source profile. The destination map and variant stay unchanged.</p><label>Package JSON<textarea id="encPackageText" rows="5" placeholder="Paste an exported encounter package"></textarea></label><div class="smart-actions"><button id="encPackageCopy" type="button">Copy table to JSON</button><button id="encPackageDownload" type="button">Download JSON</button></div><label>Open package file<input id="encPackageFile" type="file" accept=".json,application/json"></label><label class="check"><input id="encPackageWeights" type="checkbox" '+(weightSupport?'':'disabled')+'> Also replace destination percentages</label><p class="hint-line">'+(weightSupport?'Off by default. Review imported fields before saving.':'Custom percentages are unavailable on this destination. Only rate, species and levels can be imported.')+'</p><button id="encPackageApply" type="button">Apply package to local fields</button><p id="encPackageStatus" role="status"></p></details>';
}
export function bindWeightedEncounterPackage(api,{root=document,binding,origin,method,species,weightSupport,read,apply}){
 const $=id=>root.querySelector('#'+id),text=$('encPackageText'),status=$('encPackageStatus'),file=$('encPackageFile');
 const make=()=>exportWeightedEncounterPackage({binding,origin,method,...read()},species);
 const feedback=message=>{status.className='error-text';status.textContent=message;};const handle=fn=>()=>{status.className='';try{fn();}catch(e){feedback(e?.message||String(e));}};
 $('encPackageCopy').onclick=handle(()=>{text.value=make();status.textContent='Package copied to the JSON field.';});
 $('encPackageDownload').onclick=handle(()=>{const body=make();text.value=body;(api.save||api.saveBlob)(new Blob([body],{type:'application/json'}),'encounter-'+method+'.json').catch(api.error);status.textContent='Ready to save a JSON package.';});
 file.onchange=async()=>{status.className='';try{const f=file.files?.[0];if(!f)return;if(f.size>65536)throw Error('Encounter package: choose a JSON file under 64 KB.');const body=await f.text();if(!text.isConnected)return;text.value=body;$('encPackageWeights').checked=false;status.textContent='File opened. Choose whether to include percentages, then apply.';}catch(e){feedback(e?.message||String(e));}finally{file.value='';}};
 $('encPackageApply').onclick=handle(()=>{const includeWeights=$('encPackageWeights').checked,parsed=parseWeightedEncounterPackage(text.value,{binding,method,species,weightSupport,includeWeights});apply(parsed);status.textContent='Copied from '+parsed.origin.map+' · '+parsed.origin.variant+'. '+(includeWeights?'Percentages included.':'Destination percentages kept.')+' Review and save the local fields.';});
}
