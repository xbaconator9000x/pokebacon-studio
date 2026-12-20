import{ABILITY_TRIGGERS,ABILITY_CONDITIONS,ABILITY_EFFECTS}from'./creature-model.js';
import{validateNativeAbility}from'./ability-native.js';
export function validateAbilityStudio(project){const s=project.abilityStudio;if(s===undefined)return;if(!s||s.version!==1||!Array.isArray(s.abilities)||s.abilities.length>128)throw Error('Invalid ability library.');const ids=new Set();for(const a of s.abilities){if(!a||typeof a.id!=='string'||ids.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>40||typeof(a.description??'')!=='string'||(a.description||'').length>1024||!Array.isArray(a.rules)||a.rules.length>32)throw Error('Invalid ability definition.');ids.add(a.id);for(const r of a.rules)if(!r||!ABILITY_TRIGGERS.includes(r.when)||!ABILITY_CONDITIONS.includes(r.condition)||!ABILITY_EFFECTS.includes(r.effect)||!['self','ally','enemy','field'].includes(r.target||'self')||!Number.isFinite(r.value)||Math.abs(r.value)>10000||typeof(r.parameter??'')!=='string'||(r.parameter||'').length>80)throw Error('Invalid ability rule.');validateNativeAbility(a);}if(s.nativeIds!==undefined){if(!s.nativeIds||Array.isArray(s.nativeIds)||JSON.stringify(s.nativeIds).length>1000000)throw Error('Invalid ability ID registry.');for(const [hash,rows]of Object.entries(s.nativeIds)){if(!/^[a-f0-9]{64}$/.test(hash)||!rows||Array.isArray(rows))throw Error('Invalid ability source registry.');const used=new Set();for(const[id,value]of Object.entries(rows)){if(!/^[A-Za-z0-9:_-]{1,100}$/.test(id)||!Number.isInteger(value)||value<390||value>1023||used.has(value))throw Error('Invalid or duplicate ability ID reservation.');used.add(value);}}}return s;}

const RECIPE_PACK_KIND='pokebacon-ability-recipes';
export const MAX_ABILITY_RECIPE_BYTES=2*1024*1024;

function portableRecipe(a){
 if(!a||typeof a!=='object'||Array.isArray(a)||!Array.isArray(a.rules))throw Error('Invalid ability recipe.');
 return {name:a.name,description:a.description??'',rules:a.rules.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid ability rule.');
  const {when,condition,effect,value,target='self',parameter=''}=row;
  return {when,condition,effect,value,target,parameter};
 })};
}
function checkedPortableRecipes(abilities){
 if(!Array.isArray(abilities)||!abilities.length||abilities.length>128)throw Error('A recipe pack must contain 1–128 ability recipes.');
 const recipes=abilities.map(portableRecipe);
 validateAbilityStudio({abilityStudio:{version:1,abilities:recipes.map((r,i)=>({...r,id:'recipe-'+i}))}});
 return recipes;
}
export function encodeAbilityRecipePack(abilities){
 return JSON.stringify({kind:RECIPE_PACK_KIND,version:1,abilities:checkedPortableRecipes(abilities)},null,2);
}
export function decodeAbilityRecipePack(text){
 if(typeof text!=='string'||text.length>MAX_ABILITY_RECIPE_BYTES||new TextEncoder().encode(text).length>MAX_ABILITY_RECIPE_BYTES)throw Error('Ability recipe files must be 2 MiB or smaller.');
 let pack;
 try{pack=JSON.parse(text);}catch{throw Error('This is not a valid ability recipe JSON file.');}
 if(pack?.kind!==RECIPE_PACK_KIND||pack.version!==1)throw Error('This file is not a supported PokéBacon ability recipe pack.');
 return checkedPortableRecipes(pack.abilities);
}
export function assertAbilityBindingSource(binding,profile,sourceHash){
 if(!binding?.enabled)return;
 if(!profile)throw Error('Open the matching verified ROM to update this native binding, or turn off native compilation to save it as a design.');
 if(binding.sourceHash&&binding.sourceHash!==sourceHash)throw Error('This ability belongs to another source ROM. Reopen that ROM or duplicate it as a design.');
}
