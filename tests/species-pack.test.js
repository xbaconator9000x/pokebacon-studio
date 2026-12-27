import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {newProject,validateProject} from '../dist/model.js';
import {planSave,assembleSavedProject,savedProjectKeys} from '../dist/project-store.js';
import {makeZip} from '../dist/zip.js';
import {formRecord,formSpriteEdits} from '../dist/creature-model.js';
import{SPECIES_PACK_FORMAT,parseSpeciesPack,readSpeciesPackFile,reviewSpeciesPack,applySpeciesPack,exportSpeciesPack,exportSpeciesPackZip,speciesPackJSON,speciesFramePNG,updatePortableSpecies,portableSpeciesCopy,normalizeNewSpeciesKey,suggestNewSpeciesKey,reviewNewSpeciesKey}from '../dist/species-pack.js';
const pack=species=>({format:SPECIES_PACK_FORMAT,version:1,species});
const pal=['#000000','#ffffff','#297bf8','#ffcc00'],shiny=['#000000','#ffffff','#f82b97','#eebb00'];
const art=(w,h,n)=>({width:w,height:h,normal:pal,shiny,frames:Array.from({length:n},(_,i)=>Array.from({length:w*h},(_,n)=>n===w+i?2:n===i?1:0))});
const data={key:'gondara:example',name:'Example',kind:'new',types:['water','poison'],stats:{hp:45,attack:50,defense:50,speed:60,specialAttack:55,specialDefense:50},abilities:{primary:'Torrent',secondary:null,hidden:'Swift Swim'},abilityDesigns:[{key:'gondara:audacity',name:'Audacity',description:'A fictional design-only rule.',rules:[{when:'move used',condition:'sound based',target:'self',effect:'change type to user type'}]}],learnsets:{levelUp:[{level:0,move:'Water Gun'},{level:5,move:'Tackle'}],tm:['Toxic'],hm:['Surf'],tutor:['Icy Wind'],egg:['Growl']},evolutions:[{method:'level',target:'gondara:example-evo',level:16}],breeding:{eggGroups:['Field','Water 1'],genderRatio:12.5,eggCycles:20},dex:{category:'Demo',entry:'A fictional proof only.',heightDm:4,weightHg:65,regionalNumber:1},catchRate:45,baseExperience:50,friendship:70,growthRate:'medium-slow',evYield:{speed:1},heldItems:[],art:{front:art(64,64,1),back:art(64,64,1),icon:art(32,32,2),follower:art(32,32,6)}};
const evo={...data,key:'gondara:example-evo',name:'Example Evo',kind:'evolution',parent:data.key,evolutions:[],stats:{...data.stats,attack:75}};
const file=(b,name='species.zip')=>({name,size:b.size,text:()=>b.text(),arrayBuffer:()=>b.arrayBuffer()});
// Decode the exact indexed PNGs emitted by the production exporter. Browser
// acceptance also exercises browserDecodeSpeciesPNG with the real canvas.
function decodeIndexedPNG(bytes,w,h){
 const b=Buffer.from(bytes);let at=8,colors,alpha=Buffer.from([0]),parts=[];
 while(at<b.length){let size=b.readUInt32BE(at),type=b.subarray(at+4,at+8).toString();let body=b.subarray(at+8,at+8+size);if(type==='PLTE')colors=body;if(type==='tRNS')alpha=body;if(type==='IDAT')parts.push(body);at+=12+size;}
 const raw=inflateSync(Buffer.concat(parts)),out=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=raw[y*(w+1)+x+1],i=(y*w+x)*4;out.set([colors[n*3],colors[n*3+1],colors[n*3+2],alpha[n]??255],i);}return out;
}
test('single and whole line JSON imports preserve every semantic field and editable pixel, no native bindings',()=>{
 const p=newProject('Portable line'),normalized=parseSpeciesPack(JSON.stringify(pack([data,evo])));
 const before=JSON.stringify(p);const r=reviewSpeciesPack(p,normalized);assert.deepEqual(r.rows.map(x=>x.status),['add','add']);assert.ok(r.rows.every(x=>!x.unresolved.length));assert.equal(JSON.stringify(p),before);
 assert.deepEqual(applySpeciesPack(p,normalized),{added:2,replaced:0,skipped:0});
 const groups=p.spriteStudio.groups;assert.equal(groups.length,2);assert.equal(groups[0].creature,undefined);assert.equal(p.romEdits,undefined);
 assert.deepEqual(exportSpeciesPack(groups),normalized);assert.throws(()=>formRecord(groups[0],1000),/source adapter/);assert.throws(()=>formSpriteEdits(p,[{groupId:groups[0].id}],()=>null),/cannot be compiled/);
 const reopened=validateProject(JSON.parse(JSON.stringify(p)),[]);assert.equal(speciesPackJSON(exportSpeciesPack(reopened.spriteStudio.groups)),speciesPackJSON(normalized));
 const saved=planSave(reopened);const byId=new Map(saved.parts.map(k=>[k.id,k.value])),cold=assembleSavedProject(saved.header,savedProjectKeys(saved.header).map(k=>byId.get(k)));assert.deepEqual(exportSpeciesPack(cold.spriteStudio.groups),normalized);
});
test('review replacement with explicit opt-in; preserve UUID, skip default, protect existing layers',()=>{
 const p=newProject('Review');applySpeciesPack(p,pack([data]));const id=p.spriteStudio.groups[0].id,prior=JSON.stringify(p);
 assert.equal(reviewSpeciesPack(p,pack([data])).rows[0].status,'same');
 const change={...data,stats:{...data.stats,hp:100}};
 assert.equal(reviewSpeciesPack(p,pack([change])).rows[0].status,'replace');
 assert.deepEqual(applySpeciesPack(p,pack([change])),{added:0,replaced:0,skipped:1});assert.equal(JSON.stringify(p),prior);
 assert.deepEqual(applySpeciesPack(p,pack([change]),{replace:true}),{added:0,replaced:1,skipped:0});assert.equal(p.spriteStudio.groups[0].id,id);
 p.spriteStudio.drafts['custom:'+id+':front:0']={width:64,height:64,layers:[{name:'Base',pixels:[...p.spriteStudio.groups[0].views.front.frames[0]]}]};
 const current=JSON.stringify(p);assert.equal(reviewSpeciesPack(p,pack([data])).rows[0].status,'blocked');assert.throws(()=>applySpeciesPack(p,pack([data]),{replace:true}),/blocked/);assert.equal(JSON.stringify(p),current);
 assert.deepEqual(applySpeciesPack(p,pack([data,evo])),{added:1,replaced:0,skipped:1});
});
test('missing fields and external species references are explicit and survive export',()=>{
 const p=newProject('Partial');let partial={key:'gondara:pending',name:'Pending',kind:'regional',parent:'pokemon:pikachu',learnsets:{egg:[]},art:{}};
 const r=reviewSpeciesPack(p,pack([partial])).rows[0];assert.ok(r.missing.includes('stats'));assert.ok(r.unsupported.includes('Native species ID and Pokédex allocation'));assert.ok(r.missing.includes('front art frames'));assert.deepEqual(r.unresolved,['pokemon:pikachu']);
 applySpeciesPack(p,pack([partial]));const g=p.spriteStudio.groups[0];assert.deepEqual(exportSpeciesPack([g]).species[0],parseSpeciesPack(JSON.stringify(pack([partial]))).species[0]);
 assert.throws(()=>updatePortableSpecies(p,g.id,{...partial,key:'gondara:changed',art:undefined}),/unsupported field|stable/);
 const{art,...meta}=partial;updatePortableSpecies(p,g.id,{...meta,name:'Changed'});assert.equal(g.name,'Changed');assert.equal(g.portableSpecies.key,'gondara:pending');
 const copy=portableSpeciesCopy(g);assert.notEqual(copy.portableSpecies.key,g.portableSpecies.key);assert.notEqual(copy.id,g.id);
});
test('malformed, ambiguous, unsafe numeric and damaged colour/pixels fail atomically',()=>{
 const p=newProject('Atomic'),before=JSON.stringify(p);
 for(const bad of [pack([data,data]),pack([{...data,key:'__proto__'}]),pack([{...data,abilities:{primary:13}}]),pack([{...data,learnsets:{hm:['13']}}]),pack([{...data,stats:{hp:0}}]),pack([{...data,learnsets:{tutor:[{id:1}]}}]),pack([{...data,art:{front:{...data.art.front,frames:[[16]]}}}]),pack([{...data,sourceId:1}]),pack([{...data,art:{front:{...data.art.front,normal:pal.concat(Array(13).fill('#ffffff'))}}}])]){
  assert.throws(()=>applySpeciesPack(p,bad));assert.equal(JSON.stringify(p),before);
 }
 const bad=JSON.parse(JSON.stringify(p));applySpeciesPack(bad,pack([data]));bad.spriteStudio.groups[0].creature={};assert.throws(()=>validateProject(bad,[]),/Portable Pokémon/);
});
test('ZIP exports separate normal/shiny PNG frames while preserving duplicate palette indices and all data',async()=>{
 const duplicate={...data,key:'gondara:duplicate-palette',art:{front:{...art(8,8,1),normal:['#000000','#ffffff','#ffffff','#297bf8'],frames:[Array.from({length:64},(_,i)=>i%4)]}}};
 const p=pack([data,evo,duplicate]),normalized=parseSpeciesPack(JSON.stringify(p)),zip=exportSpeciesPackZip(p);
 assert.equal(zip.type,'application/zip');assert.deepEqual(await readSpeciesPackFile(file(zip),{decodePNG:decodeIndexedPNG}),normalized);
});
test('external transparent PNG file references establish exact palette and reject wrong geometry, missing files, and unmatched shiny',async()=>{
 const v={...art(8,8,1),normal:['#000000','#ffffff','#297bf8','#ffcc00'],shiny:['#000000','#ffffff','#f82b97','#eebb00']};
 const normal=speciesFramePNG(v,0),shinyPNG=speciesFramePNG(v,0,'shiny');const manifest=pack([{key:'gondara:png-test',name:'PNG',art:{front:{width:8,height:8,frames:['sprites/f.png'],shinyFrames:['sprites/s.png']}}}]);
 const entries=[['pokemon.json',JSON.stringify(manifest)],['sprites/f.png',normal],['sprites/s.png',shinyPNG]];
 const got=await readSpeciesPackFile(file(makeZip(entries)),{decodePNG:decodeIndexedPNG});
 assert.equal(got.species[0].art.front.normal[1],'#ffffff');assert.equal(got.species[0].art.front.normal[2],'#297bf8');assert.equal(got.species[0].art.front.shiny[2],'#f82b97');assert.deepEqual(got.species[0].art.front.frames,v.frames);
 for(const e of [entries.slice(0,2),[...entries,['../escape.png',normal]],[...entries,['sprites/unused.png',normal]],[...entries,['sprites/f.png',normal]],[...entries,['native.gba',normal]],[[entries[0][0],JSON.stringify(pack([{...manifest.species[0],art:{front:{...manifest.species[0].art.front,width:16}}}]))],...entries.slice(1)]])await assert.rejects(readSpeciesPackFile(file(makeZip(e)),{decodePNG:decodeIndexedPNG}));
 await assert.rejects(readSpeciesPackFile(file(makeZip(entries)),{decodePNG:(b,w,h)=>{const a=decodeIndexedPNG(b,w,h);a[3]=128;return a;}}),/partial transparency/);
});
test('native compile refuses an imported design with a source sprite binding and visibly lists omitted drafts',async()=>{
 const {nativeSpeciesDraftWarning,validatePortableSpeciesProject}=await import('../dist/species-pack.js');
 const {prepareSourceExport}=await import('../dist/gba-source-project.js');
 const {buildRom}=await import('../dist/rom-writer.js');
 const p=newProject('Guarded draft');assert.equal(nativeSpeciesDraftWarning(p),'');
 applySpeciesPack(p,pack([data,evo]));assert.match(nativeSpeciesDraftWarning(p),/2 portable Pokémon designs remain.*not appear/);
 const groupId=p.spriteStudio.groups[0].id;
 const settings={version:1,engine:'pokeemerald',archiveId:'source-'+'0'.repeat(64),name:'test',features:{},sprites:[{path:'graphics/pokemon/example/front.png',groupId,role:'front',shiny:false}],music:[]};
 p.sourceEngine=settings;
 assert.throws(()=>validatePortableSpeciesProject(p),/cannot hold native ROM bindings/);
 // Both real compiler entry points refuse before reading target bytes.
 await assert.rejects(buildRom(p,null),/cannot hold native ROM bindings/);
 assert.throws(()=>prepareSourceExport(new Map(),settings,p),/cannot hold native ROM bindings/);
});

test('explicit custom ability references survive project backup and ZIP without an Ability Maker library',async()=>{
 const p=newProject('Custom ability portable backup'), authored=structuredClone(data);
 authored.abilities.hidden={custom:authored.abilityDesigns[0].key};
 const expected=parseSpeciesPack(JSON.stringify(pack([authored]))).species[0];
 const zip=exportSpeciesPackZip(pack([authored])), restored=await readSpeciesPackFile(file(zip),{decodePNG:decodeIndexedPNG});
 assert.deepEqual(restored.species[0].abilities,expected.abilities);
 assert.deepEqual(restored.species[0].abilityDesigns,expected.abilityDesigns);
 applySpeciesPack(p,restored);
 const reopened=validateProject(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(exportSpeciesPack(reopened.spriteStudio.groups).species[0].abilities,expected.abilities);
 const bad=structuredClone(authored);bad.abilities.hidden={custom:'another:missing'};
 assert.throws(()=>parseSpeciesPack(JSON.stringify(pack([bad]))),/recipe not embedded/);
 bad.abilities.hidden={custom:authored.abilityDesigns[0].key,nativeId:320};
 assert.throws(()=>parseSpeciesPack(JSON.stringify(pack([bad]))),/invalid or unsupported field/);
});

test('ordinary group registers in place with exact artwork draft keys and semantic creature data',async()=>{
 const {makeSpriteGroup}=await import('../dist/sprite-workbench.js');
 const {reviewGroupPromotion,promoteSpriteGroup}=await import('../dist/species-pack.js');
 const p=newProject('Group first'),g=makeSpriteGroup('Example'),other=makeSpriteGroup('Other');
 g.creature.types=[12,4];g.creature.stats=[51,42,43,44,45,46];g.creature.abilities=[13,0,0];g.creature.learnset=[{level:5,move:33}];
 g.views.front.frames[0][15]=2;g.views.front.normal=g.normal.slice();g.views.front.shiny=g.shiny.slice();
 const key='custom:'+g.id+':front:0',draft={width:64,height:64,layers:[{name:'Base',pixels:g.views.front.frames[0].slice()},{name:'Detail',pixels:Array(4096).fill(0),visible:false}]};
 p.spriteStudio={version:1,groups:[g,other],palettes:[],drafts:{[key]:draft}};
 const original=structuredClone(p),input={key:'test:example',abilityNames:{13:'Torrent'},moveNames:{33:'Tackle'},shinyConfirmed:true};
 const r=reviewGroupPromotion(p,g.id,input);assert.deepEqual(p,original);assert.ok(r.report.missing.includes('breeding'));assert.deepEqual(r.next.views,g.views);
 const result=promoteSpriteGroup(p,g.id,input);assert.equal(result.group.id,g.id);assert.equal(p.spriteStudio.groups.length,2);assert.deepEqual(p.spriteStudio.groups[1],other);
 assert.deepEqual(p.spriteStudio.drafts,original.spriteStudio.drafts);assert.deepEqual(result.group.legacyCreature,g.creature);assert.equal(result.group.creature,undefined);
 const pack=exportSpeciesPack([result.group]);assert.deepEqual(pack.species[0].types,['water','poison']);assert.equal(pack.species[0].abilities.primary,'Torrent');assert.equal(pack.species[0].learnsets.levelUp[0].move,'Tackle');
 assert.deepEqual(pack.species[0].art.front.frames,g.views.front.frames);assert.deepEqual(pack.species[0].art.front.shiny,g.views.front.shiny);
 const reopened=validateProject(JSON.parse(JSON.stringify(p)),[]);assert.deepEqual(exportSpeciesPack([reopened.spriteStudio.groups[0]]),pack);assert.deepEqual(reopened.spriteStudio.drafts,p.spriteStudio.drafts);
 assert.throws(()=>promoteSpriteGroup(p,other.id,input),/already in use/);
});
test('promotion fails without resolving numeric references or with existing native form/source bindings',async()=>{
 const{makeSpriteGroup}=await import('../dist/sprite-workbench.js');const{promoteSpriteGroup}=await import('../dist/species-pack.js');
 const p=newProject('Refusals'),g=makeSpriteGroup('Guard');p.spriteStudio={version:1,groups:[g],palettes:[],drafts:{}};g.creature.abilities=[13,0,0];
 const prior=JSON.stringify(p);assert.throws(()=>promoteSpriteGroup(p,g.id,{key:'test:guard'}),/ability name/);assert.equal(JSON.stringify(p),prior);
 g.creature.abilities=[0,0,0];g.creature.category='regional';assert.throws(()=>promoteSpriteGroup(p,g.id,{key:'test:guard'}),/native form/);
 g.creature.category='new';g.source={hash:'0'.repeat(64)};assert.throws(()=>promoteSpriteGroup(p,g.id,{key:'test:guard'}),/native source/);delete g.source;
 p.romEdits={a:{forms:[{groupId:g.id}]}};assert.throws(()=>promoteSpriteGroup(p,g.id,{key:'test:guard'}),/native source/);
});

test('new stable key authoring accepts capitals and whitespace, suggests safe editable IDs, preserves strict package identities',()=>{
 const p=newProject('Gondara');assert.equal(suggestNewSpeciesKey('Gondara','Platy'),'gondara:platy');assert.equal(suggestNewSpeciesKey(' Pokémon Region! ','Évo ♀'),'pokemon-region:evo');assert.equal(normalizeNewSpeciesKey(' Gondara : Platy Pup '),'gondara:platy-pup');assert.equal(normalizeNewSpeciesKey('Gondara:Platy'),'gondara:platy');assert.throws(()=>normalizeNewSpeciesKey('gondara:platy:extra'),/project:species/);assert.throws(()=>normalizeNewSpeciesKey('gondara:platy!'),/letters, numbers/);
 applySpeciesPack(p,pack([{key:'gondara:platy',name:'Platy',art:{}}]));const before=JSON.stringify(p);assert.throws(()=>reviewNewSpeciesKey(p,'Gondara:Platy'),/already in use/);assert.equal(JSON.stringify(p),before);assert.throws(()=>parseSpeciesPack(JSON.stringify(pack([{key:'Gondara:Platy',name:'Platy',art:{}}]))),/stable species key/);
 const g=p.spriteStudio.groups[0];updatePortableSpecies(p,g.id,{...g.portableSpecies,name:'Platy Pup'});assert.equal(g.portableSpecies.key,'gondara:platy');assert.throws(()=>updatePortableSpecies(p,g.id,{...g.portableSpecies,key:'gondara:platy-pup'}),/cannot be changed/);
});
