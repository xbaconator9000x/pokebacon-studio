import {crc32} from './zip.js';

// Reviewed exact opening implementations. Compare the source after replacing
// just its literal species selection with the stock species. Any other change
// to these callbacks is a different profile and needs review.
const OAK='src/oak_speech.c',SPECIES='include/constants/species.h',CONFIG='include/config/species_enabled.h',GEN1='src/data/pokemon/species_info/gen_1_families.h';
const pins=[{size:70606,crc:0xfc178744,profile:'heart-soul-2.0.6-firered-intro'},{size:71441,crc:0xeefe10a0,profile:'pikayellow-r7'}];
const decoder=new TextDecoder(),encoder=new TextEncoder();
const text=(files,path)=>files.has(path)?decoder.decode(files.get(path)):'';
const TOKEN=/^#define[ \t]+INTRO_SPECIES[ \t]+(SPECIES_[A-Z0-9_]+)[ \t]*$/gm;
const speciesToken=value=>typeof value==='string'&&/^SPECIES_[A-Z0-9_]+$/.test(value);
export function checkedIntroSpecies(constants,config,gen1){
 // Only canonical Gen 1 entries from the supplied source are currently reviewed.
 // Families must be explicitly enabled; no form, placeholder or arbitrary enum.
 if(!/^#define[ \t]+P_GEN_1_POKEMON[ \t]+TRUE\b/m.test(config))return [];
 const defs=[...constants.matchAll(/^#define[ \t]+(SPECIES_[A-Z0-9_]+)[ \t]+(\d+)[ \t]*$/gm)];
 const choices=[],seen=new Set();
 for(const [,key,idText]of defs){
  const id=Number(idText);if(id<1||id>151||seen.has(id))continue;seen.add(id);
  const pattern=new RegExp('^\\s*\\['+key+'\\]\\s*=\\s*\\{','m'),entry=pattern.exec(gen1);if(!entry)continue;
  const family=[...gen1.slice(0,entry.index).matchAll(/^#if[ \t]+(P_FAMILY_[A-Z0-9_]+)\b/gm)].at(-1)?.[1];
  if(!family)continue;
  const defsForFamily=[...config.matchAll(new RegExp('^#define[ \\t]+'+family+'[ \\t]+(P_GEN_1_POKEMON|TRUE|FALSE)\\b','gm'))];
  if(defsForFamily.length!==1||defsForFamily[0][1]==='FALSE')continue;
  const after=gen1.slice(entry.index+entry[0].length),next=after.search(/^\s*\[SPECIES_[A-Z0-9_]+\]\s*=/m);
  const body=next<0?after:after.slice(0,next);
  if(!/\.frontPic\s*=/.test(body)||!/\.cryId\s*=\s*CRY_/.test(body))continue;
  const label=key==='SPECIES_NIDORAN_F'?'Nidoran♀':key==='SPECIES_NIDORAN_M'?'Nidoran♂':key.slice(8).split('_').map(w=>w[0]+w.slice(1).toLowerCase()).join(' ');
  choices.push({key,id,label});
 }
 return choices.sort((a,b)=>a.id-b.id);
}
export function inspectIntroPokemon(files,engine){
 if(engine!=='pokeemerald'||!files.has(OAK))return null;
 const oak=text(files,OAK),matches=[...oak.matchAll(TOKEN)];if(matches.length!==1)return null;
 const normalized=encoder.encode(oak.replace(TOKEN,(all,key)=>all.replace(key,'SPECIES_NIDORAN_F')));
 const pin=pins.find(p=>p.size===normalized.length&&p.crc===crc32(normalized));if(!pin)return null;
 // In stock H&S this is the optional FireRed opening, not the native Johto
 // starter introduction. For R7 the source itself explicitly opts into it.
 const choices=checkedIntroSpecies(text(files,SPECIES),text(files,CONFIG),text(files,GEN1));
 const current=matches[0][1];if(!choices.some(x=>x.key===current)||!choices.some(x=>x.key==='SPECIES_PIKACHU'))return null;
 return{profile:pin.profile,current,choices};
}
export function validateIntroPokemon(settings){
 if(settings.introPokemon!==undefined&&!speciesToken(settings.introPokemon))throw Error('Invalid opening Pokémon selection.');
}
export function applyIntroPokemon(original,files,engine,settings){
 const choice=settings.introPokemon;if(choice===undefined)return files;
 validateIntroPokemon(settings);
 const profile=inspectIntroPokemon(original,engine),current=inspectIntroPokemon(files,engine);
 if(!profile||!current||current.profile!==profile.profile||current.current!==profile.current||!current.choices.some(x=>x.key===choice))throw Error('Opening Pokémon selection is not supported by this exact source/configuration.');
 const oak=text(files,OAK);if(choice===current.current)return files;
 const out=new Map(files);out.set(OAK,encoder.encode(oak.replace(TOKEN,(all,key)=>all.replace(key,choice))));
 return out;
}
export function customCampaignBuildProblem(files){
 const mk=text(files,'Makefile');
 const marker=files.has('include/constants/pikayellow_campaign.h')||/^\s*BUILD_NAME\s*:=\s*pikayellow\s*$/m.test(mk);
 return marker?'This combined campaign needs the PikaYellow build target (BUILD=pikayellow, CURATED_DEX=1). The current Studio compiler does not yet support its custom map and generator tools. Export the editable source; a normal Emerald or Heart & Soul build would produce the wrong game.':null;
}
