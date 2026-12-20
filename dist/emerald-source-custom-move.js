import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';

export const CUSTOM_SOURCE_MOVE='MOVE_PB_STONE_TAP';
export const CUSTOM_MOVE_ANIMATIONS=Object.freeze({Pound:'gBattleAnimMove_Pound', Scratch:'gBattleAnimMove_Scratch', Tackle:'gBattleAnimMove_Tackle'});
export const CUSTOM_MOVE_TYPES=Object.freeze(['NORMAL','FIGHTING','FLYING','POISON','GROUND','ROCK','BUG','GHOST','STEEL','FIRE','WATER','GRASS','ELECTRIC','PSYCHIC','ICE','DRAGON','DARK','FAIRY']);
export const CUSTOM_MOVE_TEMPLATE=Object.freeze({name:'Stone Tap',type:'ROCK',power:40,pp:20,animation:'Pound'});
export const CUSTOM_MOVE_CATEGORIES=Object.freeze(['PHYSICAL','SPECIAL']);
export const CUSTOM_MOVE_DEFAULTS=Object.freeze({accuracy:100,category:'PHYSICAL',contact:true});
const baseFields=Object.keys(CUSTOM_MOVE_TEMPLATE);
const allFields=[...baseFields,...Object.keys(CUSTOM_MOVE_DEFAULTS)];
export const customMoveProfile=move=>({...CUSTOM_MOVE_DEFAULTS,...move});
export function compactCustomMoveProfile(move){
 return Object.fromEntries(Object.entries(move).filter(([key,value])=>!Object.hasOwn(CUSTOM_MOVE_DEFAULTS,key)||CUSTOM_MOVE_DEFAULTS[key]!==value));
}
export const CUSTOM_MOVE_GUARDS=Object.freeze([
 ['include/constants/moves.h',27904,0xc75816bf],
 ['src/battle_message.c',217635,0x3ca292a0],
 ['src/data/moves_info.h',824362,0xf63f99ec],
 ['src/data/pokemon/level_up_learnsets/gen_9.h',767502,0xabae177],
 ['include/move.h',27450,0x4a778e46],
 ['include/config/pokemon.h',10537,0x36667b15],
 ['src/pokemon.c',238033,0xad8cb619],
 ['src/move.c',106,0xb5772f71],
 ['include/battle_anim_scripts.h',46998,0xccdcb3e7],
 ['data/battle_anim_scripts.s',1481544,0x153fcfc5],
 ['src/data/pokemon/species_info/gen_1_families.h',785373,0xa264e586],
 ['include/config/general.h',3518,0x944fab86],
 ['include/config/species_enabled.h',34092,0x6ad2a0e6],
]);

const allowed=(b,n,c)=>b?.length===n&&crc32(b)===c;
export const supportsCustomSourceMove=(files,engine)=>engine==='pokeemerald'&&CUSTOM_MOVE_GUARDS.every(([p,n,c])=>allowed(files?.get(p),n,c));
export function validateCustomSourceMove(s){
 const b=s.customSourceMove;
 if(b===undefined)return;
 if(s.engine!=='pokeemerald'||!b||typeof b!=='object'||Array.isArray(b)
   ||baseFields.some(k=>!Object.hasOwn(b,k))||Object.keys(b).some(k=>!allFields.includes(k))
   ||typeof b.name!=='string'||!/^[A-Za-z][A-Za-z0-9 ]{0,14}[A-Za-z0-9]$/.test(b.name)||/ {2}/.test(b.name)
   ||!CUSTOM_MOVE_TYPES.includes(b.type)||!Object.hasOwn(CUSTOM_MOVE_ANIMATIONS,b.animation)
   ||!Number.isInteger(b.power)||b.power<1||b.power>250
   ||!Number.isInteger(b.pp)||b.pp<1||b.pp>40)throw Error('Use a 2–16 character move name, a supported type and animation, 1–250 power and 1–40 PP.');
 const {accuracy,category,contact}=customMoveProfile(b);
 if(!Number.isInteger(accuracy)||accuracy<1||accuracy>100)throw Error('Accuracy must be a whole number from 1 to 100.');
 if(!CUSTOM_MOVE_CATEGORIES.includes(category)||typeof contact!=='boolean')throw Error('Select Physical or Special and set whether the move makes contact.');
}

function once(s,a,b){
 if(s.indexOf(a)<0||s.indexOf(a)!==s.lastIndexOf(a))throw Error('Custom move source anchor changed.');
 return s.replace(a,b);
}

export function applyCustomSourceMove(original,files,s){
 validateCustomSourceMove(s);
 const b=s.customSourceMove;
 if(b===undefined)return files;
 if(!supportsCustomSourceMove(original,s.engine)||CUSTOM_MOVE_GUARDS.some(([p,n,c])=>
  !['src/data/moves_info.h','src/data/pokemon/species_info/gen_1_families.h'].includes(p)&&!allowed(files.get(p),n,c)))
  throw Error('New moves require the pinned Emerald Expansion source and its default Bulbasaur learnset settings.');
 const read=p=>sourceText(files.get(p));
 const out=new Map(files);
 const change=(p,fn)=>out.set(p,sourceBytes(fn(read(p))));
 const species=read('src/data/pokemon/species_info/gen_1_families.h');
 if(!/^        \.levelUpLearnset = sBulbasaurLevelUpLearnset,$/m.test(species))
  throw Error('Bulbasaur no longer uses the reviewed native learnset.');
 const id=CUSTOM_SOURCE_MOVE;
 const {accuracy,category,contact}=customMoveProfile(b);
 const description=b.name==='Stone Tap'&&b.type==='ROCK'?'Taps the foe with a stone.':'Strikes the foe.';
 change('include/constants/moves.h',t=>once(t,'    MOVES_COUNT_ALL = MOVES_COUNT_DYNAMAX,','    '+id+' = MOVES_COUNT_DYNAMAX,\n    MOVES_COUNT_ALL,'));
 change('src/battle_message.c',t=>{
  let matched=0;
  const text=t.replace(/^( +)if \(gBattleMsgDataPtr->(currentMove|originallyUsedMove) >= MOVES_COUNT$/gm,(line,space,field)=>{
   matched++;return line+'\n                 && gBattleMsgDataPtr->'+field+' != '+id;
  });
  if(matched!==3)throw Error('Custom move name sites changed.');
  return text;
 });
 change('src/data/pokemon/level_up_learnsets/gen_9.h',t=>once(t,
  'static const struct LevelUpMove sBulbasaurLevelUpLearnset[] = {\n    LEVEL_UP_MOVE( 1, MOVE_TACKLE),\n    LEVEL_UP_MOVE( 1, MOVE_GROWL),',
  'static const struct LevelUpMove sBulbasaurLevelUpLearnset[] = {\n    LEVEL_UP_MOVE( 1, MOVE_TACKLE),\n    LEVEL_UP_MOVE( 1, MOVE_GROWL),\n    LEVEL_UP_MOVE( 2, '+id+'),'));
 change('src/data/moves_info.h',t=>{
  if(!t.endsWith('\n};\n')||t.includes(id))throw Error('Custom move table boundary changed.');
  const row=`
    [${id}] =
    {
        .name = COMPOUND_STRING("${b.name}"),
        .description = COMPOUND_STRING("${description}"),
        .effect = EFFECT_HIT,
        .type = TYPE_${b.type},
        .power = ${b.power},
        .accuracy = ${accuracy},
        .pp = ${b.pp},
        .category = DAMAGE_CATEGORY_${category},
        .target = TARGET_SELECTED,
        .makesContact = ${contact?'TRUE':'FALSE'},
        .metronomeBanned = TRUE,
        .mirrorMoveBanned = TRUE,
        .sketchBanned = TRUE,
        .assistBanned = TRUE,
        .battleAnimScript = ${CUSTOM_MOVE_ANIMATIONS[b.animation]},
    },
`;
  return t.slice(0,-4)+row+'\n};\n';
 });
 return out;
}
