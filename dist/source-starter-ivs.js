// Reviewed source-only starter IV rule. No save modification, no global
// species/wild changes and no guessing from a function name alone.
import {sha256Small} from './sha256.js';
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b),encode=s=>new TextEncoder().encode(s);
const ID='pikayellow-oak-capture-v1',BATTLE='src/battle_setup.c';
const ORIGINAL='    CreateMonWithIVs(&gEnemyParty[0], SPECIES_PIKACHU, 5, STUDIO_CAUGHT_PIKACHU_PID, OTID_STRUCT_PLAYER_ID, 10);\n';
const rule=n=>[
 '    // Only the actual scripted Oak capture gets this bonus. Its pending record',
 '    // and exact gift preserve these IVs; existing saves and wild Pikachu do not change.',
 '    CreateMonWithIVs(&gEnemyParty[0], SPECIES_PIKACHU, 5, STUDIO_CAUGHT_PIKACHU_PID, OTID_STRUCT_PLAYER_ID, USE_RANDOM_IVS);',
 '    {',
 '        u8 available[NUM_STATS];',
 '        u32 perfect = MAX_PER_STAT_IVS;',
 '        for (i = 0; i < NUM_STATS; i++)',
 '            available[i] = i;',
 '        for (i = 0; i < '+n+'; i++)',
 '        {',
 '            u32 index = Random() % (NUM_STATS - i);',
 '            SetMonData(&gEnemyParty[0], MON_DATA_HP_IV + available[index], &perfect);',
 '            available[index] = available[NUM_STATS - i - 1];',
 '        }',
 '        CalculateMonStats(&gEnemyParty[0]);',
 '        HealPokemon(&gEnemyParty[0]);',
 '    }',''
].join('\n');
const REVIEWED_PROFILE=Object.freeze({
 id:ID,path:BATTLE,
 digests:Object.freeze({
  original:'ecbde9ecbab3603f9ca60e30d7847892156d4e7bf820e6bae778a7f7058d7e95',
  0:'36950ceba94fc02162c34419bd4b03b051542a5f70d80b6eb6aeb7a08a9d6e01',
  1:'d10315eedcd6f5c31a41fab09ff86e159cb80c3f2c7f66257651f4a86ab87796',
  2:'960806ae01d803376992d722094877a3e8bd0714d05799478f7608db46ee408b',
  3:'84534203767ef381ba3ff60d95898cdf66b2970d1faa1d012ab84fe943258c62',
  4:'7f0f71d77e3d090c6fef27fbead6798094f1166fd973ac22e7159fd9840730f8',
  5:'07902c53aa08add4bac13fbb20b6002a934c61710dac45cc1d74394c4d6c6628',
  6:'d242de91ef04f82f9cf2de482bc2c955915abf7e7cb68a14f899af0e679ffdc4'
 }),
 scenes:Object.freeze({
  'data/pikayellow/maps/PalletTown_Frlg/scripts.inc':['94b30e9c8f54167bc63d6070feceb893ebbfdf4e3611c417bf0a35c53a05975b','9c96d3de8deb50d3f2a33b18cd11d42a052285031832720ba0034d3a762b13ce','e76a251fb19a99329329e333fcbef2a824a66da3d6d0b2d3b8bbf5cfc451b754','7b8f5b061192b944db5b4ee8018181a059e9230fb5a3b26e4e99c6b38d08e743'],
  'data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc':['6df26046d5988ac205328c67c4039cf83d982b07be9ed29817f74dcafe32c118','181c7c38888d9a4545a93b9e22507d99cda67c22bf7ff7c4d78f0ce39d241989','7069688434683e61e4ad8f9091a8741cbeaeb283c739426dd3b7cedb333e33e4','b49fbaa3491a566e48bdb828f502d504a34faf0a36e22eccb24929531837e912']
 })
});
const validMode=m=>m==='original'||Number.isInteger(m)&&m>=0&&m<=6;
const same=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((n,i)=>n===b[i]);
const fail=m=>{throw Error('Starter IVs: '+m);};
export const starterIVRuleText=m=>m==='original'?ORIGINAL:rule(m);
const body=starterIVRuleText;
function digest(b){if(!(b instanceof Uint8Array)||b.length>2*1024*1024)return null;return sha256Small(b);}
// A pure reviewed-profile helper allows independent synthetic unit fixtures.
// The app and export dispatcher always use the one production profile below.
export function starterIVTools(profile){
 function inspect(files,engine){
  if(engine!=='pokeemerald'||!(files instanceof Map))return null;
  if(Object.entries(profile.scenes).some(([path,hashes])=>!hashes.includes(digest(files.get(path)))))return null;
  const b=files.get(profile.path),hash=digest(b),key=Object.keys(profile.digests).find(k=>profile.digests[k]===hash);if(key===undefined)return null;
  const mode=key==='original'?key:Number(key);if(!validMode(mode))return null;
  const text=decode(b),anchor=body(mode);if(text.split(anchor).length!==2)return null;
  return{profile:profile.id,path:profile.path,mode,digest:hash};
 }
 function validate(s){const q=s?.sourceStarterIVs;if(q===undefined)return;if(!q||Object.keys(q).length!==4||q.version!==1||q.profile!==profile.id||!validMode(q.mode)||!Object.values(profile.digests).includes(q.before))fail('Invalid reviewed starter IV setting.');}
 function queue(files,engine,mode){
  if(!validMode(mode))fail('Choose a guaranteed count from 0 to 6, or the original rule.');
  const p=inspect(files,engine);if(!p)fail('Attach the exact reviewed scripted capture and gift source. No unknown source is edited.');
  if(p.mode===mode)return null;
  return {version:1,profile:p.profile,before:p.digest,mode};
 }
 function apply(original,files,engine,s){
  validate(s);const q=s?.sourceStarterIVs;if(!q)return files;
  const p=inspect(original,engine);if(!p||q.before!==p.digest)fail('The reviewed original source changed. Review the starter IV setting again.');
  if(!same(original.get(p.path),files.get(p.path))||Object.keys(profile.scenes).some(path=>!same(original.get(path),files.get(path))))fail('Another queued edit changes the reviewed capture or gift files. Export and review those changes separately.');
  if(p.mode===q.mode)return files;
  const text=decode(original.get(p.path)),after=encode(text.replace(body(p.mode),body(q.mode)));
  if(digest(after)!==profile.digests[String(q.mode)])fail('The exact reviewed result did not match. Nothing was written.');
  const out=new Map(files);out.set(p.path,after);return out;
 }
 return{inspect,validate,queue,apply};
}
const reviewed=starterIVTools(REVIEWED_PROFILE);
export const inspectSourceStarterIVs=reviewed.inspect,validateSourceStarterIVs=reviewed.validate,queueSourceStarterIVs=reviewed.queue,applySourceStarterIVs=reviewed.apply;
