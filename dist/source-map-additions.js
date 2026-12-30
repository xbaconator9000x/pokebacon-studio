// Generic native source event authoring: append reciprocal warps, non-combat
// Pokémon encounters, and edit bounded roaming on an existing object.
import{applySourceApricornPlan,validateApricornPlan}from'./source-apricorn.js';
import{applyNativeMapPlan,validateNativeMapPlan}from'./source-native-map-plan.js';
import{applySourceBerryPatch,validateSourceBerryPatch}from'./source-berry-patch.js';
import{sourceText,sourceBytes}from'./source-archive.js';
import{sourceMapView,sourceMapWalkingCatalogue,applySourceDirectionalWarpPair,applySourceGroundDecoration,applySourceInvisibleWarpGround,blockCollision,blockElevation,blockMetatile}from'./decomp-project.js';
const validName=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(x),nat=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const getJSON=(f,p)=>JSON.parse(sourceText(f.get(p)));
const mapPath=n=>'data/maps/'+n+'/map.json';
const modes=['MOVEMENT_TYPE_WANDER_AROUND','MOVEMENT_TYPE_WANDER_UP_AND_DOWN','MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT'];
// The generated script and species graphics identifier are engine-specific.
const code=(files,p)=>sourceText(files.get(p)).replace(/\/\*[^]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');
export function sourceMapAdditionsSupported(files,engine){
 try{
  if(!['pokeemerald','shiny'].includes(engine)||!files?.has('include/constants/species.h')||!files.has('data/event_scripts.s'))return false;
  const macros=code(files,'include/constants/event_objects.h'),events=code(files,'asm/macros/event.inc'),config=code(files,'include/config/overworld.h');
  const macro=(name,signature,body)=>new RegExp('^\\s*\\.macro[ \\t]+'+name+signature+'[ \\t]*\\r?\\n'+body+'\\s*\\.endm[ \\t]*$','m').test(events)&&[...events.matchAll(new RegExp('^\\s*\\.macro[ \\t]+'+name+'(?=[ \\t\\r\\n]|$)','gm'))].length===1;
  return /^\s*#define[ \t]+OBJ_EVENT_GFX_SPECIES\(name\)[ \t]+\(SPECIES_##name[ \t]*\+[ \t]*OBJ_EVENT_MON\)[ \t]*$/m.test(macros)
    &&/^\s*#define[ \t]+OW_POKEMON_OBJECT_EVENTS[ \t]+TRUE[ \t]*$/m.test(config)
    &&/^\s*#define[ \t]+CRY_MODE_NORMAL[ \t]+0[ \t]*$/m.test(code(files,'include/constants/sound.h'))
    &&macro('playmoncry','[ \\t]+species:req[ \\t]*,[ \\t]*mode:req','\\s*\\.byte\\s+SCR_OP_PLAYMONCRY\\s*\\.2byte\\s+\\\\species\\s*\\.2byte\\s+\\\\mode')
    &&macro('waitmoncry','','\\s*\\.byte\\s+SCR_OP_WAITMONCRY')
    &&/^\s*def_special\s+SetSeenMon[ \t]*$/m.test(code(files,'data/specials.inc'))
    &&/void SetSeenMon\(void\)\s*\{\s*GetSetPokedexFlag\(SpeciesToNationalPokedexNum\(gSpecialVar_0x8004\),\s*2\);\s*\}/.test(code(files,'src/field_specials.c'))
    &&/^\s*#define[ \t]+FLAG_SYS_POKEDEX_GET[ \t]+\S+/m.test(code(files,'include/constants/flags.h'))
    &&modes.every(m=>new RegExp('^\\s*#define[ \\t]+'+m+'[ \\t]+\\S+','m').test(code(files,'include/constants/event_object_movement.h')));
 }catch{return false;}
}
export function sourceMapAdditionsSpecies(files){const t=sourceText(files.get('include/constants/species.h'));return [...new Set([...t.matchAll(/^\s*#define\s+SPECIES_([A-Z0-9_]+)\s+/gm)].map(m=>m[1]))].filter(n=>files.has('graphics/pokemon/'+n.toLowerCase()+'/overworld.png')||files.has('graphics/pokemon/'+n.toLowerCase()+'/overworld.4bpp')).sort();}
export function validateSourceMapAdditions(s){const a=s.sourceMapAdditions;if(a===undefined)return;if(!a||a.version!==1||!['pairs','objects','roaming'].every(k=>Array.isArray(a[k])&&a[k].length<=64))throw Error('Invalid map additions.');
 if(a.apricorn!==undefined){validateApricornPlan(a.apricorn);if(a.nativePlans?.length)throw Error('Export and reimport the reviewed native map conversion before adding Apricorn trees.');}
 if(a.berries!==undefined&&(!Array.isArray(a.berries)||a.berries.length>1))throw Error('Only one reviewed native berry patch is supported.');for(const q of a.berries||[])validateSourceBerryPatch(q);
 if(a.nativePlans!==undefined&&(!Array.isArray(a.nativePlans)||a.nativePlans.length>1))throw Error('Only one reviewed native map conversion is supported.');for(const q of a.nativePlans||[])validateNativeMapPlan(q);
 const pt=p=>p&&validName(p.map)&&nat(p.x,0,511)&&nat(p.y,0,511);
 const ep=e=>e&&validName(e.map)&&nat(e.index,0,254)&&(e.matCap===undefined||nat(e.matCap,0,1023))&&(e.matCenter===undefined||nat(e.matCenter,0,1023)&&e.matCap!==undefined)&&(e.matSpan===undefined||e.matSpan===2&&e.matCenter!==undefined);
 if(a.directional!==undefined&&(!Array.isArray(a.directional)||a.directional.length>16||a.directional.some(p=>!ep(p?.east)||!ep(p?.west)||p.east.map===p.west.map)))throw Error('Invalid directional warp pair.');
 if(a.warpGround!==undefined&&(!Array.isArray(a.warpGround)||a.warpGround.length>16||a.warpGround.some(q=>!q||!validName(q.map)||!nat(q.index,0,254)||!nat(q.ground,0,1023))||new Set(a.warpGround.map(q=>q.map+':'+q.index)).size!==a.warpGround.length))throw Error('Invalid invisible warp ground.');
 if(a.decorations!==undefined&&(!Array.isArray(a.decorations)||a.decorations.length>64||a.decorations.some(q=>!pt(q)||!nat(q.ground,0,1023))||new Set(a.decorations.map(q=>q.map+':'+q.x+':'+q.y)).size!==a.decorations.length))throw Error('Invalid native ground decoration.');
 if(a.pairs.some(p=>!p||!pt(p.a)||!pt(p.b)||p.a.map===p.b.map)||a.objects.some(o=>!pt(o)||typeof o.species!=='string'||!/^[A-Z][A-Z0-9_]{0,95}$/.test(o.species)||!nat(o.rx,0,3)||!nat(o.ry,0,3)||!modes.includes(o.mode))||a.roaming.some(o=>!o||!validName(o.map)||!nat(o.index,0,254)||!nat(o.rx,0,3)||!nat(o.ry,0,3)||!modes.includes(o.mode)))throw Error('Invalid map addition fields.');
 if(new Set(a.roaming.map(o=>o.map+':'+o.index)).size!==a.roaming.length)throw Error('An NPC can only have one queued movement edit.');
}
const warpLabels=new Set(['MB_ANIMATED_DOOR','MB_NON_ANIMATED_DOOR','MB_SOUTH_ARROW_WARP','MB_NORTH_ARROW_WARP','MB_EAST_ARROW_WARP','MB_WEST_ARROW_WARP','MB_FRLG_WARP_DOOR','MB_WARP_DOOR','MB_DOOR']);
export function applySourceMapAdditions(files,engine,s){validateSourceMapAdditions(s);const a=s.sourceMapAdditions;if(!a||!a.pairs.length&&!a.objects.length&&!a.roaming.length&&!a.directional?.length&&!a.decorations?.length&&!a.warpGround?.length&&!a.berries?.length&&!a.nativePlans?.length&&!a.apricorn)return files;if(!sourceMapAdditionsSupported(files,engine))throw Error('This native engine has no reviewed seen-only source event capability.');
 for(const q of a.decorations||[])files=applySourceGroundDecoration(files,q);
 for(const q of a.warpGround||[])files=applySourceInvisibleWarpGround(files,q);
 for(const p of a.directional||[])files=applySourceDirectionalWarpPair(files,p);
 const out=new Map(files), maps=new Map(),scripts=new Map(), species=new Set(sourceMapAdditionsSpecies(files));
 const map=n=>{if(!maps.has(n)){const p=mapPath(n),j=getJSON(files,p),v=sourceMapView(files,n);if(v.owners.length!==1||j.shared_events_map||j.shared_scripts_map||j.object_events_no_include)throw Error('Shared map events/layout require explicit external review.');for(const k of ['object_events','warp_events','coord_events','bg_events'])if(!Array.isArray(j[k])||j[k].some(q=>!q||!nat(q.x,0,v.width-1)||!nat(q.y,0,v.height-1)))throw Error('Unsupported source event table: '+k);maps.set(n,{j,v,p});}return maps.get(n);};
 const cell=(m,x,y)=>{if(x<0||y<0||x>=m.v.width||y>=m.v.height)throw Error('Event coordinates outside map.');return m.v.blocks[y*m.v.width+x];};
 const occupied=(m,x,y,except=-1)=>m.j.object_events.some((q,i)=>i!==except&&q.x===x&&q.y===y)||['warp_events','coord_events','bg_events'].some(k=>m.j[k].some(q=>q.x===x&&q.y===y));
 const walk=(m,x,y,el,except=-1)=>{const b=cell(m,x,y);if(blockCollision(b)!==0||blockElevation(b)!==el||occupied(m,x,y,except))throw Error(`Roaming position (${x}, ${y}) is blocked, occupied or on the wrong elevation.`);};
 const checkRange=(m,x,y,el,mode,rx,ry,except=-1)=>{if(mode==='MOVEMENT_TYPE_WANDER_UP_AND_DOWN'&&rx!==0||mode==='MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT'&&ry!==0||rx+ry===0)throw Error('Choose a nonzero range matching the movement direction.');for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++)walk(m,x+dx,y+dy,el,except);};
 const scriptPaths=n=>{const include=code(files,'data/event_scripts.s');const p=['data/maps/'+n+'/scripts.inc','data/pikayellow/maps/'+n+'/scripts.inc'].filter(p=>files.has(p)&&include.split(/\r?\n/).some(l=>l.trim()==='.include "'+p+'"'));if(!p.length)throw Error('Map script include could not be verified.');return p;};
 for(const p of a.pairs){const ends=[p.a,p.b].map(q=>{const m=map(q.map),b=cell(m,q.x,q.y),attr=sourceMapWalkingCatalogue(files,q.map).get(blockMetatile(b));if(!attr||!warpLabels.has(attr.label)||occupied(m,q.x,q.y)||m.j.warp_events.length>=254)throw Error('Choose a free, verified native door or arrow-warp metatile: '+q.map+' '+q.x+','+q.y+' '+(attr?.label||'unknown'));return {...q,m,b,index:m.j.warp_events.length};});for(let i=0;i<2;i++){const q=ends[i],r=ends[1-i];q.m.j.warp_events.push({x:q.x,y:q.y,elevation:blockElevation(q.b),dest_map:r.m.j.id,dest_warp_id:String(r.index)});}}
 for(const o of a.roaming){const m=map(o.map),r=m.j.object_events[o.index];if(!r||!nat(r.x,0,m.v.width-1)||!nat(r.y,0,m.v.height-1)||!nat(r.elevation,0,15)||r.trainer_type!=='TRAINER_TYPE_NONE')throw Error('Choose an existing non-trainer object.');checkRange(m,r.x,r.y,r.elevation,o.mode,o.rx,o.ry,o.index);Object.assign(r,{movement_type:o.mode,movement_range_x:o.rx,movement_range_y:o.ry});}
 const cap=Number(/^\s*#define\s+OBJECT_EVENT_TEMPLATES_COUNT\s+(\d+)/m.exec(sourceText(files.get('include/constants/global.h')))?.[1]);if(a.objects.length&&!nat(cap,1,254))throw Error('Native object capacity unknown.');
 for(const o of a.objects){const m=map(o.map),el=blockElevation(cell(m,o.x,o.y));if(!species.has(o.species)||!nat(el,1,15)||m.j.object_events.length>=cap)throw Error('Species overworld artwork, elevation or native capacity unavailable.');checkRange(m,o.x,o.y,el,o.mode,o.rx,o.ry);const label='PBMapMon_'+o.map+'_'+m.j.object_events.length;const block=`\n${label}::\n\tlock\n\tfaceplayer\n\tplaymoncry SPECIES_${o.species}, CRY_MODE_NORMAL\n\tgoto_if_unset FLAG_SYS_POKEDEX_GET, ${label}_Done\n\tsetvar VAR_0x8004, SPECIES_${o.species}\n\tspecial SetSeenMon\n${label}_Done::\n\twaitmoncry\n\trelease\n\tend\n`;for(const p of scriptPaths(o.map)){const before=scripts.get(p)||sourceText(files.get(p));if(before.includes(label+'::'))throw Error('Script label already exists.');scripts.set(p,before+block);}
 m.j.object_events.push({type:'object',graphics_id:'OBJ_EVENT_GFX_SPECIES('+o.species+')',x:o.x,y:o.y,elevation:el,movement_type:o.mode,movement_range_x:o.rx,movement_range_y:o.ry,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:label,flag:'0'});}
 for(const m of maps.values())out.set(m.p,sourceBytes(JSON.stringify(m.j,null,2)+'\n'));for(const[p,v]of scripts)out.set(p,sourceBytes(v));const berry=a.berries?.length?applySourceBerryPatch(out,a.berries[0]):out;const native=a.nativePlans?.length?applyNativeMapPlan(berry,a.nativePlans[0]):berry;return a.apricorn?applySourceApricornPlan(native,engine,a.apricorn):native;
}
