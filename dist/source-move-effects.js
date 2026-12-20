// Native source adapter for the audited Emerald Expansion additional-effect ABI.
// No binary writes; other source engines and changed runtime files fail closed.
import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';
export const SOURCE_MOVE_TABLE='src/data/moves_info.h';
export const SOURCE_MOVE_EFFECT_PROFILE='emerald-expansion-additional-effects-4da9230';
export const SOURCE_MOVE_EFFECT_RUNTIME=Object.freeze([
 ['include/move.h',27450,0x4a778e46],
 ['include/constants/battle_set_effect.h',4678,0x3a9fa1d7],
 ['src/battle_script_commands.c',422738,0x591a364],
 ['src/battle_set_effect.c',57248,0x8a8e20bf],
]);
// Runtime fingerprints are accepted as a pair from one reviewed build.
export const SOURCE_MOVE_EFFECT_RUNTIME_1172=Object.freeze([
 ...SOURCE_MOVE_EFFECT_RUNTIME.slice(0,2),
 ['src/battle_script_commands.c',424846,0xf74ea4e0],
 ['src/battle_set_effect.c',57301,0x130c3694],
]);
export const SOURCE_MOVE_EFFECTS=Object.freeze({
 burn:['Burn target','MOVE_EFFECT_BURN'],paralyse:['Paralyse target','MOVE_EFFECT_PARALYSIS'],
 poison:['Poison target','MOVE_EFFECT_POISON'],confuse:['Confuse target','MOVE_EFFECT_CONFUSION'],
 flinch:['Make target flinch','MOVE_EFFECT_FLINCH'],
});
export const SOURCE_MOVE_CONDITIONS=Object.freeze({hit:'The move hits',raised:'The move hits and target raised stats this turn'});

const sym=/^MOVE_[A-Z0-9_]{1,64}$/;
// Mask quoted tokens and comments while retaining their positions, line breaks and braces in code.
const masking=/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;
export function sourceMoveEffectRuntime(files,engine){
 if(engine!=='pokeemerald')return;
 return [SOURCE_MOVE_EFFECT_RUNTIME,SOURCE_MOVE_EFFECT_RUNTIME_1172].find(profile=>profile.every(([p,n,c])=>{
  const b=files.get(p);return b?.length===n&&crc32(b)===c;
 }));
}
function table(files,engine){
 if(!sourceMoveEffectRuntime(files,engine))return;
 const b=files.get(SOURCE_MOVE_TABLE);
 if(!b||b.length>3e6)return;
 const raw=sourceText(b);
 if(!/^const struct MoveInfo gMovesInfo\[MOVES_COUNT_ALL\] =$/m.test(raw))return;
 return raw;
}
function candidates(raw){
 const m=raw.replace(masking,s=>s.replace(/[^\r\n]/g,' ')), found=new Map(), counts=new Map();
 // The guarded native table places Z/Max moves after this boundary. They
 // can look like basic attacks syntactically but take special battle paths.
 const boundary=[...m.matchAll(/^    \[MOVE_BREAKNECK_BLITZ\]\s*=\s*\{/gm)];
 if(boundary.length!==1)return [];
 const head=/^    \[(MOVE_[A-Z0-9_]+)\]\s*=\s*\{/gm;
 for(const match of m.matchAll(head)){
  const id=match[1];counts.set(id,(counts.get(id)||0)+1);
  if(match.index>=boundary[0].index)continue;
  const start=match.index+match[0].length;
  let end=start,depth=1;
  while(end<m.length&&depth){const x=m[end++];if(x==='{')depth++;if(x==='}')depth--;}
  if(depth)continue;
  const body=m.slice(start,end-1);
  if(/^\s*#/m.test(body)||/\.(?:additionalEffects|numAdditionalEffects)\s*=/.test(body)
    ||!/^        \.effect = EFFECT_HIT,\r?$/m.test(body)||!/^        \.target = TARGET_SELECTED,\r?$/m.test(body)
    ||!/^        \.category = DAMAGE_CATEGORY_(?:PHYSICAL|SPECIAL),\r?$/m.test(body)
    ||!/^        \.power = [1-9]\d{0,2},\r?$/m.test(body))continue;
  // Exclude effects which have handler-specific semantics, not plain single-hit attacks.
  if(/\.(?:strikeCount|fixedDamage|fixedDamageLevel|multiHit|numHits|hitCount|preAttackEffect)\s*=/.test(body))continue;
  const lineEnd=m.indexOf('\n',start);
  if(lineEnd<start||lineEnd>=end||m.slice(start,lineEnd).trim())continue;
  found.set(id,{id,name:raw.slice(start,end-1).match(/^        \.name = COMPOUND_STRING\("([^"\\]{1,80})"\),/m)?.[1]||id.slice(5).replaceAll('_',' '),start:lineEnd+1});
 }
 return [...found.values()].filter(r=>counts.get(r.id)===1);
}
export const supportsSourceMoveEffects=(files,engine)=>table(files,engine)!==undefined;
export function sourceMoveEffectMoves(files,engine){
 const raw=table(files,engine);return raw===undefined?[]:candidates(raw).map(({id,name})=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
export function validateSourceMoveRules(rules){
 if(!Array.isArray(rules)||rules.length<1||rules.length>3)throw Error('Add one to three native move effects.');
 for(const r of rules)if(!r||Object.keys(r).length!==3||!Object.hasOwn(SOURCE_MOVE_CONDITIONS,r.condition)
   ||!Object.hasOwn(SOURCE_MOVE_EFFECTS,r.effect)||!Number.isInteger(r.chance)||r.chance<1||r.chance>100)throw Error('Choose supported move conditions, effects and a chance from 1 to 100.');
 return rules;
}
export function validateSourceMoveEffects(s){
 if(s.moveEffects===undefined)return;
 if(!Array.isArray(s.moveEffects)||s.moveEffects.length>64)throw Error('Use at most 64 queued move changes.');
 if(s.moveEffects.length&&s.engine!=='pokeemerald')throw Error('Native move effects require the audited Emerald Expansion source.');
 const ids=new Set();
 for(const b of s.moveEffects){if(!b||Object.keys(b).length!==2||typeof b.move!=='string'||!sym.test(b.move)||ids.has(b.move))throw Error('Invalid or duplicate source move effect binding.');ids.add(b.move);validateSourceMoveRules(b.rules);}
}

export function renderSourceMoveRules(rules,eol='\n'){
 validateSourceMoveRules(rules);
  const lines=['        .additionalEffects = ADDITIONAL_EFFECTS({'];
  for(const [i,r]of rules.entries()){
   if(i)lines.push('        }, {');
   lines.push('            .moveEffect = '+SOURCE_MOVE_EFFECTS[r.effect][1]+',','            .chance = '+r.chance+',');
   if(r.condition==='raised')lines.push('            .onlyIfTargetRaisedStats = TRUE,');
  }
  lines.push('        }),','');
  return lines.join(eol);
}

export function applySourceMoveEffects(files,settings){
 validateSourceMoveEffects(settings);
 if(!settings.moveEffects?.length)return files;
 const raw=table(files,settings.engine);
 if(raw===undefined)throw Error('Native move effects are locked: this source does not match the audited Emerald Expansion runtime.');
 const byId=new Map(candidates(raw).map(r=>[r.id,r]));
 const eol=raw.includes('\r\n')?'\r\n':'\n';
 const inserts=settings.moveEffects.map(b=>{
  const move=byId.get(b.move);
  if(!move)throw Error('Move is not an unambiguous plain damaging attack without existing additional effects: '+b.move);
  return{at:move.start,text:renderSourceMoveRules(b.rules,eol)};
 }).sort((a,b)=>b.at-a.at);
 let edited=raw;
 for(const i of inserts)edited=edited.slice(0,i.at)+i.text+edited.slice(i.at);
 const result=new Map(files);result.set(SOURCE_MOVE_TABLE,sourceBytes(edited));return result;
}
