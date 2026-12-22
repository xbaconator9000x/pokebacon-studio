import {sourceBytes,sourceText} from './source-archive.js';
import {renderSourceMoveRules,sourceMoveEffectRuntime,validateSourceMoveRules} from './source-move-effects.js';
import {crc32} from './zip.js';

export const CUSTOM_SOURCE_MOVE='MOVE_PB_STONE_TAP';
export const CUSTOM_MOVE_ANIMATIONS=Object.freeze({Pound:'gBattleAnimMove_Pound', Scratch:'gBattleAnimMove_Scratch', Tackle:'gBattleAnimMove_Tackle'});
export const CUSTOM_MOVE_TYPES=Object.freeze(['NORMAL','FIGHTING','FLYING','POISON','GROUND','ROCK','BUG','GHOST','STEEL','FIRE','WATER','GRASS','ELECTRIC','PSYCHIC','ICE','DRAGON','DARK','FAIRY']);
export const CUSTOM_MOVE_TEMPLATE=Object.freeze({name:'Stone Tap',type:'ROCK',power:40,pp:20,animation:'Pound'});
export const CUSTOM_MOVE_CATEGORIES=Object.freeze(['PHYSICAL','SPECIAL']);
export const CUSTOM_MOVE_LEARNERS=Object.freeze(['Bulbasaur','Charmander','Squirtle']);
export const CUSTOM_MOVE_DEFAULTS=Object.freeze({accuracy:100,category:'PHYSICAL',contact:true,learner:'Bulbasaur',level:2});
const baseFields=Object.keys(CUSTOM_MOVE_TEMPLATE);
const allFields=[...baseFields,...Object.keys(CUSTOM_MOVE_DEFAULTS),'rules'];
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
// Exact 79dd4369 alternate. All other guarded source paths match 4da9230.
const ALT_POKEMON_GUARD=Object.freeze([238018,0x44dfeca1]);
const matchesReviewedInput=(bytes,path,n,c)=>allowed(bytes,n,c)||(path==='src/pokemon.c'&&allowed(bytes,...ALT_POKEMON_GUARD));
export const supportsCustomSourceMove=(files,engine)=>engine==='pokeemerald'&&CUSTOM_MOVE_GUARDS.every(([p,n,c])=>matchesReviewedInput(files?.get(p),p,n,c));
export function validateCustomSourceMove(s){
 const b=s.customSourceMove;
 if(b===undefined)return;
 if(s.engine!=='pokeemerald'||!b||typeof b!=='object'||Array.isArray(b)
   ||baseFields.some(k=>!Object.hasOwn(b,k))||Object.keys(b).some(k=>!allFields.includes(k))
   ||typeof b.name!=='string'||!/^[A-Za-z][A-Za-z0-9 ]{0,14}[A-Za-z0-9]$/.test(b.name)||/ {2}/.test(b.name)
   ||!CUSTOM_MOVE_TYPES.includes(b.type)||!Object.hasOwn(CUSTOM_MOVE_ANIMATIONS,b.animation)
   ||!Number.isInteger(b.power)||b.power<1||b.power>250
   ||!Number.isInteger(b.pp)||b.pp<1||b.pp>40)throw Error('Use a 2–16 character move name, a supported type and animation, 1–250 power and 1–40 PP.');
 if(Object.hasOwn(b,'rules'))validateSourceMoveRules(b.rules);
 const {accuracy,category,contact,learner,level}=customMoveProfile(b);
 if(!CUSTOM_MOVE_LEARNERS.includes(learner)||!Number.isInteger(level)||level<1||level>100)throw Error('Choose a supported starter and a whole level from 1 to 100.');
 if(!Number.isInteger(accuracy)||accuracy<1||accuracy>100)throw Error('Accuracy must be a whole number from 1 to 100.');
 if(!CUSTOM_MOVE_CATEGORIES.includes(category)||typeof contact!=='boolean')throw Error('Select Physical or Special and set whether the move makes contact.');
}

function once(s,a,b){
 if(s.indexOf(a)<0||s.indexOf(a)!==s.lastIndexOf(a))throw Error('Custom move source anchor changed.');
 return s.replace(a,b);
}

function insertLearntMove(text,learner,level,id){
 const start='static const struct LevelUpMove s'+learner+'LevelUpLearnset[] = {\n';
 const at=text.indexOf(start);
 if(at<0||at!==text.lastIndexOf(start))throw Error('Custom move learnset was not found uniquely.');
 const first=at+start.length;
 const last=text.indexOf('    LEVEL_UP_END\n};',first);
 if(last<0)throw Error('Custom move learnset terminator changed.');
 const original=text.slice(first,last);
 const lines=original.split('\n').slice(0,-1);
 let previous=0,insert=lines.length;
 for(let n=0;n<lines.length;n++){
   const match=/^    LEVEL_UP_MOVE\( *(\d{1,3}), MOVE_[A-Z0-9_]+\),$/.exec(lines[n]);
   if(!match||Number(match[1])<1||Number(match[1])<previous||Number(match[1])>100||lines[n].includes(id))throw Error('Custom move learnset must contain only ordered level-up moves from level 1 to 100.');
   previous=Number(match[1]);
   if(previous>level&&insert===lines.length)insert=n;
 }
 if(!lines.length||!original.endsWith('\n'))throw Error('Custom move learnset is empty or malformed.');
 lines.splice(insert,0,'    LEVEL_UP_MOVE('+String(level).padStart(2,' ')+', '+id+'),');
 return text.slice(0,first)+lines.join('\n')+'\n'+text.slice(last);
}

export function applyCustomSourceMove(original,files,s){
 validateCustomSourceMove(s);
 const b=s.customSourceMove;
 if(b===undefined)return files;
 if(!supportsCustomSourceMove(original,s.engine)||CUSTOM_MOVE_GUARDS.some(([p,n,c])=>
  !['src/data/moves_info.h','src/data/pokemon/species_info/gen_1_families.h'].includes(p)
  &&!allowed(files.get(p),...(p==='src/pokemon.c'&&original.get(p).length===ALT_POKEMON_GUARD[0]?ALT_POKEMON_GUARD:[n,c]))))
  throw Error('New moves require the pinned Emerald Expansion source and its reviewed Gen 9 starter learnset settings.');
 if(b.rules){
  const runtime=sourceMoveEffectRuntime(original,s.engine);
  if(!runtime||runtime!==sourceMoveEffectRuntime(files,s.engine))
   throw Error('New move effects require the same reviewed Emerald Expansion battle runtime throughout export.');
 }
 const read=p=>sourceText(files.get(p));
 const out=new Map(files);
 const change=(p,fn)=>out.set(p,sourceBytes(fn(read(p))));
 const species=read('src/data/pokemon/species_info/gen_1_families.h');
 const {accuracy,category,contact,learner,level}=customMoveProfile(b);
 const entry=species.split('    [SPECIES_'+learner.toUpperCase()+'] =\n');
 if(entry.length!==2||!entry[1].split(/^    },$/m)[0].includes('        .levelUpLearnset = s'+learner+'LevelUpLearnset,'))
  throw Error(learner+' no longer uses the reviewed native learnset.');
 const id=CUSTOM_SOURCE_MOVE;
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
 change('src/data/pokemon/level_up_learnsets/gen_9.h',t=>insertLearntMove(t,learner,level,id));
 change('src/data/moves_info.h',t=>{
  if(!t.endsWith('\n};\n')||t.includes(id))throw Error('Custom move table boundary changed.');
  const row=`
    [${id}] =
    {
        .name = COMPOUND_STRING("${b.name}"),
        .description = COMPOUND_STRING("${description}"),
        .effect = EFFECT_HIT,
${b.rules?renderSourceMoveRules(b.rules):''}        .type = TYPE_${b.type},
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
