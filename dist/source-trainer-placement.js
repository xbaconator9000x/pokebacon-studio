// Reviewed native Kanto trainer placement. Fixed reserved IDs; no save layout expansion.
import {sourceText,sourceBytes} from './source-archive.js';
import {sourceMapView,sourceMapWalkingCatalogue,blockCollision,blockElevation,blockMetatile} from './decomp-project.js';
import {inspectSourceTrainerTeams,sourceTrainerTeamsSupported} from './source-trainer-teams.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,fitFieldDialogue} from './native-dialogue-composer.js';
import {sha256Small} from './sha256.js';
const CAMP='include/constants/pikayellow_campaign.h',PARTY='src/data/trainers_pikayellow.party',HEADER='src/data/trainers_pikayellow.h',SCRIPT='data/event_scripts.s',FLAGS='include/constants/flags.h';
const OPP=['include/constants/opponents.h','include/constants/opponents_hns.h','include/constants/opponents_frlg.h',CAMP],POOL=[855,856,857,858,859,860];
const ENGINE_FILES={
 'include/constants/flags.h':'6288455cc2427c9e867a0d20b1c5bf41e1fae46d3c33df78544a7443fdb4e262',
 'include/constants/opponents.h':'b53b9d79e3c2476f8391386bcd0d380df3f301587768f33d138f461be298c437',
 'include/constants/opponents_hns.h':'a2d344bd330fa9f36de76a8b051df8d00c0ae49682526b2933c103d15216d849',
 'include/constants/opponents_frlg.h':'af273667901f94d4b178a5957ae90b97b7834a4134e8b16de0a60282dc8b8103',
 'include/constants/event_objects.h':'466b6a738a575155f02c30fa166c759b59d47b544b152c7772614c9940e65203',
 'src/trainer_see.c':'06c9df62b7f601a06902b7362b6c68cdae2f0079fa33a4279b3c3d52a6ec39d4',
 'src/battle_setup.c':'84534203767ef381ba3ff60d95898cdf66b2970d1faa1d012ab84fe943258c62'
};
export const TRAINER_CLASS_CHOICES={
 Hiker:{className:'Hiker Frlg',pic:'Hiker Frlg',music:'Hiker',gfx:'OBJ_EVENT_GFX_HIKER_FRLG'},
 Gambler:{className:'Gamer Frlg',pic:'Gamer Frlg',music:'Male',gfx:'OBJ_EVENT_GFX_OLD_MAN_1'},
 'Super Nerd':{className:'Super Nerd Frlg',pic:'Super Nerd Frlg',music:'Suspicious',gfx:'OBJ_EVENT_GFX_SUPER_NERD'},
 Youngster:{className:'Youngster Frlg',pic:'Youngster Frlg',music:'Male',gfx:'OBJ_EVENT_GFX_YOUNGSTER_FRLG'}
};
const DIRECTION={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const read=(f,p)=>{if(!f.has(p))throw Error('Missing native trainer source '+p);return sourceText(f.get(p));};
const bytes=sourceBytes, nat=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h, fail=s=>{throw Error('Trainer placement: '+s);};
const hash=b=>{if(!(b instanceof Uint8Array)||b.length>16*1024*1024)fail('Source missing or too large.');if(b.length<=2*1024*1024)return sha256Small(b);let parts=[];for(let i=0;i<b.length;i+=1024*1024)parts.push(sha256Small(b.subarray(i,i+1024*1024)));return sha256Small(bytes('source-trainer-chunks-v1:'+b.length+':'+parts.join(':')));};
const mapPath=n=>'data/maps/'+n+'/map.json';
const nameOK=s=>typeof s==='string'&&/^[A-Za-z0-9 ]{1,10}$/.test(s)&&s.trim()===s;
const sym=x=>'TRAINER_PB_CUSTOM_'+x;
const label=x=>'PBTrainer'+x;
const token=s=>s.toUpperCase().replaceAll(' ','_');
const paths=(f,n)=>['data/maps/'+n+'/scripts.inc','data/pikayellow/maps/'+n+'/scripts.inc'].filter(p=>f.has(p)&&read(f,SCRIPT).split('\n').some(l=>l.trim()==='.include "'+p+'"'));
function used(f){const used=new Set();for(const p of OPP)for(const m of read(f,p).matchAll(/^\s*#define\s+TRAINER_[A-Z0-9_]+\s+(\d+|0x[\da-f]+)\b/gmi))used.add(Number(m[1]));return used;}
export function sourceTrainerPlacementSupported(f,engine){try{return sourceTrainerTeamsSupported(f,engine)&&Object.entries(ENGINE_FILES).every(([p,h])=>hash(f.get(p))===h)&&/#define PY_TRAINER_COUNT 1488\b/.test(read(f,CAMP))&&/#define TRAINER_PY_STUDIO_MOON_PAIR 863\b/.test(read(f,CAMP))&&/#define PY_TRAINER_BASE 864\b/.test(read(f,CAMP))&&/\(id\) < PY_TRAINER_BASE \? TRAINER_FLAGS_START \+ \(id\)/.test(read(f,FLAGS))&&POOL.some(i=>!used(f).has(i));}catch{return false;}}
export function sourceTrainerPlacementSpecies(f,engine){const cat=inspectSourceTrainerTeams(f,engine)?.catalog.species;if(!cat)return [];let ids=[...cat.keys()];for(const [id,entry] of [['SPECIES_GEODUDE_ALOLA','GEODUDE_ALOLA'],['SPECIES_GRAVELER_ALOLA','GRAVELER_ALOLA'],['SPECIES_KABUTO','KABUTO'],['SPECIES_OMANYTE','OMANYTE']])if(new RegExp('^#define '+id+'\\s+\\d+','m').test(read(f,'include/constants/species.h'))&&read(f,'src/data/pokemon/species_info/gen_1_families.h').includes('['+id+'] =')&&read(f,'src/data/pokemon/level_up_learnsets_gen3.c').includes('['+id+'] ='))ids.push(id);return [...new Set(ids)].sort();}
export function validateSourceTrainerPlacements(s){let q=s?.sourceTrainerPlacements;if(q===undefined)return; if(!q||q.version!==1||!Array.isArray(q.entries)||q.entries.length<1||q.entries.length>6||!Array.isArray(q.bindings)||q.bindings.some(b=>typeof b.path!=='string'||!(/^[a-f0-9]{64}$/.test(b.digest)))||q.entries.some(e=>!e||!nameOK(e.name)||!Object.hasOwn(TRAINER_CLASS_CHOICES,e.class)||typeof e.map!=='string'||!/^[A-Za-z0-9_]+_Frlg$/.test(e.map)||!nat(e.x,0,511)||!nat(e.y,0,511)||!Object.hasOwn(DIRECTION,e.facing)||!nat(e.sight,0,3)||!Array.isArray(e.members)||!nat(e.members.length,1,6)||e.members.some(m=>!m||!/^SPECIES_[A-Z0-9_]+$/.test(m.species)||!nat(m.level,1,100))||['intro','defeat','post'].some(k=>typeof e[k]!=='string'||e[k].length>200||!e[k].trim())))fail('Invalid placement plan.');}
function binding(f,entries){let set=new Set([PARTY,HEADER,CAMP]);for(const e of entries){set.add(mapPath(e.map));const v=sourceMapView(f,e.map);set.add(v.blockdata);for(const p of paths(f,e.map))set.add(p);}return [...set].sort().map(path=>({path,digest:hash(f.get(path))}));}
function mapCheck(f,e,doc,v){if(v.owners.length!==1||doc.shared_events_map||doc.shared_scripts_map||doc.object_events_no_include)fail('Shared map cannot safely receive a trainer.');for(const k of ['object_events','warp_events','coord_events','bg_events'])if(!Array.isArray(doc[k]))fail('Unreviewed native event table.');if(doc.object_events.length>=64)fail('Native object template capacity reached.');const [dx,dy]=DIRECTION[e.facing],cat=sourceMapWalkingCatalogue(f,e.map);for(let i=0;i<=Math.max(e.sight,1);i++){const x=e.x+dx*i,y=e.y+dy*i;if(x<0||y<0||x>=v.width||y>=v.height)fail('Trainer approach outside map.');const b=v.blocks[y*v.width+x],r=cat.get(blockMetatile(b));if(blockCollision(b)!==0||blockElevation(b)!==3||!r||r.behavior!==0||['object_events','warp_events','coord_events','bg_events'].some(k=>doc[k].some(o=>o.x===x&&o.y===y)))fail('Trainer or approach tile '+x+','+y+' not ordinary unoccupied elevation-3 ground.');}}
function nativeRecord(id,e,start){let t=TRAINER_CLASS_CHOICES[e.class],line=start;
 const src=['=== '+sym(id)+' ===','Name: '+e.name.toUpperCase(),'Class: '+t.className,'Pic: '+t.pic,'Gender: Male','Music: '+t.music,'Double Battle: No','AI: Check Bad Move',''];
 let header='#line '+line+'\n    [DIFFICULTY_NORMAL]['+sym(id)+'] =\n    {\n';
 const field=(l,k,v)=>'#line '+l+'\n        .'+k+' = '+v+',\n';
 header+=field(line+1,'trainerName','_("'+e.name.toUpperCase()+'")')+field(line+2,'trainerClass','TRAINER_CLASS_'+token(t.className))+field(line+3,'trainerPic','TRAINER_PIC_FRONT_'+token(t.pic))+field(line+4,'gender','TRAINER_GENDER_MALE')+field(line+5,'encounterMusic','TRAINER_ENCOUNTER_MUSIC_'+token(t.music))+field(line+6,'battleType','TRAINER_BATTLE_TYPE_SINGLES')+field(line+7,'aiFlags','AI_FLAG_CHECK_BAD_MOVE')+'#line 0\n        .trainerBackPic = TRAINER_PIC_FRONT_'+token(t.pic)+',\n        .partySize = '+e.members.length+',\n        .party = (const struct TrainerMon[])\n        {\n';
 for(const m of e.members){const l=start+src.length;src.push(m.species,'Level: '+m.level,'IVs: 0 HP / 0 Atk / 0 Def / 0 SpA / 0 SpD / 0 Spe','');header+='            {\n#line '+l+'\n            .species = '+m.species+',\n            .gender = TRAINER_MON_RANDOM_GENDER,\n#line '+(l+2)+'\n            .iv = TRAINER_PARTY_IVS(0, 0, 0, 0, 0, 0),\n#line '+(l+1)+'\n            .lvl = '+m.level+',\n            .ball = POKEBALL_COUNT,\n            .nature = NATURE_HARDY,\n            .dynamaxLevel = MAX_DYNAMAX_LEVEL,\n            },\n';}
 return{source:src.join('\n')+'\n',header:header+'        },\n    },\n'};
}
export function applySourceTrainerPlacements(original,files,engine,s){validateSourceTrainerPlacements(s);const q=s?.sourceTrainerPlacements;if(!q)return files;if(!sourceTrainerPlacementSupported(original,engine)||!sourceTrainerPlacementSupported(files,engine))fail('Native profile or reserved trainer slot unavailable.');let expected=binding(original,q.entries);if(JSON.stringify(expected)!==JSON.stringify(q.bindings)||expected.some(b=>hash(files.get(b.path))!==b.digest))fail('Trainer/map source changed. Export other edits first and reattach.');let out=new Map(files),slots=POOL.filter(i=>!used(files).has(i));if(slots.length<q.entries.length)fail('No safe reserved trainer IDs remain.');let src=read(files,PARTY),hdr=read(files,HEADER),camp=read(files,CAMP),docs=new Map(),scripts=new Map(),species=new Set(sourceTrainerPlacementSpecies(files,engine)),metrics=readFieldDialogueMetrics(files);if(!metrics)fail('Native dialogue dimensions unavailable.');for(const [i,e] of q.entries.entries()){const id=slots[i],p=mapPath(e.map),l=label(id),d=docs.get(p)||JSON.parse(read(files,p)),v=sourceMapView(files,e.map);if(!e.members.every(m=>species.has(m.species)))fail('Unreviewed or unavailable species.');mapCheck(files,e,d,v);if(camp.includes(sym(id))||src.includes(sym(id))||hdr.includes(sym(id)))fail('Native trainer ID already exists.');let ps=paths(files,e.map);if(!ps.length)fail('No verified native map script include.');let tx={};for(const k of ['intro','defeat','post']){let t=fitFieldDialogue(e[k],metrics);validateDialogueText(t,read(files,'charmap.txt'));tx[k]=t;}
 const script='\n'+l+'::\n\ttrainerbattle_single '+sym(id)+', '+l+'_Intro, '+l+'_Defeat\n\tmsgbox '+l+'_Post, MSGBOX_AUTOCLOSE\n\tend\n\n'+['intro','defeat','post'].map((k,j)=>l+'_'+['Intro','Defeat','Post'][j]+'::\n\t.string "'+tx[k]+'$"\n').join('\n');
 for(const p of ps){let old=scripts.get(p)||read(files,p);if(old.includes(l+'::'))fail('Duplicate native trainer script label.');scripts.set(p,old+script);}
 d.object_events.push({type:'object',graphics_id:TRAINER_CLASS_CHOICES[e.class].gfx,x:e.x,y:e.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_'+e.facing.toUpperCase(),movement_range_x:0,movement_range_y:0,trainer_type:e.sight?'TRAINER_TYPE_NORMAL':'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:String(e.sight),script:l,flag:'0'});docs.set(p,d);
 if(!src.endsWith('\n\n'))src+='\n';const start=src.split('\n').length,r=nativeRecord(id,e,start);src+=r.source;hdr+=r.header;camp=camp.replace('#define PY_TRAINER_BASE 864','#define '+sym(id)+' '+id+'\n#define PY_TRAINER_BASE 864');
 }
 for(const [p,d]of docs)out.set(p,bytes(JSON.stringify(d,null,2)+'\n'));for(const [p,d]of scripts)out.set(p,bytes(d));out.set(PARTY,bytes(src));out.set(HEADER,bytes(hdr));out.set(CAMP,bytes(camp));return out;
}
export function queueSourceTrainerPlacement(s,f,engine,e){const entries=[...(s?.sourceTrainerPlacements?.entries||[]),structuredClone(e)],q={version:1,entries,bindings:binding(f,entries)};applySourceTrainerPlacements(f,f,engine,{sourceTrainerPlacements:q});return q;}
