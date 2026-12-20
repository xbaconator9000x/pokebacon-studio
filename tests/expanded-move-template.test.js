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
 assert.deepEqual(Object.keys(L.fields).sort(),[...fields].sort());
 const target=c.data.moves[33],donor=c.data.moves[85];
 assert.ok(target.name.match(/tackle/i)&&donor.name.match(/thunderbolt/i),[target.name,donor.name].join(', '));
 const project=newProject('Heart & Soul move template');project.maps=[];
 const old=globalThis.document,elements=new Map();
 const by=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id);};
 globalThis.document={querySelector:s=>by(s.slice(1)),getElementById:id=>elements.get(id),createElement:()=>({dataset:{}}),body:{append(el){elements.set(el.id,el);}},addEventListener(){}};
 let submit;
 try{
  const ui=gameWorkshop({esc:String,project:()=>project,modal(_title,html,save){
   assert.match(html,/Copy move settings/);assert.doesNotMatch(html,/Copy battle behaviour only|Makes contact|Built-in battle behaviour/);
   submit=save;
  },change:fn=>fn(),refresh(){},toast(){}});
  ui.state.context=c;ui.editMove(33);
  by('moveName').value=target.name;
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
 for (const {at,sh,bits} of Object.values(L.fields)){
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
