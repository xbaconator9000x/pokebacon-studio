import {TRAINER_CLASS_CHOICES} from './trainer-class-presets.js';
import {artworkEnumBase} from './source-trainer-artwork.js';
// Append-only class IDs and their names/payout factors in the exact reviewed source.
// New classes reuse a reviewed portrait/overworld/music template; no unrelated class is changed.
import {sourceText,sourceBytes} from './source-archive.js';
import {sha256Small} from './sha256.js';
const ENUM='include/constants/trainers.h',TABLE='src/battle_main.c',DATA='include/data.h';
const enumHash='e3e7a3846e465f3ca00c615da44c8bd5590bba5be4fb1bdc70bffe1a1db3a615';
const tableHash='36020a55dfdd8838ccdfe50be9ea4d69e9fa479dceed41a6725cbdb81d248c93';
const dataHash='c45cc01ef73d324416b910764b7730755a17df4251e2acbaa6e5fd199f1675a4';
const A='    TRAINER_CLASS_COUNT,\n};',B='const struct TrainerClass gTrainerClasses[TRAINER_CLASS_COUNT] =\n{\n';
const header='    // PB_AUTHORED_CLASSES_V1 ';
const legal=/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;
export const authoredClassId=name=>'TRAINER_CLASS_PB_'+name.toUpperCase().replaceAll(' ','_');
const same=(s,part,replacement)=>{const at=s.indexOf(part);if(at<0||s.indexOf(part,at+part.length)>=0)throw Error('Class source marker missing or ambiguous.');return s.slice(0,at)+replacement+s.slice(at+part.length);};
export function validateAuthoredClass(c){
 if(!c||Object.keys(c).length!==3||typeof c.name!=='string'||c.name.length>12||!legal.test(c.name)||typeof c.template!=='string'||!Object.hasOwn(TRAINER_CLASS_CHOICES,c.template)||!Number.isInteger(c.money)||c.money<0||c.money>255)throw Error('Custom class needs 1–12 letters, digits or spaces, reviewed artwork and a payout factor from 0–255.');
}
function blocks(cs){
 const defs=cs.map(c=>'    '+authoredClassId(c.name)+',\n').join('');
 const info=cs.map(c=>'    ['+authoredClassId(c.name)+'] = { _("'+c.name.toUpperCase()+'"), '+c.money+' },\n').join('');
 return [header+JSON.stringify(cs)+'\n'+defs,info];
}
export function trainerClassOwnedBase(f,enumWithOtherFeatures){
 const old=enumWithOtherFeatures.split('\n').find(l=>l.startsWith(header));
 if(!old)return {classes:[],enum:enumWithOtherFeatures,table:sourceText(f.get(TABLE))};
 const classes=JSON.parse(old.slice(header.length));
 if(!Array.isArray(classes)||!classes.length||classes.length>40)throw Error('Invalid native class registry.');
 for(const c of classes)validateAuthoredClass(c);
 if(new Set(classes.map(c=>authoredClassId(c.name))).size!==classes.length)throw Error('Duplicate native class.');
 const [a,b]=blocks(classes),table=same(sourceText(f.get(TABLE)),B+b,B);
 if(sha256Small(sourceBytes(table))!==tableHash)throw Error('Unreviewed trainer class table.');
 return {classes,enum:same(enumWithOtherFeatures,a+A,A),table};
}
export function sourceTrainerClasses(f){
 try {
  if(!f.has(ENUM)||!f.has(TABLE)||!f.has(DATA)||sha256Small(f.get(DATA))!==dataHash)return null;
  const originalEnum=sourceText(f.get(ENUM)),originalTable=sourceText(f.get(TABLE));
  const {enum:e,table:t,classes}=trainerClassOwnedBase(f,originalEnum);
  if(sha256Small(sourceBytes(artworkEnumBase(f,e)))!==enumHash||sha256Small(sourceBytes(t))!==tableHash)return null;
  const slice=e.match(/enum TrainerClassID\n\{\n([\s\S]*?)\n\};/)?.[1];
  if(!slice)return null;
  const baseCount=[...slice.matchAll(/^    TRAINER_CLASS_(?!COUNT\b)[A-Z0-9_]+,/gm)].length;
  const choices=new Map([...t.matchAll(/^    \[(TRAINER_CLASS_[A-Z0-9_]+)\]\s*=\s*\{ _\("([^"]+)"\)/gm)].map(m=>[m[1],m[2].replace('{PKMN}','Pokémon')]));
  return {classes,choices,baseCount,enum:e,table:t};
 }catch{return null;}
}
export function applySourceTrainerClasses(f,wanted){
 if(!wanted.length)return f;
 const context=sourceTrainerClasses(f);if(!context)throw Error('Creating a native class requires the exact reviewed source profile.');
 const all=new Map(context.classes.map(c=>[authoredClassId(c.name),c]));
 for(const c of wanted){
  validateAuthoredClass(c);
  const id=authoredClassId(c.name),known=all.get(id);
  if(known&&(known.name.toUpperCase()!==c.name.toUpperCase()||known.money!==c.money||known.template!==c.template))throw Error('This class name already has a different payout or artwork template.');
  if(!known)all.set(id,c);
 }
 if(all.size>40||context.baseCount+all.size>256)throw Error('No safe native trainer class IDs remain.');
 if(all.size===context.classes.length)return f;
 const [a,b]=blocks([...all.values()]),out=new Map(f);
 out.set(ENUM,sourceBytes(same(context.enum,A,a+A)));
 out.set(TABLE,sourceBytes(same(context.table,B,B+b)));
 return out;
}
