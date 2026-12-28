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

export const INTRO_DISPLAY_DEFAULT=Object.freeze({frame:'native',x:96,y:96});
export const INTRO_DISPLAY_SAFE=Object.freeze({x:72,y:80});
const DISPLAY_FRAMES=['native','base','alternate'];
const CREATE_NATIVE='    spriteId = CreateSprite(&gMultiuseSpriteTemplate, 96, 96, 1);';
function displayValid(d){
 return !!d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).length===3&&Object.keys(d).every(k=>['frame','x','y'].includes(k))&&DISPLAY_FRAMES.includes(d.frame)&&Number.isInteger(d.x)&&Number.isInteger(d.y)&&((d.x===96&&d.y===96)||(d.x>=40&&d.x<=88&&d.y>=40&&d.y<=80));
}
const sameDisplay=(a,b)=>a.frame===b.frame&&a.x===b.x&&a.y===b.y;
function displayBlock(d){
 return '\n\n/* PB_INTRO_DISPLAY_BEGIN */\n#define PB_INTRO_DISPLAY_MODE '+DISPLAY_FRAMES.indexOf(d.frame)+'\n#define PB_INTRO_DISPLAY_X '+d.x+'\n#define PB_INTRO_DISPLAY_Y '+d.y+'\n#if PB_INTRO_DISPLAY_MODE != 0\nstatic const union AnimCmd sPBIntroDisplayFrame[] =\n{\n    ANIMCMD_FRAME(PB_INTRO_DISPLAY_MODE - 1, 0),\n    ANIMCMD_END,\n};\n// The generic release may select either animation index; both show the chosen frame.\nstatic const union AnimCmd *const sPBIntroDisplayAnims[] =\n{\n    sPBIntroDisplayFrame,\n    sPBIntroDisplayFrame,\n};\n#endif\n/* PB_INTRO_DISPLAY_END */';
}
const CREATE_CONFIGURED='    spriteId = CreateSprite(&gMultiuseSpriteTemplate, PB_INTRO_DISPLAY_X, PB_INTRO_DISPLAY_Y, 1);\n#if PB_INTRO_DISPLAY_MODE != 0\n    if (PB_INTRO_DISPLAY_MODE != 2 || HasTwoFramesAnimation(INTRO_SPECIES))\n    {\n        gSprites[spriteId].anims = sPBIntroDisplayAnims;\n        StartSpriteAnim(&gSprites[spriteId], 0);\n    }\n#endif';
const count=(s,t)=>s.split(t).length-1;
// Reverse only this exact generated stanza, never normalize an arbitrary edited
// callback. The original full-file review pin still has to match afterwards.
export function decodeIntroDisplay(oak){
 if(!oak.includes('PB_INTRO_DISPLAY'))return{canonical:oak,display:{...INTRO_DISPLAY_DEFAULT}};
 const m=oak.match(/\/\* PB_INTRO_DISPLAY_BEGIN \*\/\n#define PB_INTRO_DISPLAY_MODE ([012])\n#define PB_INTRO_DISPLAY_X (\d+)\n#define PB_INTRO_DISPLAY_Y (\d+)\n/);
 if(!m)return null;
 const display={frame:DISPLAY_FRAMES[+m[1]],x:+m[2],y:+m[3]};if(!displayValid(display))return null;
 const block=displayBlock(display);
 if(count(oak,block)!==1||count(oak,CREATE_CONFIGURED)!==1)return null;
 const canonical=oak.replace(block,'').replace(CREATE_CONFIGURED,CREATE_NATIVE);
 if(canonical.includes('PB_INTRO_DISPLAY')||count(canonical,CREATE_NATIVE)!==1)return null;
 return{canonical,display};
}
export function encodeIntroDisplay(canonical,d){
 if(!displayValid(d))throw Error('Invalid opening display. Use original 96,96 or safe X40–88, Y40–80.');
 if(sameDisplay(d,INTRO_DISPLAY_DEFAULT))return canonical;
 if(canonical.includes('PB_INTRO_DISPLAY')||count(canonical,CREATE_NATIVE)!==1||[...canonical.matchAll(TOKEN)].length!==1)throw Error('Opening sprite creation anchor is not reviewed.');
 return canonical.replace(TOKEN,all=>all+displayBlock(d)).replace(CREATE_NATIVE,CREATE_CONFIGURED);
}
function twoFramePng(b){if(!b||b.length<24||![137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)||String.fromCharCode(...b.subarray(12,16))!=='IHDR')return false;const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return v.getUint32(16)===64&&v.getUint32(20)===128;}
export function reviewedIntroAlternate(files,species){
 // Pikachu's two distinct graphical banks were reviewed. Other forms/species
 // need their own asset/table review before the alternate-frame control opens.
 if(species!=='SPECIES_PIKACHU'||!/^#define[ \t]+P_TWO_FRAME_FRONT_SPRITES[ \t]+TRUE\b/m.test(text(files,'include/config/pokemon.h')))return false;
 const gfx=text(files,'src/data/graphics/pokemon.h');
 for(const path of ['anim_front','anim_front_gba'])if(!gfx.includes('gMonFrontPic_Pikachu[] = INCBIN_U32("graphics/pokemon/pikachu/'+path+'.4bpp.smol");')||!twoFramePng(files.get('graphics/pokemon/pikachu/'+path+'.png')))return false;
 return true;
}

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
 const decoded=decodeIntroDisplay(text(files,OAK));if(!decoded)return null;
 const oak=decoded.canonical,matches=[...oak.matchAll(TOKEN)];if(matches.length!==1)return null;
 const normalized=encoder.encode(oak.replace(TOKEN,(all,key)=>all.replace(key,'SPECIES_NIDORAN_F')));
 const pin=pins.find(p=>p.size===normalized.length&&p.crc===crc32(normalized));if(!pin)return null;
 // In stock H&S this is the optional FireRed opening, not the native Johto
 // starter introduction. For R7 the source itself explicitly opts into it.
 const choices=checkedIntroSpecies(text(files,SPECIES),text(files,CONFIG),text(files,GEN1));
 const current=matches[0][1];if(!choices.some(x=>x.key===current)||!choices.some(x=>x.key==='SPECIES_PIKACHU'))return null;
 return{profile:pin.profile,current,choices,display:decoded.display,alternatePikachu:reviewedIntroAlternate(files,'SPECIES_PIKACHU')};
}
export function validateIntroPokemon(settings){
 if(settings.introPokemon!==undefined&&!speciesToken(settings.introPokemon))throw Error('Invalid opening Pokémon selection.');
 if(settings.introDisplay!==undefined&&!displayValid(settings.introDisplay))throw Error('Invalid opening display. Use original 96,96 or safe X40–88, Y40–80.');
}
export function applyIntroPokemon(original,files,engine,settings){
 if(settings.introPokemon===undefined&&settings.introDisplay===undefined)return files;
 validateIntroPokemon(settings);
 const profile=inspectIntroPokemon(original,engine),current=inspectIntroPokemon(files,engine);
 if(!profile||!current||current.profile!==profile.profile||current.current!==profile.current||!sameDisplay(current.display,profile.display))throw Error('Opening Pokémon selection is not supported by this exact source/configuration.');
 const choice=settings.introPokemon??current.current,display=settings.introDisplay??current.display;
 if(!current.choices.some(x=>x.key===choice))throw Error('Opening Pokémon selection is not supported by this exact source/configuration.');
 if(display.frame==='alternate'&&!reviewedIntroAlternate(files,choice))throw Error('Alternate frame requires the reviewed two-frame Pikachu source artwork and enabled two-frame sprites.');
 const oak=text(files,OAK);if(choice===current.current&&sameDisplay(display,current.display))return files;
 const canonical=decodeIntroDisplay(oak).canonical.replace(TOKEN,(all,key)=>all.replace(key,choice));
 const out=new Map(files);out.set(OAK,encoder.encode(encodeIntroDisplay(canonical,display)));
 return out;
}
export function customCampaignBuildProblem(files){
 const mk=text(files,'Makefile');
 const marker=files.has('include/constants/pikayellow_campaign.h')||/^\s*BUILD_NAME\s*:=\s*pikayellow\s*$/m.test(mk);
 return marker?'This combined campaign needs the PikaYellow build target (BUILD=pikayellow, CURATED_DEX=1). The current Studio compiler does not yet support its custom map and generator tools. Export the editable source; a normal Emerald or Heart & Soul build would produce the wrong game.':null;
}
