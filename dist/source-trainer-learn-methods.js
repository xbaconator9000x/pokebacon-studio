// Reviewed Yellow / H&S plans. Do not infer Gen III level or TM numbering from species names.
import {sha256Small} from './sha256.js';
const p='src/data/pokemon/';
const pins={
 [p+'species_info/gen_1_families.h']:'39f450900200427031629cf30812a53f555a52594a13d6fb42ef5af51ce22cde',
 [p+'species_info/gen_2_families.h']:'284e3f8754579ef172962303c379b09ca645a035fa9b8d6a662bb565ff0cf6a9',
 [p+'species_info/gen_3_families.h']:'bbc87053a003315e38051877d495671d6fb7aec0d56349c90b648b091d6844e0',
 [p+'species_info/gen_4_families.h']:'8b9d53cd7c9e380c37b4a45e3c98d2d693cfcd20a3c97958f0acf1a08a62e355',
 [p+'species_info/gen_5_families.h']:'41b211952b9911ad449fc7db7c6a6e3f4dfbcfa3ddfbcfc34db13151884bffdb',
 [p+'species_info/gen_6_families.h']:'e20a7235f482421b8bd08611f74bbc4c690ee313e2284a4a1596c2c8fe3bed86',
 [p+'species_info/gen_7_families.h']:'088f47753575e6d1fab2ea2c08c69965a7dc2f1c8b4a4c4d5b4c5ab3dbe04f21',
 [p+'species_info/gen_8_families.h']:'8bd62d9db25706ba138ab153e7616f2c4b6e4ab52e1f8a2fe4281190ce9b73d3',
 [p+'species_info/gen_9_families.h']:'0c84ff2ac4fa6e9bac70237bbc90f7895dedbae0988e890de565fb0a0c889a28',
 [p+'level_up_learnsets/gen_3.h']:'204133fa36d4a7c984b51ea0cd205fab432f9558572bc3d302aa57bb06f55c05',
 [p+'level_up_learnsets/gen_7.h']:'1334ce9f27c4843a69bbaf43bc39c79cffa281b5ab306acb9c4583bc9e2eb768',
 [p+'level_up_learnsets_gen3.c']:'4c8f07a4c7e58e54f9b191f02adfd92f16139f5963e3850f1f2ac9770642de34',
 [p+'teachable_learnsets.h']:'f6bb214aa855b6e1da4e9e9dca403692518002e7ee3164875123a55963eb81b3',
 [p+'egg_moves.h']:'cbda94368f83ee85a6c839f2b57e096f8d5f2a9df8b73bd6b890eba243bdffc1',
 [p+'egg_moves_gen3.h']:'9fb3616afb00d1586f6a357f48dd2f92a0ea303f917b76bdba98ff9a1c54cf33',
 [p+'egg_moves_gen3.c']:'94f0ddb7e641f72c5b2648fc2316dc354711746ed7232f4cc62615839c244abf',
 'include/constants/tms_hms.h':'f9eba4672e0c4bbdd19e310b7d9b0f37a23cfe90482c30b03fc7192e3bc30055',
 'include/config/pokemon.h':'dd9d746661d18a81dce3539603858eabe48e174213b6e1f7c67350b75b4030e2',
 'src/data/tutor_moves.h':'af5d8a06bb2d439da0e253b8a4b7b50234146eb19f930c56c01f1f26a30339d4',
 'src/pokemon.c':'d96b62615eba7f2287dc1bf27d61ffb3aa3b49266896ba2b83a65d26ba07788f'
};
const moveRuntimePin='aa69f54949a5774ce4b2c25a48b04dc085973a6152423fe38ab8308515db6471';
const nativeMovePin='70b94d464e71b5c3ce3eeb0ba00480e11763f4d5577e35e3a36646af3d4363d2';
const txt=(f,k)=>new TextDecoder().decode(f.get(k));
const pinned=(f,k,h)=>f.get(k) instanceof Uint8Array&&sha256Small(f.get(k))===h;
export function trainerNativeMoves(f) {
 if(!pinned(f,'include/constants/moves.h',nativeMovePin)||!pinned(f,'src/data/moves_info.h',moveRuntimePin))return new Set();
 const runtime=new Set([...txt(f,'src/data/moves_info.h').matchAll(/^[ \t]+\[(MOVE_[A-Z0-9_]+)\] =/gm)].map(m=>m[1]));
 // Official runtime move entries: explicit numeric IDs, not aliases, sentinels or synthetic Z moves.
 return new Set([...txt(f,'include/constants/moves.h').split('    MOVES_COUNT_GEN9,')[0].matchAll(/^\s*(MOVE_[A-Z0-9_]+)\s*=\s*(?:[1-9]\d*|MOVES_COUNT_GEN[1-8]),[^\n]*$/gm)].map(m=>m[1]).filter(id=>runtime.has(id)));
}
const plainBlock=(s,id)=>id&&s?.match(new RegExp('\\b'+id+'\\[\\] = \\{\\n([\\s\\S]*?)\\n\\};'))?.[1];
const simple=(s,id)=>{const v=plainBlock(s,id);return v&&!/^\s*#/m.test(v)?v:null;};
const moves=s=>new Set([...(s??'').matchAll(/^\s*(MOVE_[A-Z0-9_]+),/gm)].map(m=>m[1]).filter(x=>x!=='MOVE_UNAVAILABLE'));
const table=(s,id)=>s.match(new RegExp('^\\s*\\['+id+'\\] = (s[A-Za-z0-9_]+),','m'))?.[1];
const actualLevel=s=>s?[...s.matchAll(/LEVEL_UP_MOVE\(\s*(\d+),\s*(MOVE_[A-Z0-9_]+)\)/g)].map(m=>({level:+m[1],move:m[2]})):null;
const familyPath=/\/species_info\/gen_[1-9]_families\.h$/;
const cache=new WeakMap();
function speciesBindings(f) {
 const byId=new Map();
 for(const [k,h] of Object.entries(pins)) {
  if(!familyPath.test(k)||!pinned(f,k,h))continue;
  for(const m of txt(f,k).matchAll(/^    \[(SPECIES_[A-Z0-9_]+)\] =\s*\{\n([\s\S]*?)^    \},/gm)){
   // Never resolve duplicate conditional definitions by order or by name.
   byId.set(m[1],byId.has(m[1])?null:m[2]);
  }
 }
 return byId;
}
// This exact configuration permits both a full and a curated Yellow build. Only
// add a new species if its actual family record is enabled in both, not merely
// present in constants or inactive C source. Observed trainer species remain
// available through the existing reviewed trainer records.
const speciesConfigPin='3ee382a5cc206e518d57d929ba8809377e34ba9920b049f54526ea6133614b82';
const speciesMetadataCache=new WeakMap(),speciesSlotCache=new WeakMap();
function activeLines(text,macros){
 const stack=[],out=[];let active=true;
 const value=(s,seen=new Set())=>{s=s.trim();if(s==='TRUE'||s==='GEN_LATEST')return s==='TRUE'?1:9;if(s==='FALSE')return 0;if(/^GEN_[1-9]$/.test(s))return Number(s.slice(4));if(/^\d+$/.test(s))return +s;if(seen.has(s)||!macros.has(s))return null;seen.add(s);return value(macros.get(s),seen);};
 const condition=s=>{
  s=s.trim();if(s.startsWith('!')){const n=condition(s.slice(1));return n===null?null:!n;}
  const m=s.match(/^([A-Z0-9_]+)\s*(>=|<=|==|!=|>|<)\s*([A-Z0-9_]+)$/);
  if(m){const a=value(m[1]),b=value(m[3]);if(a===null||b===null)return null;return ({'>=':a>=b,'<=':a<=b,'==':a===b,'!=':a!==b,'>':a>b,'<':a<b})[m[2]];}
  const a=value(s);return a===null?null:Boolean(a);
 };
 for(const line of text.split('\n')){
  const directive=line.trim().replace(/\s*\/\/.*$/,'');
  const d=directive.match(/^#\s*(if|ifdef|ifndef|elif|else|endif|define|undef)\b\s*(.*)$/);
  if(!d){if(active)out.push(line);continue;}
  const [,kind,arg]=d;
  if(kind==='if'||kind==='ifdef'||kind==='ifndef'){
   const test=kind==='if'?condition(arg):kind==='ifdef'?macros.has(arg):!macros.has(arg);
   stack.push({parent:active,remaining:test===false});active=active&&test===true;
  }else if(kind==='elif'){const f=stack.at(-1);if(!f)return '';const test=condition(arg);active=f.parent&&f.remaining&&test===true;f.remaining=f.remaining&&test===false;}
  else if(kind==='else'){const f=stack.at(-1);if(!f)return '';active=f.parent&&f.remaining;f.remaining=false;}
  else if(kind==='endif'){const f=stack.pop();if(!f)return '';active=f.parent;}
  else if(active){if(kind==='undef')macros.delete(arg);else{const m=arg.match(/^([A-Z_][A-Z0-9_]*)\s+(.*)$/);if(m)macros.set(m[1],m[2]);else if(/^[A-Z_][A-Z0-9_]*$/.test(arg))macros.set(arg,'1');}}
 }
 return stack.length?'':out.join('\n');
}
export function sourceTrainerSpeciesMetadata(f){
 if(speciesMetadataCache.has(f))return speciesMetadataCache.get(f);
 const result=new Map(),slots=new Map();speciesMetadataCache.set(f,result);speciesSlotCache.set(f,slots);
 if(!pinned(f,'include/config/species_enabled.h',speciesConfigPin)||!pinned(f,'include/config/pokemon.h',pins['include/config/pokemon.h']))return result;
 const config=txt(f,'include/config/species_enabled.h'),pokemon=txt(f,'include/config/pokemon.h');
 if(!/^#define P_UPDATED_ABILITIES\s+GEN_LATEST\b/m.test(pokemon))return result;
 const builds=[];
 for(const curated of [false,true]){
  const all=new Map(),global=new Map([['P_UPDATED_ABILITIES','GEN_LATEST']]);if(curated)global.set('PIKAYELLOW_CURATED_DEX','1');
  activeLines(config,global);
  for(const [k,h]of Object.entries(pins)){
   if(!familyPath.test(k)||!pinned(f,k,h))continue;
   const macros=new Map(global),actual=activeLines(txt(f,k),macros);
   for(const m of actual.matchAll(/^    \[(SPECIES_[A-Z0-9_]+)\] =\s*\{\n([\s\S]*?)^    \},/gm)){
    const raw=[...m[2].matchAll(/^\s*\.abilities\s*=\s*([^\n]+),\s*$/gm)];
    const a=raw.length===1?(macros.get(raw[0][1].trim())||raw[0][1]).trim():'';
    const ids=/^\{\s*ABILITY_[A-Z0-9_]+(?:\s*,\s*ABILITY_[A-Z0-9_]+){0,2}\s*\}$/.test(a)?[...a.matchAll(/ABILITY_[A-Z0-9_]+/g)].map(x=>x[0]):[];
    all.set(m[1],all.has(m[1])?null:ids);
   }
  }
  builds.push(all);
 }
 for(const [id,a]of builds[0]){const b=builds[1].get(id);if(a&&b){result.set(id,new Set(a.filter(v=>v!=='ABILITY_NONE'&&b.includes(v))));slots.set(id,new Map(a.flatMap((v,i)=>v!=='ABILITY_NONE'&&v===b[i]?[[i,v]]:[])));}}
 return result;
}
// Source ZIP exports omit generated teachable/tutor C headers. Reproduce the
// exact reviewed helper from shipped JSON, teaching types and scripts instead
// of dropping the whole level-up and egg catalogue when those files are absent.
const generatedInputs={
 'src/data/pokemon/all_learnables.json':'0fc29d1a27902b76bffd190398a8772cd6e3904ec8685c8c452f2a10c06d7cb7',
 'src/data/pokemon/special_movesets.json':'53de014e83e7ada13015d3c13ebc609bb755d926bd9b2863e9a8f40a485042cf',
 'tools/learnset_helpers/make_teachables.py':'b9b69d826e4b139788a14294cd31ebed7690b5fb2c7527e32fab646df19310a0',
 'tools/learnset_helpers/make_tutors.py':'f3ce43541d4c4936a23d236dea983c92d05c387944ed6fb4db9be23231cd58ef',
 'tools/learnset_helpers/make_teaching_types.py':'4f69656f7150c59fc0c1e6ba8839cbea477eae5149b19b630423646998d44c6a'
};
const generatedPaths=new Set([p+'teachable_learnsets.h','src/data/tutor_moves.h']);
function generatedTeachables(f){
 if(!Object.entries(generatedInputs).every(([k,h])=>pinned(f,k,h))||!/^#define P_LEARNSET_HELPER_TEACHABLE\s+TRUE\b/m.test(txt(f,'include/config/pokemon.h')))return null;
 const learnables=JSON.parse(txt(f,p+'all_learnables.json')),special=JSON.parse(txt(f,p+'special_movesets.json')),tutors=new Set(special.extraTutors);
 for(const [k,b]of f){if(!/^data\/(?:scripts\/[^/]+\.inc|maps\/[^/]+\/scripts\.inc)$/.test(k))continue;const text=new TextDecoder().decode(b);if(!/special ChooseMonForMoveTutor|chooseboxmon SELECT_PC_MON_MOVE_TUTOR/.test(text))continue;for(const m of text.matchAll(/(?:setvar VAR_0x8005, |move_tutor )(MOVE_[A-Z_]*)/g))tutors.add(m[1]);}
 const literacy=/^#define P_TM_LITERACY\s+GEN_LATEST\b/m.test(txt(f,'include/config/pokemon.h'));
 return {learnables,special,tutors,literacy};
}
// Numeric native slot is significant for gifts; a filtered ability Set loses gaps such as slot 1 NONE and hidden slot 2.
export function sourceTrainerSpeciesAbilitySlots(f){sourceTrainerSpeciesMetadata(f);return speciesSlotCache.get(f);}
export function sourceTrainerLearnMethods(f,id){
 if(!/^SPECIES_[A-Z0-9_]+$/.test(id))return null;
 let x=cache.get(f);
 if(x===undefined) {
  if(!Object.entries(pins).every(([k,h])=>familyPath.test(k)||generatedPaths.has(k)||pinned(f,k,h))) {cache.set(f,null);return null;}
  const changedGenerated=Object.entries(pins).some(([k,h])=>generatedPaths.has(k)&&f.has(k)&&!pinned(f,k,h));
  const generated=changedGenerated||Object.entries(pins).every(([k,h])=>!generatedPaths.has(k)||pinned(f,k,h))?null:generatedTeachables(f);
  const tm=txt(f,'include/constants/tms_hms.h').split('#else')[0];
  const index=(type)=>new Map([...(tm.match(new RegExp('#define FOREACH_'+type+'\\(F\\) (.*(?:\\n[ \\t]+F.*)+)'))?.[1]??'').matchAll(/F\(([A-Z0-9_]+)\)/g)].map((m,i)=>['MOVE_'+m[1],type+String(i+1).padStart(2,'0')]));
  // The pinned H&S branch controls item numbering for this Yellow target.
  const sources=new Map(Object.keys(pins).filter(k=>!familyPath.test(k)).map(k=>[k,txt(f,k)]));
  x={tm:index('TM'),hm:index('HM'),species:speciesBindings(f),tutor:generated?.tutors??(pinned(f,'src/data/tutor_moves.h',pins['src/data/tutor_moves.h'])?moves(sources.get('src/data/tutor_moves.h')):new Set()),generated,source:k=>generatedPaths.has(p+k)&&!pinned(f,p+k,pins[p+k])?null:sources.get(p+k),entries:new Map()};
  cache.set(f,x);
 }
 if(!x)return null;
 if(x.entries.has(id))return x.entries.get(id);
 const s=x.species.get(id);
 if(!s){x.entries.set(id,null);return null;}
 const raw=(name)=>{
  const refs=[...s.matchAll(new RegExp('^        \\.'+name+' = (s[A-Za-z0-9_]+),','gm'))].map(m=>m[1]);
  return refs.length===1?refs[0]:undefined;
 };
 const gen3=actualLevel(simple(x.source('level_up_learnsets/gen_3.h'),table(x.source('level_up_learnsets_gen3.c'),id)));
 const gen7=actualLevel(simple(x.source('level_up_learnsets/gen_7.h'),raw('levelUpLearnset')));
 const teach=simple(x.source('teachable_learnsets.h'),raw('teachableLearnset'));
 let taught=moves(teach);
 if(!teach&&x.generated){const ref=raw('teachableLearnset')?.match(/^s([A-Za-z0-9_]+)TeachableLearnset$/)?.[1],key=ref?.replace(/(?!^)([A-Z]+)/g,'_$1').toUpperCase(),types=[...s.matchAll(/^\s*\.teachingType\s*=\s*([A-Z_]+),/gm)].map(m=>m[1]),type=types.length===0?'DEFAULT_LEARNING':types.length===1?types[0]:null,g=x.generated;
  if(key&&key!=='NONE'&&type){const all=new Set([...x.tm.keys(),...x.hm.keys(),...x.tutor]),source=g.learnables[key];let legal=null;if(type==='ALL_TEACHABLES')legal=new Set([...all].filter(m=>!g.special.signatureTeachables.includes(m)));else if(Array.isArray(source)&&type==='DEFAULT_LEARNING')legal=new Set([...source,...g.special.universalMoves]);else if(Array.isArray(source)&&type==='TM_ILLITERATE')legal=new Set(g.literacy?source:source.filter(m=>!g.special.universalMoves.includes(m)));if(legal)taught=new Set([...all].filter(m=>legal.has(m)&&(key!=='TERAPAGOS'||m!=='MOVE_TERA_BLAST')));}
 }
 const egg3=moves(simple(x.source('egg_moves_gen3.h'),table(x.source('egg_moves_gen3.c'),id)));
 const egg7=moves(simple(x.source('egg_moves.h'),raw('eggMoveLearnset')));
 const labels=new Map(),add=(move,label)=>{if(!labels.has(move))labels.set(move,[]);if(!labels.get(move).includes(label))labels.get(move).push(label);};
 for(const [list,mode] of [[gen3,'Classic'],[gen7,'Modern']])for(const a of list??[])add(a.move,(a.level?'Lv '+a.level:'Evolution')+' · '+mode);
 for(const move of taught){if(x.tm.has(move))add(move,x.tm.get(move));if(x.hm.has(move))add(move,x.hm.get(move));if(x.tutor.has(move))add(move,'Tutor');}
 for(const move of new Set([...egg3,...egg7]))add(move,egg3.has(move)&&egg7.has(move)?'Egg move':egg3.has(move)?'Egg · Classic':'Egg · Modern');
 const result=gen3||gen7||labels.size?{gen3,gen7,labels}:null;x.entries.set(id,result);return result;
}
export function trainerDefaultMoves(list,level){
 if(!list||!Number.isInteger(level))return null;
 const out=[];for(const {move,level:n} of list){if(n>level)break;if(n===0||out.includes(move))continue;if(out.length===4)out.shift();out.push(move);}return out;
}
