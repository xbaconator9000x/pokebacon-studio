import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GbaMaps} from '../dist/rom.js';
import {gameContext} from '../dist/game-runtime.js';
import {gameWorkshop} from '../dist/game-ui.js';
import {buildRom} from '../dist/rom-writer.js';
import {newProject} from '../dist/model.js';
import {readGameData} from '../dist/game-data.js';
import {editsFor} from '../dist/game-edits.js';

test('Heart & Soul templates copy verified move settings and preserve all other native bits', {skip:!process.env.PB_HNS206_ROM}, async()=>{
 const source=new Uint8Array(await readFile(process.env.PB_HNS206_ROM)),reader=await new GbaMaps(source,'Heart & Soul 2.0.6').discover();
 const c=await gameContext(reader);
 assert.equal(c.hash,'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191');
 const fields=['type','power','accuracy','pp'],p=c.profile,L=p.moveLayout;
 assert.deepEqual(Object.keys(L.fields).sort(),[...fields,"category","contact"].sort());
 const target=c.data.moves[33],donor=c.data.moves[85];
 assert.ok(target.name.match(/tackle/i)&&donor.name.match(/thunderbolt/i),[target.name,donor.name].join(', '));
 const project=newProject('Heart & Soul move template');project.maps=[];
 const old=globalThis.document,elements=new Map();
 const by=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id);};
 globalThis.document={querySelector:s=>by(s.slice(1)),getElementById:id=>elements.get(id),createElement:()=>({dataset:{}}),body:{append(el){elements.set(el.id,el);}},addEventListener(){}};
 let submit;
 try{
  const ui=gameWorkshop({esc:String,project:()=>project,modal(_title,html,save){
   assert.match(html,/Copy move settings/);assert.doesNotMatch(html,/Copy battle behaviour only|Built-in battle behaviour/);
   submit=save;
  },change:fn=>fn(),refresh(){},toast(){}});
  ui.state.context=c;ui.editMove(33);
  by('moveName').value=target.name;
  by('moveDamageCategory').value=String(target.category);
  by('movePackedContact').checked=!!target.contact;
  by('moveTemplate').value=donor.name+' (#85)';
  by('copyMoveTemplate').onclick();
  assert.match(by('moveTemplateStatus').textContent,/Save to apply/);
  assert.equal(project.romEdits,undefined);
  submit();
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
 const cold=JSON.parse(JSON.stringify(project)),patch=editsFor(cold,c.hash).moves[33];
 assert.deepEqual(patch,Object.fromEntries(fields.map(k=>[k,donor[k]])));
 const {bytes}=await buildRom(cold,reader,{sourceId:c.hash,renderMap(){assert.fail('No map should change');}});
 const dstAt=p.moves+33*L.stride,allowed=new Uint8Array(L.stride);
 for (const {at,sh,bits} of fields.map(k=>L.fields[k])){
  for(let i=0;i<bits;i++)allowed[at+((sh+i)>>3)]|=1<<((sh+i)&7);
 }
 assert.equal(bytes.length,source.length);
 assert.ok(bytes.subarray(dstAt,dstAt+L.stride).some((b,i)=>b!==source[dstAt+i]));
 for(let i=0;i<bytes.length;i++){
  const diff=bytes[i]^source[i];
  if(diff)assert.equal(diff&~(allowed[i-dstAt]??0),0,'unexpected change at '+i.toString(16));
 }
 const back=readGameData(bytes,p).moves;
 assert.deepEqual(back[33],{...target,...patch});
 assert.deepEqual(back[85],donor);
});

test('Heart & Soul native category and contact are independent and keep status moves locked', {skip:!process.env.PB_HNS206_ROM}, async()=>{
 const source=new Uint8Array(await readFile(process.env.PB_HNS206_ROM)),reader=await new GbaMaps(source,'Heart & Soul 2.0.6').discover();
 const c=await gameContext(reader),p=c.profile;
 const move=(moves)=>buildRom({maps:[],assets:[],links:[],romEdits:{[c.hash]:{moves}}},reader,{sourceId:c.hash,renderMap(){assert.fail('No map changes');}});
 assert.equal(c.data.moves[33].category,0);assert.equal(c.data.moves[33].contact,1);assert.equal(c.data.moves[45].category,2);
 const project=newProject('Heart & Soul category and contact');project.maps=[];
 const old=globalThis.document,elements=new Map();
 const by=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id);};
 globalThis.document={querySelector:s=>by(s.slice(1)),getElementById:id=>elements.get(id),createElement:()=>({dataset:{}}),body:{append(el){elements.set(el.id,el);}},addEventListener(){}};
 try{
  let markup,submit;
  const ui=gameWorkshop({esc:String,project:()=>project,modal(_title,html,save){markup=html;submit=save;},change:fn=>fn(),refresh(){},toast(){}});
  ui.state.context=c;
  const t=c.data.moves[33];
  ui.editMove(33);
  assert.match(markup,/Damage category/);assert.match(markup,/Makes contact/);
  for(const k of ['Type','Power','Accuracy','PP'])by('move'+(k==='PP'?'PP':k)).value=String(t[k.toLowerCase()]);
  by('moveName').value=t.name;by('moveDamageCategory').value='1';by('movePackedContact').checked=false;
  submit();
  const saved=editsFor(JSON.parse(JSON.stringify(project)),c.hash).moves[33];
  assert.equal(saved.category,1);assert.equal(saved.contact,0);
  ui.editMove(33);
  assert.match(markup,/value="1" selected>Special/);
  assert.doesNotMatch(markup,/id="movePackedContact" checked/);
  ui.editMove(45);
  assert.match(markup,/Damage category: Status/);
  assert.doesNotMatch(markup,/id="moveDamageCategory"|id="movePackedContact"/);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
 for(const patch of [{category:1},{contact:0},{category:1,contact:0}]){
  const out=await move({33:patch}),expected=Uint8Array.from(source),at=p.moves+33*p.moveLayout.stride;
  if(patch.category===1)expected[at+10]|=0x20;
  if(patch.contact===0)expected[at+22]&=0xfe;
  assert.deepEqual(out.bytes,expected);
  assert.deepEqual(readGameData(out.bytes,p).moves[33],{...c.data.moves[33],...patch});
 }
 await assert.rejects(move({45:{category:1}}),/damaging move/);
 await assert.rejects(move({33:{category:2}}),/category.*whole number/);
 await assert.rejects(move({33:{power:0,contact:0}}),/positive power/);
});
