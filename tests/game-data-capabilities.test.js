import test from 'node:test';
import assert from 'node:assert/strict';
import { syntheticROM } from '../scripts/synthetic-map-rom.mjs';
import { GbaMaps } from '../dist/rom.js';
import { encodedText } from '../dist/item-maker.js';
import { gameContext } from '../dist/game-runtime.js';
import { applyGameDataEdits } from '../dist/game-data.js';
import { gameWorkshop } from '../dist/game-ui.js';
import { RomOutput, buildRom } from '../dist/rom-writer.js';
import { discoverItemTable } from '../dist/rom-items.js';
import { newProject, snapshot, restore } from '../dist/model.js';
import { editsFor, validateGameEdits, movePlanWarning } from '../dist/game-edits.js';

const BASE = 0x08000000;
function fixture({stride=268, learnMoves=true, itemOnly=false, pointerItems=true}={}) {
  const bytes = new Uint8Array(0x60000);
  bytes.set(syntheticROM());
  const view = new DataView(bytes.buffer), u16=(at,n)=>view.setUint16(at,n,true), u32=(at,n)=>view.setUint32(at,n,true), ptr=(at,n)=>u32(at,BASE+n);
  const items=0x21000, name=0x25000, description=0x25100;
  ptr(456,items);
  bytes.set(encodedText('Item'),name);
  bytes.set(encodedText('Original description.'),description);
  for(let id=0;id<300;id++){
    const at=items+44*id;
    if(pointerItems){
      u32(at,100000);
      ptr(at+12,description);
      ptr(at+20,name);
      ptr(at+36,0x25200);
      ptr(at+40,0x25300);
    }else{
      bytes.set(encodedText('Item'),at);
      u16(at+14,id);
      u16(at+16,500);
      ptr(at+20,description);
      bytes[at+26]=1;
    }
  }
  if(itemOnly)return bytes;
  const species=0x28000;
  const names=['','Bulbasaur','Ivysaur','Venusaur','Testmon'];
  const stats=[[],[45,49,49,45,65,65],[60,62,63,60,80,80],[80,82,83,80,100,100],[30,40,40,40,40,40]];
  for(let id=1;id<names.length;id++){
    const at=species+id*stride;
    bytes.set(stats[id],at);
    bytes[at+8]=45;
    bytes.set(encodedText(names[id]),stride===268?at+44:0x29000+id*12);
  }
  if(stride===268){
    ptr(species+stride+152,0x2a000);
    u16(0x2a000,1);
    u16(0x2a002,3);
    u16(0x2a004,65535);
  }
  if(learnMoves){
    const anchor={
      1:['Pound',40,100,35],2:['Karate Chop',50,100,25],4:['Comet Punch',18,85,15],
      5:['Mega Punch',80,85,20],6:['Pay Day',40,100,20]
    };
    for(let id=1;id<10;id++){
      const at=0x2b000+id*68, string=0x2c000+id*24;
      const [title,power,accuracy,pp]=anchor[id]||['Test Move',60,85,15];
      bytes.set(encodedText(title),string);
      ptr(at,string);
      bytes.set([power,accuracy,pp],at+8);
    }
  }else if(stride===268){
    // A recognised record layout is not enough if there are no verified move IDs.
    u16(0x2a000,65535);
  }
  const wild=0x30000, group=0x31000, slots=0x32000;
  ptr(0x2f000,wild);
  for(let map=0;map<20;map++){
    bytes[wild+map*20+1]=map;
    ptr(wild+map*20+4,group);
  }
  bytes.fill(255,wild+400,wild+402);
  bytes[group]=20;
  ptr(group+4,slots);
  for(let i=0;i<12;i++){
    bytes.set([3,5],slots+i*4);
    u16(slots+i*4+2,1);
  }
  return bytes;
}

async function context(options) {
  const reader=await new GbaMaps(fixture(options),'Synthetic game data').discover();
  return gameContext(reader);
}

test('verified native items coexist with wild and per-species learnset edits in compiled output',async()=>{
  const c=await context(), {reader,profile,data}=c, source=reader.bytes.slice();
  assert.deepEqual(c.issues.map(i=>i.feature).filter(f=>f.startsWith('Game')), []);
  assert.equal(profile.itemTable.format,'pointer-name');
  assert.equal(profile.capabilities.encounters,true);
  assert.equal(profile.learnsets,null);
  assert.equal(profile.speciesLayout.learnsetPtr,152);
  assert.equal(data.moves[1].name,'Pound');
  assert.deepEqual(data.species[1].learnset,[{move:1,level:3}]);
  const wild=structuredClone(data.encounters.find(r=>r.key==='0.0').groups.land);
  wild.rate=33;
  wild.slots[0].species=2;
  const learnset=[{level:0,move:2},{level:5,move:1}];
  const project=newProject('Mixed game data');
  project.maps=[];
  Object.assign(editsFor(project,c.hash,true),{species:{1:{learnset}},items:{1:{name:'New Item',price:234567}},encounters:{'0.0':{land:wild}}});
  const built=await buildRom(project,reader,{sourceId:c.hash,renderMap(){throw Error('No maps are being changed.');}});
  for(const entry of ['Species 1','Item 1','Encounters 0.0'])assert.ok(built.dataReports.includes(entry),entry);
  assert.equal(built.romIntegrity.unchangedOutsideDeclaredWrites,true);
  assert.deepEqual(reader.bytes,source);
  const after=await gameContext(await new GbaMaps(built.bytes,'Reopened synthetic export').discover());
  assert.deepEqual(after.data.species[1].learnset,learnset);
  assert.deepEqual(after.data.encounters.find(r=>r.key==='0.0').groups.land,wild);
  assert.equal(after.data.encounters.find(r=>r.key==='0.1').groups.land.rate,20);
  assert.equal(after.data.items[1].name,'New Item');
  assert.equal(after.data.items[1].price,234567);
  assert.equal(after.data.items[1].descriptionAddress,data.items[1].descriptionAddress);
  assert.equal(after.data.items[2].price,100000);
});

test('verified item-only runtime still allows items and refuses unsupported game writes',async()=>{
  const c=await context({itemOnly:true,pointerItems:false}), source=c.reader.bytes;
  assert.equal(c.profile.capabilities.species,false);
  assert.equal(c.profile.itemTable.format,'classic');
  const out=new RomOutput(source);
  assert.deepEqual(applyGameDataEdits(source,c.profile,{items:{1:{price:700,holdEffect:3}}},out),['Item 1']);
  const after=await gameContext(new GbaMaps(out.bytes));
  assert.equal(after.data.items[1].price,700);
  assert.equal(after.data.items[1].holdEffect,3);
  for(const extra of [{species:{1:{name:'No'}}},{encounters:{'0.0':{land:null}}},{dexOrder:[1]}]){
    const refused=new RomOutput(source);
    assert.throws(()=>applyGameDataEdits(source,c.profile,{items:{1:{price:700}},...extra},refused),/Only the verified item table/);
    assert.equal(refused.writes.length,0);
  }
});

test('copied or foreign profiles and foreign attached tables are not trusted',async()=>{
  const c=await context(), fallback=await context({itemOnly:true});
  const items={items:{1:{price:500}}};
  for(const p of [c.profile,fallback.profile]){
    const c2=p===c.profile?c:fallback, src=c2.reader.bytes, out=new RomOutput(src);
    assert.throws(()=>applyGameDataEdits(src,{...p},items,out),/opened ROM/);
    assert.throws(()=>applyGameDataEdits(src.slice(),p,items,out),/opened ROM/);
    assert.equal(out.writes.length,0);
  }
  const native=c.profile.itemTable;
  try{
    c.profile.itemTable=discoverItemTable(fallback.reader);
    const out=new RomOutput(c.reader.bytes);
    assert.throws(()=>applyGameDataEdits(c.reader.bytes,c.profile,{...items,species:{1:{stats:[1,2,3,4,5,6]}}},out),/ROM’s item table/);
    assert.equal(out.writes.length,0);
  }finally{c.profile.itemTable=native;}
});

test('Pokémon edit opens level-up moves with an inline table and hides the action without a supported table or moves',async()=>{
  const enabled=await context(), unsupported=await context({stride:48}), noMoves=await context({learnMoves:false});
  assert.equal(unsupported.profile.capabilities.species,true);
  assert.equal(unsupported.profile.speciesLayout.learnsetPtr,undefined);
  assert.equal(noMoves.profile.moveCount,0);
  const old=globalThis.document;
  const elements=new Map(), select=s=>{if(!elements.has(s))elements.set(s,{classList:{add(){}},addEventListener(){}});return elements.get(s);};
  globalThis.document={
    querySelector:select,getElementById:id=>elements.get('#'+id),
    createElement:()=>({dataset:{}}),body:{append:el=>elements.set('#'+el.id,el)},
    querySelectorAll:selector=>selector==='[data-learn-row]'?[{dataset:{learnRow:0}}]:[],addEventListener(){}
  };
  let title, submit;
  const project=newProject('Learnset UI');
  try{
    const ui=gameWorkshop({project:()=>project,esc:String,modal(t,markup,save){title=t;submit=save;},change:fn=>fn(),refresh(){},toast(){}});
    for(const [c,disabled] of [[enabled,false],[unsupported,true],[noMoves,true]]){
      elements.clear();
      ui.state.context=c;
      ui.editSpecies(1);
      assert.match(select('#monBaseRadar').innerHTML,/class="ps-radar"/);
      assert.equal(select('#monLearnset').disabled,disabled);
      if(!disabled){
        select('#monLearnset').onclick();
        assert.match(title,/^Level-up moves · Bulbasaur$/i);
        assert.match(select('#learnRows').innerHTML,/Pound/i);
        assert.match(select('#learnRows').innerHTML,/min="0"/);
        select('#learnLevel0').value='5';
        select('#learnMove0').value='Karate Chop (#2)';
        submit();
        assert.deepEqual(editsFor(project,c.hash).species[1].learnset,[{level:5,move:2}]);
      }
    }
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

test('planned move rule rows survive a project reopen and never change a native export',async()=>{
 const c=await context(),project=newProject('Move designs');project.maps=[];
 const e=editsFor(project,c.hash,true);e.moves={1:{power:75}};
 const compile=(p)=>buildRom(p,c.reader,{sourceId:c.hash,renderMap(){throw Error('No maps changed.');}});
 const baseline=await compile(project);
 const planned=[{trigger:0,condition:1,percent:40,action:0},{trigger:1,condition:0,action:2}];
 e.movePlans={1:structuredClone(planned)};
 const reopened=newProject('New tab');restore(reopened,snapshot(project));validateGameEdits(reopened);
 assert.deepEqual(editsFor(reopened,c.hash).movePlans[1],planned);
 assert.equal(movePlanWarning(reopened,'b'.repeat(64)),'');
 const out=await compile(reopened);
 assert.deepEqual(out.bytes,baseline.bytes);
 assert.deepEqual(out.dataReports,baseline.dataReports);
 assert.ok(out.warnings.some(x=>x.includes('2 planned move effects')&&x.includes('not be included in the ROM')));
 for(const bad of [{trigger:9,condition:0,action:2},{trigger:0,condition:1,action:2,percent:0},{trigger:0,condition:0,action:9},{trigger:0,condition:0,action:2,enabled:true}]){
  editsFor(reopened,c.hash).movePlans[1]=[bad];assert.throws(()=>validateGameEdits(reopened),/planned rule|percentage/);
 }
});
