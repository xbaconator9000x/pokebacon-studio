// Review only the exact installed experimental native V3 registry engine.
// No generic engine patch, alias reuse, or automatic migration is performed here.
import {sha256Small} from './sha256.js';
import {sourceText,sourceBytes} from './source-archive.js';
export const EXTRA_TRAINER_REGISTRY='include/pikayellow_extra_trainer_registry.h';
const CAMP='include/constants/pikayellow_campaign.h',PARTY='src/data/trainers_pikayellow.party',HEADER='src/data/trainers_pikayellow.h';
export const EXTRA_TRAINER_BASE=1500,EXTRA_TRAINER_CAPACITY=64;
const ROOT_SEED='f32a0bf115040f6c63e3b68d08ee873bbc768c1a33b423d5af7b0ec868b6a3c5';
const ROOT_TOKENS=['94779e3d0966eeab16931bd14dc2021cba844707180e46cad4237c4fa09e9325','dd01142d7bbdb612384f9ab0c42cea2a1b1972bf598a54f827ec22439ee868a2'];
const ENGINE_PINS=Object.freeze({
 "include/constants/pikayellow_campaign.h": "dce4f76fe8b3268f31125d6cdf096b8ed93f8255fbcd982eee1987696c17b70a",
 "include/constants/opponents.h": "e57e59551bf47dcc040abf045f610cec9229f0d8babfbe26da0f4ab431509422",
 "include/constants/flags.h": "8e893988689780c52da7aba92cd2ef08c1b31fc39c8cd9857dcef0da8abde995",
 "include/constants/opponents_hns.h": "a2d344bd330fa9f36de76a8b051df8d00c0ae49682526b2933c103d15216d849",
 "include/constants/opponents_frlg.h": "af273667901f94d4b178a5957ae90b97b7834a4134e8b16de0a60282dc8b8103",
 "include/constants/battle_partner.h": "d94a72cb4ec5e41faa71957bca87674c803fa46b08a4d8c26d74b2db4dd61864",
 "include/global.h": "646c36b9d164f1b7ac4ff1347e93c1f7bd465167a9128b76f6abda3331da35f0",
 "include/data.h": "71c95124a81ad1543ef6d236f366ce2e0ce5f652ce7fc54425c35a5240a650d7",
 "include/save.h": "2cc208fea99b8242a4600b24a512ac28d02c54d0e8c016c961f23a5a90586b78",
 "include/pikayellow_save.h": "5348d0a0eb40623bcfa94b9392166bd1d972e98112e0d3e7a25e689ce04ba157",
 "include/pikayellow_extra_trainers.h": "1451671a8b18f6b174beff9f53fd266ed7c2c1065e8271a349d2a6aa1a51d8c8",
 "src/data.c": "dcdc05fdd895e9b0ac83f2dd9c267bd585f7af278ea55ea3eea96ad790c4a3f7",
 "src/save.c": "4d5016edd90a0cfe84cc20f5ae132f62666b1b477ad4bde2afdf93a53062a830",
 "src/event_data.c": "23569013ebab827c5428a89104aebccb2d7a58006d4d115158de30413b9cd59b",
 "src/trainer_slide.c": "87a1d9f3791349689a463c4908230a7043e341005edc158970d127ee8496600f",
 "src/pokenav_radio.c": "49a78ab8cb9f986ed4c28ab7ae2314d96ee291d0327e0b3bec35fc840a17e028",
 "src/difficulty.c": "03309ac5a93a8667a5504299183c2b1224acbb10c70a5d7d2114509c4e57b5d4",
 "src/load_save.c": "a63dcb300ebd8851c8d8264edcce708f8a153bd9c52419d1808df13d3bf18fa5",
 "src/battle_setup.c": "37a77b0c9acf74202e1dd15be5fcb7b9813d24f7fc42e59f65b058231879c594",
 "src/trainer_see.c": "06c9df62b7f601a06902b7362b6c68cdae2f0079fa33a4279b3c3d52a6ec39d4",
 "src/pokemon.c": "d96b62615eba7f2287dc1bf27d61ffb3aa3b49266896ba2b83a65d26ba07788f",
 "src/data/battle_partners.party": "0b72bba9be930f20597270183c14fd3053d82d159820da23db525d096445a2d5",
 "src/data/battle_partners.h": "6d4caabefbe9f0251e5d0b37ea8c3ea457339c9553f574884619fe0634299124",
 "trainer_rules.mk": "f40a0ac28c04d6fd710b85b39f2058c12aad0d1cab482078bfde69c6e5c7eb37",
 "tools/trainerproc/main.c": "a39ad0602d193b98c9a0eb7b8c30945644792a4c9a92873120ffb8cb9c67fb04",
 "include/config/battle.h": "3931482c53f028182a598e4fda76e7e69294349fa36f75e32b3c1ea544300571",
 "asm/macros/event.inc": "effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47"
});
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const hash=s=>sha256Small(sourceBytes(s));
const fail=s=>{throw Error('Trainer registry: '+s);};
const inRange=id=>Number.isInteger(id)&&id>=EXTRA_TRAINER_BASE&&id<EXTRA_TRAINER_BASE+EXTRA_TRAINER_CAPACITY;
export const extraTrainerSymbol=id=>inRange(id)?'TRAINER_PB_EXTRA_'+id:null;
export const extraTrainerId=s=>typeof s==='string'&&/^TRAINER_PB_EXTRA_\d{4}$/.test(s)&&inRange(Number(s.slice('TRAINER_PB_EXTRA_'.length)))?Number(s.slice('TRAINER_PB_EXTRA_'.length)):null;
export const extraTrainerEventSymbol=s=>typeof s==='string'&&/^PBExtra\d{4}$/.test(s)?extraTrainerSymbol(Number(s.slice(7))):null;
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
export function registryPrefixes(seed,tokens){
 if(!hex(seed)||!Array.isArray(tokens)||tokens.length>EXTRA_TRAINER_CAPACITY||tokens.some(t=>!hex(t))||new Set(tokens).size!==tokens.length)fail('Malformed immutable identities.');
 const prefixes=[hash('PBTrainerRegistryV1\n'+seed)];
 for(const [i,t]of tokens.entries())prefixes.push(hash(prefixes[i]+'\n'+(EXTRA_TRAINER_BASE+i)+'\n'+t));
 return prefixes;
}
export function serializeExtraTrainerRegistry(seed,tokens){
 const prefixes=registryPrefixes(seed,tokens),lines=['// PokéBacon immutable allocation registry. Do not regenerate identities on ordinary edits.','// PB-REGISTRY-SEED '+seed,...tokens.map((t,i) =>'// PB-REGISTRY-ENTRY '+(EXTRA_TRAINER_BASE+i)+' '+t),'#define PIKA_EXTRA_REGISTRY_COUNT '+tokens.length,'const u32 gPikaExtraTrainerRegistryCount = PIKA_EXTRA_REGISTRY_COUNT;','const u32 gPikaExtraTrainerRegistryHashes[PY_EXTRA_TRAINER_CAPACITY + 1][2] =','{',...prefixes.map((x,i)=>'    ['+i+'] = {0x'+x.slice(0,8)+'u, 0x'+x.slice(8,16)+'u},'),'};',''];
 return lines.join('\n');
}
export function parseExtraTrainerRegistry(s){
 if(typeof s!=='string'||s.includes('\r'))fail('Missing or noncanonical registry.');
 const seed=/^\/\/ PB-REGISTRY-SEED ([0-9a-f]{64})$/m.exec(s)?.[1],tokens=[];
 for(const m of s.matchAll(/^\/\/ PB-REGISTRY-ENTRY (\d+) ([0-9a-f]{64})$/gm)){if(Number(m[1])!==EXTRA_TRAINER_BASE+tokens.length)fail('Nonmonotonic registry ID.');tokens.push(m[2]);}
 if(seed!==ROOT_SEED||tokens.length<ROOT_TOKENS.length||ROOT_TOKENS.some((t,i)=>tokens[i]!==t)||serializeExtraTrainerRegistry(seed,tokens)!==s)fail('Unknown identity lineage or changed registry fingerprint.');
 return {seed,tokens,prefixes:registryPrefixes(seed,tokens),count:tokens.length};
}
function checkRows(f,r){
 const s=sourceText(f.get(PARTY)),h=sourceText(f.get(HEADER)),src=new Map(),heads=new Map();
 const all=[...s.matchAll(/^=== (TRAINER_[A-Z0-9_]+) ===[ \t]*\n/gm)];
 for(const [i,m]of all.entries()){
  if(!m[1].startsWith('TRAINER_PB_EXTRA_'))continue;
  const id=extraTrainerId(m[1]);if(id===null||id>=EXTRA_TRAINER_BASE+r.count)fail('Unregistered trainer party.');
  const body=s.slice(m.index+m[0].length,all[i+1]?.index??s.length),prefix=body.split('\n\n')[0],ds=[...prefix.matchAll(/^Difficulty: (.*)$/gm)];
  const d=ds[0]?.[1]?.toUpperCase()||'NORMAL';
  if(ds.length>1||!['NORMAL','HARD','EASY'].includes(d)||!prefix.includes('Double Battle: No')||!body.includes('\n\n')||src.has(id+':'+d))fail('Malformed or duplicate registered party.');
  src.set(id+':'+d,true);
 }
 for(const m of h.matchAll(/\[DIFFICULTY_[A-Z_]+\]\[\s*(\d+|0x[0-9a-f]+)\s*\]/gi))if(inRange(Number(m[1])))fail('Numeric aliases cannot replace immutable trainer records.');
 const hrows=[...h.matchAll(/^    \[DIFFICULTY_([A-Z_]+)\]\[(TRAINER_[A-Z0-9_]+)\] =$/gm)];
 for(const [i,m]of hrows.entries()){
  if(!m[2].startsWith('TRAINER_PB_EXTRA_'))continue;
  const id=extraTrainerId(m[2]),key=id+':'+m[1],part=h.slice(m.index,hrows[i+1]?.index??h.length);
  if(id===null||id>=EXTRA_TRAINER_BASE+r.count||!src.has(key)||heads.has(key)||!/^        \.partySize = [1-6],$/m.test(part)||!part.includes('.party = (const struct TrainerMon[])'))fail('Stale or malformed native generated trainer.');
  heads.set(key,true);
 }
 for(let id=EXTRA_TRAINER_BASE;id<EXTRA_TRAINER_BASE+r.count;id++)if(!src.has(id+':NORMAL')||!heads.has(id+':NORMAL'))fail('Missing registered normal row; IDs are never recycled.');
 if(src.size!==heads.size||[...src.keys()].some(k=>!heads.has(k)))fail('Party and generated difficulty rows disagree.');
 // Each identity remains a single map object linked to its own native script label.
 // Movement, visual or dialogue edits are allowed; deletion/duplication is not
 // a source-authoring release of a reserved identity.
 const includes=new Set(),todo=['data/event_scripts.s'];
 while(todo.length){
  const path=todo.pop();if(includes.has(path))continue;includes.add(path);
  if(!f.has(path))fail('Incomplete event script include closure: '+path);
  const t=sourceText(f.get(path));
  for(const m of t.matchAll(/\.include\s+"([^"]+)"/g))todo.push(m[1]);
 }
 const groups=JSON.parse(sourceText(f.get('data/maps/map_groups.json')));
 if(!Array.isArray(groups.group_order)||groups.group_order.some(g=>!Array.isArray(groups[g])))fail('Incomplete native map group registry.');
 for(const g of groups.group_order)for(const name of groups[g])if(typeof name!=='string'||!f.has('data/maps/'+name+'/map.json'))fail('Missing native map metadata: '+name);
 const objects=new Map(),scripts=new Map();
 // Reject orphaned symbols or numeric native trainer references anywhere in attached source.
 for(const [path,b]of f){
  if(!(b instanceof Uint8Array)||path===CAMP||!(/^(?:data\/.*\.(?:inc|s|json)|(?:src|include)\/.*\.(?:c|h|party))$/).test(path))continue;
  const text=sourceText(b);
  if(/^data\/maps\/[^/]+\/map\.json$/.test(path)){
   const doc=JSON.parse(text);for(const obj of doc.object_events||[]){const symbol=extraTrainerEventSymbol(obj.script);if(!symbol)continue;const id=extraTrainerId(symbol),maps=objects.get(id)||[];maps.push(path.split('/')[2]);objects.set(id,maps);}
  }
  const ownBattles=new Map();
  if(/^data\/(?:pikayellow\/)?maps\/[^/]+\/scripts\.inc$/.test(path)&&includes.has(path)){
   for(const m of text.matchAll(/^PBExtra(\d+)::?\s*\n\s*trainerbattle_single\s+(TRAINER_PB_EXTRA_\d+)\s*,/gm)){
    const id=Number(m[1]);if(id!==extraTrainerId(m[2]))fail('Trainer identity is bound to another battle.');
    const paths=scripts.get(id)||[];paths.push(path);scripts.set(id,paths);
    ownBattles.set(id,(ownBattles.get(id)||0)+1);
   }
  }
  for(const m of text.matchAll(/^\s*trainerbattle\w*\s+([^\n;@]+)/gmi))
   for(const n of m[1].matchAll(/\bTRAINER_PB_EXTRA_(\d+)\b/g)){const id=Number(n[1]),remaining=ownBattles.get(id)||0;if(!remaining)fail('Duplicate or unsupported extra trainer battle reference: '+path);ownBattles.set(id,remaining-1);}
  for(const m of text.matchAll(/\b(?:TRAINER_PB_EXTRA_|PBExtra)(\d+)(?=\W|_|$)/g)){const n=Number(m[1]);if(!inRange(n)||n>=EXTRA_TRAINER_BASE+r.count)fail('Orphaned extra trainer reference: '+path);}
  if(path.startsWith('include/constants/'))for(const m of text.matchAll(/^\s*#define\s+TRAINER_[A-Z0-9_]+\s+(\d+|0x[\da-f]+)\b/gmi))if(inRange(Number(m[1])))fail('Conflicting trainer alias: '+path);
  for(const m of text.matchAll(/^\s*(?:trainerbattle\w*|settrainerflag|cleartrainerflag|checktrainerflag)\s+([^\n;@]+)/gmi))for(const n of m[1].matchAll(/\b(?:\d+|0x[0-9a-f]+)\b/gi))if(inRange(Number(n[0])))fail('Numeric extra trainer script reference: '+path);
 }
 for(let id=EXTRA_TRAINER_BASE;id<EXTRA_TRAINER_BASE+r.count;id++){
  const maps=objects.get(id)||[],paths=scripts.get(id)||[];
  const expected=maps.length===1?['data/maps/'+maps[0]+'/scripts.inc','data/pikayellow/maps/'+maps[0]+'/scripts.inc'].filter(p=>includes.has(p)):[];
  if(maps.length!==1||!expected.length||paths.length!==expected.length||new Set(paths).size!==paths.length||expected.some(p=>!paths.includes(p)))fail('Registered trainer must retain its single native map object and all included battle script variants: '+id);
 }
 return r;
}
export function inspectExtraTrainerRegistry(f,engine){
 try{
  if(engine!=='pokeemerald'||!(f instanceof Map)||!Object.entries(ENGINE_PINS).every(([p,h])=>f.get(p) instanceof Uint8Array&&sha256Small(f.get(p))===h))return null;
  if(!f.has(PARTY)||!f.has(HEADER)||!f.has(EXTRA_TRAINER_REGISTRY))return null;
  return checkRows(f,parseExtraTrainerRegistry(sourceText(f.get(EXTRA_TRAINER_REGISTRY))));
 }catch{return null;}
}
export function appendExtraTrainerIdentities(r,plans){
 if(!r||!Array.isArray(plans)||r.count!==r.tokens.length)fail('No reviewed identity registry.');
 const tokens=[...r.tokens],seed=r.seed;
 for(const {id,entry}of plans){if(!inRange(id)||id!==EXTRA_TRAINER_BASE+tokens.length)fail('Trainer IDs must append in order.');const previous=registryPrefixes(seed,tokens).at(-1);
  tokens.push(hash('PBTrainerAllocationV1\n'+previous+'\n'+id+'\n'+JSON.stringify(canon(entry))));
 }
 return serializeExtraTrainerRegistry(seed,tokens);
}
