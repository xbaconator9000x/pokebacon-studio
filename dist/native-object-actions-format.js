// Native NPC interaction blocks generated from a finite, reviewed action list.
// Original bounded block can be restored for existing dialogue profile checks.
const labelOK=s=>typeof s==='string'&&/^[A-Za-z_]\w{0,127}$/.test(s);
const speciesOK=s=>typeof s==='string'&&/^SPECIES_[A-Z0-9_]{1,100}$/.test(s);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validText=s=>typeof s==='string'&&s.length>0&&s.length<=1024&&!/[\r\n\0"$]/.test(s)&&!s.includes('@ PB_NATIVE_ACTIONS');
const fail=s=>{throw Error('Native interaction: '+s);};
export function validateNativeObjectActions(actions){
 if(!Array.isArray(actions)||actions.length>16)fail('Use up to 16 interaction actions.');
 for(const a of actions){
  if(!a||typeof a!=='object')fail('Invalid interaction action.');
  const keys=Object.keys(a);
  if(a.type==='facePlayer'&&keys.length===1)continue;
  if(['cry','seen'].includes(a.type)&&keys.length===2&&speciesOK(a.species))continue;
  if(a.type==='say'&&keys.length===2&&validText(a.text))continue;
  if(a.type==='wait'&&keys.length===2&&Number.isInteger(a.frames)&&a.frames>=1&&a.frames<=300)continue;
  fail('Invalid or unsupported interaction action.');
 }
}
function validateMeta(m){
 if(!m||Object.keys(m).length!==4||m.version!==1||!labelOK(m.label)||!m.original||!['crySeen','message'].includes(m.original.kind))fail('Invalid owned script marker.');
 const o=m.original;if(o.kind==='crySeen'&&(Object.keys(o).length!==2||!speciesOK(o.species))||o.kind==='message'&&(Object.keys(o).length!==2||!labelOK(o.message)))fail('Invalid original interaction identity.');
 validateNativeObjectActions(m.actions);
}
export function nativeOriginalActionBlock(label,original){
 if(original.kind==='crySeen')return label+'::\n\tlock\n\tfaceplayer\n\tplaymoncry '+original.species+', CRY_MODE_NORMAL\n\tgoto_if_unset FLAG_SYS_POKEDEX_GET, '+label+'_Done\n\tsetvar VAR_0x8004, '+original.species+'\n\tspecial SetSeenMon\n'+label+'_Done::\n\twaitmoncry\n\trelease\n\tend\n\n';
 return label+'::\n\tmsgbox '+original.message+', MSGBOX_NPC\n\tend\n\n';
}
export function nativeOriginalActions(original,literal=''){
 return original.kind==='crySeen'?[{type:'facePlayer'},{type:'cry',species:original.species},{type:'seen',species:original.species}]:[{type:'facePlayer'},{type:'say',text:literal}];
}
export function nativeActionLabel(label,i,suffix){return label+'_PBAct'+String(i+1).padStart(2,'0')+'_'+suffix;}
export function nativeGeneratedActionBlock(meta){
 validateMeta(meta);
 let body=meta.label+'::\n\tlock\n',messages='';
 for(const [i,a] of meta.actions.entries()){
  if(a.type==='facePlayer')body+='\tfaceplayer\n';
  if(a.type==='cry')body+='\tplaymoncry '+a.species+', CRY_MODE_NORMAL\n\twaitmoncry\n';
  if(a.type==='seen'){const done=nativeActionLabel(meta.label,i,'Done');body+='\tgoto_if_unset FLAG_SYS_POKEDEX_GET, '+done+'\n\tsetvar VAR_0x8004, '+a.species+'\n\tspecial SetSeenMon\n'+done+'::\n';}
  if(a.type==='wait')body+='\tdelay '+a.frames+'\n';
  if(a.type==='say'){const l=nativeActionLabel(meta.label,i,'Text');body+='\tmsgbox '+l+', MSGBOX_DEFAULT\n';messages+=l+'::\n\t.string "'+a.text+'$"\n\n';}
 }
 return '@ PB_NATIVE_ACTIONS_V1 '+JSON.stringify(meta)+'\n'+body+'\trelease\n\tend\n\n'+messages+'@ PB_NATIVE_ACTIONS_END '+meta.label+'\n\n';
}
export function ownedNativeActionBlocks(raw){
 const out=[];let m;const re=/^@ PB_NATIVE_ACTIONS_V1 ([^\r\n]+)\n([\s\S]*?)^@ PB_NATIVE_ACTIONS_END ([A-Za-z_]\w*)\n\n/gm;
 while((m=re.exec(raw))!==null){
  let meta;try{meta=JSON.parse(m[1]);}catch{fail('Invalid owned interaction metadata.');}
  validateMeta(meta);if(meta.label!==m[3]||nativeGeneratedActionBlock(meta)!==m[0])fail('An owned interaction changed outside this editor.');
  out.push({meta,at:m.index,end:re.lastIndex,raw:m[0]});
 }
 const begins=(raw.match(/^@ PB_NATIVE_ACTIONS_V1 /gm)||[]).length,ends=(raw.match(/^@ PB_NATIVE_ACTIONS_END /gm)||[]).length;
 if(begins!==out.length||ends!==out.length||new Set(out.map(x=>x.meta.label)).size!==out.length)fail('Owned interaction labels are missing or duplicated.');
 return out;
}
export function normalizeNativeObjectActionStructure(raw){
 let text=raw;for(const row of ownedNativeActionBlocks(raw).reverse())text=text.slice(0,row.at)+nativeOriginalActionBlock(row.meta.label,row.meta.original)+text.slice(row.end);return text;
}
export function ownedNativeActionTextLabels(raw){return new Set(ownedNativeActionBlocks(raw).flatMap(row=>row.meta.actions.flatMap((a,i)=>a.type==='say'?[nativeActionLabel(row.meta.label,i,'Text')]:[])));}
export function sameNativeActions(a,b){return same(a,b);}
