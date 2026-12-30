import test from 'node:test';
import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
import {newProject} from '../dist/model.js';
import {planLayout,paintPlan,learnStyle,wallTile,listStyles,generateNativeMap,TEMPLATE_TYPES} from '../dist/native-templates.js';
function syntheticROM({directional=true}={}){
  const b=new Uint8Array(0x20000),v=new DataView(b.buffer),u16=(o,n)=>v.setUint16(o,n,true),u32=(o,n)=>v.setUint32(o,n,true),ptr=(o,n)=>u32(o,0x8000000+n);
  b.set(new TextEncoder().encode('CUSTOM HACK'),0xa0);b.set(new TextEncoder().encode('TEST'),0xac);
  u32(0x1000,4);u32(0x1004,4);ptr(0x1008,0x1150);ptr(0x100c,0x1100);ptr(0x1010,0x1200);ptr(0x1014,0x1218);b[0x1018]=2;b[0x1019]=2;
  ptr(0x1204,0x4000);ptr(0x1208,0x2000);ptr(0x120c,0xc000);ptr(0x1214,0xe800);
  b[0x1219]=1;ptr(0x121c,0x9000);ptr(0x1220,0x2200);ptr(0x1224,0xf400);ptr(0x122c,0xf410);
  b.fill(0x11,0x4020,0x4040);b.fill(0x21,0x4040,0x4060);b.fill(0x22,0x9000,0x9020);u16(0x2002,31);u16(0x2004,31<<5);
  for(let i=0;i<4;i++){u16(0xc000+i*2,1);u16(0xf400+i*2,640);}u16(0xc010,1024|2);
  u16(0x1100,640|(3<<10)|(2<<12));u16(0x1102,1);
  const encode=t=>[...t].map(c=>c===' '?0:0xbb+c.charCodeAt(0)-65).concat(255);
  b.set([...encode('PALLET TOWN'),...encode('VIRIDIAN CITY')],0x2400);
  for(let bank=0;bank<4;bank++){ptr(0x1800+bank*4,0x1900+bank*12);for(let id=0;id<3;id++){const address=0x1400+(bank*3+id)*28;ptr(0x1900+bank*12+id*4,address);ptr(address,0x1000);b[address+20]=88+id%2;b[address+23]=bank===0?2:8;}}
  ptr(0x1404,0x3000);b[0x3000]=1;b[0x3001]=1;ptr(0x3004,0x3050);ptr(0x3008,0x3070);b[0x3050]=1;b[0x3051]=4;u16(0x3054,1);u16(0x3056,2);u16(0x3070,2);u16(0x3072,2);b[0x3076]=1;
  if(directional){u16(0x1100+2*(2*4+2),0x3002);u32(0xe800+2*4,0x65);b[0x3074]=3;}
  ptr(0x1420,0x3020);b[0x3021]=1;ptr(0x3028,0x3080);u16(0x3080,3);u16(0x3082,3);
  ptr(0x140c,0x30a0);u32(0x30a0,1);ptr(0x30a4,0x30b0);u32(0x30b0,2);b[0x30b8]=1;
  ptr(0x1454+12,0x30c0);u32(0x30c0,1);ptr(0x30c4,0x30d0);u32(0x30d0,1);
  return b;
}
function fakeCave(){const W=12,H=12,words=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wall=x<2||y<2||x>=W-2||y>=H-2;words.push(wall?(1<<10)|(x<2?20:y<2?21:22):(3<<12)|5);}return{width:W,height:H,words,warps:[]};}
test('learned style copies only tiles the sample maps use',()=>{
 const st=learnStyle([fakeCave()]);assert.equal(st.floor,5);assert.ok(st.solid!=null);
 const used=new Set([5,20,21,22]);
 for(const r of['room','tunnel','mouth','open','corridor','island']){const p=paintPlan(planLayout(r,24,18,{seed:4,boulders:1}),st);assert.equal(p.ids.length,24*18);assert.ok(p.ids.every(i=>used.has(i)),r);}
});
test('room has a walled frame, an exit through the south wall and blocked walls',()=>{
 const st=learnStyle([fakeCave()]),pl=planLayout('room',20,16,{seed:1,boulders:2}),p=paintPlan(pl,st);
 assert.equal(pl.exits.length,1);assert.equal(pl.boulders.length,2);
 for(let x=0;x<20;x++)if(x!==pl.exits[0].x)assert.ok((p.words[15*20+x]>>>10&3)!==0,'bottom wall at '+x);
 assert.equal(p.words[pl.exits[0].y*20+pl.exits[0].x]>>>10&3,0);
 assert.equal(p.words[8*20+10]>>>10&3,0);
});
test('tile and size limits are enforced',()=>{assert.throws(()=>planLayout('room',4,4),/at least 6/);assert.throws(()=>paintPlan(planLayout('room',8,8),learnStyle([])),/no walkable floor/);});
test('generates a native map from a loaded ROM without changing it',async()=>{
 const bytes=syntheticROM(),before=bytes.slice(),reader=await new GbaMaps(bytes).discover(),project=newProject();
 const{styles}=listStyles(reader,null);assert.ok(styles.length>=1);
 for(const typeId of['cave','route','island']){
  const r=await generateNativeMap(project,reader,'1234567890abcdef',{typeId,width:14,height:12,flash:typeId==='cave',encodeAtlas:async()=> 'data:image/png;base64,AAAA'});
  assert.equal(r.map.width,14);assert.equal(r.map.rom.generated,true);assert.equal(r.map.layers.ground.filter(Boolean).length,14*12);assert.ok(r.map.movement.every(Boolean));
  if(typeId==='cave'){assert.equal(r.map.fieldSettings.dark,true);const e=r.map.generator.exits[0];assert.equal(r.map.movement[e.y*r.map.width+e.x].behavior,0x65);assert.equal(r.map.movement[e.y*r.map.width+e.x].collision,0);}
 }
 assert.deepEqual(bytes,before);
});
test('cave creation refuses the same synthetic ROM without a reviewed directional donor',async()=>{const bytes=syntheticROM({directional:false}),before=bytes.slice(),reader=await new GbaMaps(bytes).discover();await assert.rejects(()=>generateNativeMap(newProject(),reader,'1234567890abcdef',{typeId:'cave',width:14,height:12,encodeAtlas:async()=> 'data:image/png;base64,AAAA'}),/no reviewed south arrow exit/);assert.deepEqual(bytes,before);});
test('every template type names its recipes',()=>{for(const t of TEMPLATE_TYPES)assert.ok(t.recipes.length&&t.label);});
test('exit can be put on any wall and stays a single walkable gap in that wall',()=>{
 const st=learnStyle([fakeCave()]);
 for(const[side,test]of[['south',(e,w,h)=>e.y===h-1],['north',(e,w,h)=>e.y===0],['west',(e,w,h)=>e.x===0],['east',(e,w,h)=>e.x===w-1]]){
  for(const recipe of['room','tunnel']){const pl=planLayout(recipe,22,14,{seed:5,boulders:1,side}),p=paintPlan(pl,st);
   assert.equal(pl.width,22);assert.equal(pl.height,14);assert.equal(pl.exits.length,1);assert.ok(test(pl.exits[0],22,14),recipe+' '+side);assert.equal(pl.exits[0].side,side==='south'?'south':side);
   assert.equal(p.words[pl.exits[0].y*22+pl.exits[0].x]>>>10&3,0);}
 }
});
