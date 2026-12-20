import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverRseGameData} from '../dist/rse-game-data.js';
import {readGameData,applyGameDataEdits,discoverGameData} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
import {gameWorkshop} from '../dist/game-ui.js';
import {newProject} from '../dist/model.js';
import {editsFor} from '../dist/game-edits.js';

const enc=s=>[...s].map(c=>c===' '?0:c>='A'&&c<='Z'?0xbb+c.charCodeAt(0)-65:c>='a'&&c<='z'?0xd5+c.charCodeAt(0)-97:c==='-'?0xae:0xac);
function rom(){
 const b=new Uint8Array(0x300000),names=0x100000,N=320,M=300;
 for(let i=0;i<N;i++){const s=i===0?'??????????':'Mon'+String.fromCharCode(97+i%26)+String.fromCharCode(97+(i>>5));b.set([...enc(s),0xff],names+i*11);}
 const mn=names+N*11;
 for(let i=0;i<M;i++){const s=i===0?'-':i===1?'Pound':'Move'+String.fromCharCode(97+i%26)+String.fromCharCode(97+i%11);b.set([...enc(s),0xff],mn+i*13);}
 const stats=0x180000;
 for(let i=1;i<N;i++)b.set([40+i%50,50,60,45,55,65,12+(i%3),12,190,127,20,70,3,0x55,0x65,0],stats+i*24);
 const mv=0x1c0000;
 b.set([1],mv);
 for(let i=1;i<M;i++)b.set([0,i===1?40:i===2?50:30+i%40,i===2?1:0,i<=2?100:90,i===1?35:i===2?25:20,0,0,0],mv+i*16);
 const it=0x200000;
 for(let i=0;i<60;i++){const s=i===0?'~':i===1?'Master Ball':i===2?'Ultra Ball':'Item'+String.fromCharCode(97+i%26)+String.fromCharCode(97+(i>>3));b.set([...(i===0?[0x01]:enc(s)),0xff],it+i*32);b[it+i*32+30]=i;}
 // Trainers: class names (13 bytes) then 220 40-byte records with 12-byte party members.
 const cl=0x240000,tr=cl+10*13+2,parties=0x280000;
 for(let i=0;i<10;i++)b.set([...enc('Class'+String.fromCharCode(97+i)),0xff],cl+i*13);
 for(let i=0;i<220;i++){const a=tr+i*40;b[a]=i%4===0?3:0;b[a+1]=i%10;b.set([...enc('Tr'+String.fromCharCode(97+i%26)),0xff],a+4);b[a+32]=2;
  const pa=parties+i*64,st=b[a]===3?24:12;new DataView(b.buffer).setUint32(a+36,0x08000000+pa,true);
  for(let j=0;j<2;j++){b.set([0,0,0,0,40,0,10+j,0,(5+j),0,0,0],pa+j*st);if(st===24)b.set([3,0,4,0,0,0,0,0,0,0,0,0],pa+j*st+12);}}
 return b;
}
test('Emerald-style hack tables are found by structure and edited in place',async()=>{
 const b=rom(),p=await discoverGameData({bytes:b,maps:[],byKey:()=>null},{sourceSha256:'a'.repeat(64)});
 assert.ok(p.rse);assert.equal(p.speciesCount,320);assert.equal(p.moveCount,300);
 assert.equal(p.capabilities.trainers,true);assert.equal(p.trainerCount,220);assert.equal(p.trainerClassCount,10);assert.equal(p.capabilities.items,true);assert.equal(p.itemCount,60);
 const data=readGameData(b,p);
 assert.equal(data.species[1].stats[0],41);assert.equal(data.species[1].catchRate,190);assert.equal(data.moves[1].power,40);
 const out=new RomOutput(b);
 applyGameDataEdits(b,p,{items:{5:{price:777,name:'Super Thing'}},species:{1:{name:'Newname',stats:[90,50,60,45,55,65],types:[1,2],catchRate:30,friendship:50,eggCycles:15}},moves:{1:{power:60,name:'Big Pound'}}},out);
 const back=readGameData(out.bytes,p);
 assert.deepEqual([back.species[1].name,back.species[1].stats[0],back.species[1].types,back.species[1].catchRate,back.species[1].friendship,back.species[1].eggCycles],['Newname',90,[1,2],30,50,15]);
 const tdata=readGameData(b,p).trainers[4];assert.equal(tdata.heldItems,true);assert.equal(tdata.party[1].level,11);assert.equal(tdata.party[1].species,6);assert.deepEqual(tdata.party[0].moves,[3,4,0,0]);
 const out2=new RomOutput(b);const edit=structuredClone(readGameData(b,p).trainers[1]);edit.party[0].level=50;edit.party[1].species=9;
 applyGameDataEdits(b,p,{trainers:{1:{party:edit.party,customMoves:edit.customMoves,heldItems:edit.heldItems}}},out2);
 const tback=readGameData(out2.bytes,p).trainers[1];assert.deepEqual([tback.party[0].level,tback.party[1].species,tback.party.length],[50,9,2]);
 assert.deepEqual([back.items[5].price,back.items[5].name],[777,'Super Thing']);
 assert.deepEqual([back.moves[1].power,back.moves[1].name],[60,'Big Pound']);
 assert.equal(out.bytes.slice(p.baseStats+1*24+12,p.baseStats+1*24+16).join(),b.slice(p.baseStats+24+12,p.baseStats+24+16).join(),'unconfirmed fields are untouched');
});
test('fields with unconfirmed layout refuse changes instead of dropping them',async()=>{
 const b=rom(),p=await discoverGameData({bytes:b,maps:[],byKey:()=>null},{sourceSha256:'a'.repeat(64)});
 assert.throws(()=>applyGameDataEdits(b,p,{species:{1:{baseExp:99}}},new RomOutput(b)),/not editable yet/);
 { const o=new RomOutput(b);applyGameDataEdits(b,p,{items:{5:{holdEffect:9,holdEffectParam:3}}},o);const it=readGameData(o.bytes,p).items[5];assert.equal(it.holdEffect,9);assert.equal(it.holdEffectParam,3); }
 assert.equal(discoverRseGameData(new Uint8Array(0x300000),'x'),null);
});


test('Moves editor uses a named template, preserves other flags, and exports the same move slot',async()=>{
 const b=rom(),p=await discoverGameData({bytes:b,maps:[],byKey:()=>null},{sourceSha256:'a'.repeat(64)});
 assert.equal(p.moveLayout,undefined);
 const sa=p.moves+p.moveStride*3, da=p.moves+p.moveStride*2;
 b.set([21,67,2,82,11,30,16,255,0b011011],sa);
 const original=b.slice();
 const data=readGameData(b,p),project=newProject('Move workshop');
 const old=globalThis.document,elements=new Map();
 const by=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id);};
 globalThis.document={querySelector:s=>by(s.slice(1)),getElementById:id=>elements.get(id),createElement:()=>({dataset:{}}),body:{append(el){elements.set(el.id,el);}},addEventListener(){}};
 let submit,markup;
 try{
  const ui=gameWorkshop({esc:String,project:()=>project,modal(_title,html,save){markup=html;submit=save;},change:fn=>fn(),refresh(){},toast(){}});
  ui.state.context={reader:{bytes:b},profile:p,data,hash:'a'.repeat(64)};
  ui.editMove(2);
  assert.match(markup,/Editing move slot #2/);
  assert.match(markup,/Its animation stays the same/);
  by('moveTemplate').value='Not an existing move';
  by('copyMoveTemplate').onclick();
  assert.match(by('moveTemplateStatus').textContent,/Choose/);
  by('moveTemplate').value=data.moves[3].name+' (#3)';
  by('moveName').value=data.moves[2].name;
  by('movePower').value='89';
  by('copyMoveBehaviour').onclick();
  assert.equal(by('movePower').value,'89');
  assert.equal(by('moveChance').value,'30');
  assert.equal(by('moveContact').checked,true);
  by('copyMoveTemplate').onclick();
  assert.equal(by('movePower').value,'67');
  assert.match(by('moveTemplateStatus').textContent,/Save to apply/);
  assert.equal(project.romEdits,undefined);
  by('moveContact').checked=false;
  submit();
  const out=new RomOutput(b),edits=editsFor(project,'a'.repeat(64));
  assert.deepEqual(applyGameDataEdits(b,p,edits,out),['Move 2']);
  const after=readGameData(out.bytes,p);
  assert.deepEqual(after.moves[2],{...data.moves[3],id:2,name:data.moves[2].name,flags:0b011010});
  assert.deepEqual(after.moves[3],data.moves[3]);
  assert.equal(after.moves.length,data.moves.length);
  assert.deepEqual(out.bytes.slice(0,da),original.slice(0,da));
  assert.deepEqual(out.bytes.slice(da+p.moveStride),original.slice(da+p.moveStride));
  assert.deepEqual(b,original);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
