import {crc32} from './zip.js';
import {sourceText,sourceBytes} from './source-archive.js';

const path='src/data/pokemon/form_change_tables.h';
const reviewed=[
 [path,85160,0xf21cfd07],
 ['src/data/pokemon/species_info/gen_4_families.h',287478,0x247c7ca8],
 ['src/pokemon.c',238018,0x44dfeca1],
 ['src/party_menu.c',285984,0xee621eaf],
 ['include/constants/items.h',30655,0x1fc9b76f],
 ['src/data/items.h',506153,0xdd613cd2]
];
export const HELD_FORM_PAIRS=Object.freeze([
 Object.freeze({id:'dialga',base:'Dialga',target:'Origin Forme Dialga',species:'SPECIES_DIALGA_ORIGIN',defaultItem:'ITEM_ADAMANT_CRYSTAL',defaultName:'Adamant Crystal'}),
 Object.freeze({id:'palkia',base:'Palkia',target:'Origin Forme Palkia',species:'SPECIES_PALKIA_ORIGIN',defaultItem:'ITEM_LUSTROUS_GLOBE',defaultName:'Lustrous Globe'})
]);
export const HELD_FORM_ITEMS=Object.freeze({ITEM_LEFTOVERS:'Leftovers',ITEM_ORAN_BERRY:'Oran Berry',ITEM_SITRUS_BERRY:'Sitrus Berry'});
export function heldFormSourceSupported(files,engine){
 return engine==='pokeemerald'&&reviewed.every(([file,size,crc])=>{
  const b=files?.get(file);return b?.length===size&&crc32(b)===crc;
 });
}
export function validateHeldForms(settings){
 const list=settings.heldForms;
 if(list===undefined)return;
 if(!Array.isArray(list)||list.length>HELD_FORM_PAIRS.length)throw Error('Invalid held-item form rules.');
 const used=new Set();
 for(const r of list){
  if(!r||Object.keys(r).length!==2||!HELD_FORM_PAIRS.some(p=>p.id===r.pair)||
      !Object.hasOwn(HELD_FORM_ITEMS,r.item)||used.has(r.pair))throw Error('Invalid held-item form rule.');
  used.add(r.pair);
 }
}
export function applyHeldForms(original,files,settings){
 validateHeldForms(settings);
 if(!settings.heldForms?.length)return files;
 if(!heldFormSourceSupported(original,settings.engine))throw Error('Held-item forms require the reviewed Emerald Expansion 1.17.2 source.');
 const input=sourceText(files.get(path));
 if(input!==sourceText(original.get(path)))throw Error('Another edit changed the held-item form table.');
 let output=input;
 for(const rule of settings.heldForms){
  const pair=HELD_FORM_PAIRS.find(p=>p.id===rule.pair);
  const row='{FORM_CHANGE_ITEM_HOLD, '+pair.species+', ';
  const old=row+pair.defaultItem+'}';
  if(input.indexOf(old)<0||input.indexOf(old)!==input.lastIndexOf(old))throw Error('Reviewed held-item form entry not found.');
  output=output.replace(old,row+rule.item+'}');
 }
 const next=new Map(files);next.set(path,sourceBytes(output));return next;
}
