// Private optional runtime acceptance. Uses actual stock FireRed and the
// existing silent mGBA WASM test harness. A controlled QA key-item grant
// avoids replaying the starter quest, then native Bag -> Town Map is used.
import fs from'node:fs';import os from'node:os';import path from'node:path';import assert from'node:assert/strict';import{createHash}from'node:crypto';
import{GbaMaps}from'../dist/rom.js';import{STOCK_FIRE_RED_SHA}from'../dist/verified-frlg.js';import{buildKantoArtworkPlan,stageKantoArtwork}from'../dist/world-map-native-artwork.js';import{readRegionMap,regionPixels}from'../dist/region-map.js';import{readNativeWorldSprites}from'../dist/world-map-asset-bank.js';import{buildRom}from'../dist/rom-writer.js';import{nativeRuntime}from'./native-runtime.mjs';import{artworkFixture}from'./world-map-native-artwork-fixture.mjs';
const source=process.env.PB_WM_FIRERED_ROM,output=process.env.PB_WM_RUNTIME_SCREENSHOTS;if(!source||!output)throw Error('Set PB_WM_FIRERED_ROM and a private PB_WM_RUNTIME_SCREENSHOTS directory.');
fs.mkdirSync(output,{recursive:true});const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-worldart-'));
const original=new Uint8Array(fs.readFileSync(source)),hash=createHash('sha256').update(original).digest('hex');assert.equal(hash,STOCK_FIRE_RED_SHA);
const reader=new GbaMaps(original);await reader.discover();const native=readRegionMap(reader,hash),{p,page}=artworkFixture(reader,hash),plan=buildKantoArtworkPlan(p,reader,hash,page.id);assert(stageKantoArtwork(p,reader,hash,plan));const result=await buildRom(p,reader,{sourceId:hash,allowUnboundMaps:true,renderMap:async()=>{throw Error('No gameplay map rendering expected');}}),compiledFile=path.join(dir,'private.gba');fs.writeFileSync(compiledFile,result.bytes);
const readback=readRegionMap({bytes:result.bytes},createHash('sha256').update(result.bytes).digest('hex'));assert.deepEqual(readback.pages[0],plan.cells);assert.deepEqual(readback.locations,native.locations);
const red=(await readNativeWorldSprites(reader,hash)).find(a=>a.name.includes('Red')),opaque=[];for(let y=0;y<red.height;y++)for(let x=0;x<red.width;x++){const at=(y*red.width+x)*4;if(red.rgba[at+3])opaque.push({x,y,c:[...red.rgba.slice(at,at+3)].map(n=>Math.round(n*31/255))});}
function playerPosition(r){const px=r.core.video().pixels,quant=n=>Math.round(n*31/255);for(let y=0;y<=160-red.height;y++)for(let x=0;x<=240-red.width;x++){let count=0,ok=true;for(const {x:dx,y:dy,c}of opaque){const at=((y+dy)*240+x+dx)*4;if(c.every((v,i)=>Math.abs(quant(px[at+i])-v)<=1))count++;else if(!(px[at]===255&&px[at+1]===255&&px[at+2]===255)){ok=false;break;}}if(ok&&count>=opaque.length*.6)return{x,y};}return null;}
let state=null;
async function boot(){const r=await nativeRuntime(compiledFile);try{r.frames(500);r.tap(8,240);r.tap(1,600);for(let i=0;i<35;i++)r.tap(1,100);r.frames(600);r.tap(1,90);r.tap(1,30);r.tap(8,30);r.tap(1,120);for(let i=0;i<8;i++)r.tap(1,100);r.tap(1,30);r.tap(8,30);r.tap(1,120);for(let i=0;i<12;i++)r.tap(1,100);r.frames(600);const sb=r.u32(0x03005008),sb2=r.u32(0x0300500c);assert.deepEqual([...r.read(sb+4,2)],[4,1]);assert.equal(r.u32(0x030030f4),0x080565b5);const key=r.u32(sb2+0xf20)&0xffff;r.patch([[sb+0x3b8,2,361],[sb+0x3ba,2,1^key]]);state=r.core.snapshot();}finally{r.core.unload();}}
const openMap=r=>{r.tap(8,60);r.tap(1,90);r.tap(16,90);r.tap(1,30);r.tap(1,120);};
async function run(file,label){const r=await nativeRuntime(file);try{r.frames(1);r.core.restore(state);r.frames(1);assert.deepEqual([...r.read(r.u32(0x03005008)+4,2)],[4,1]);openMap(r);let pos=null;for(let i=0;i<12&&!pos;i++){pos=playerPosition(r);if(!pos)r.frames(8);}assert(pos,label+' native player icon missing');await r.screen(path.join(output,label+'-native-townmap.png'));return{pos,pixels:new Uint8ClampedArray(r.core.video().pixels)};}finally{r.core.unload();}}
const q=n=>Math.round(n*31/255);
// This native Town Map view brightens background RGB toward white by 3/16.
// The exact transform was measured against the stock control; sprite palettes
// remain unchanged. Allow one RGB unit for LCD conversion rounding.
const nativeBackground=n=>Math.round((13*n+3*255)/16);
try{await boot();const stock=await run(source,'stock'),edited=await run(compiledFile,'edited');assert.deepEqual(stock.pos,edited.pos);assert.deepEqual(stock.pos,{x:60,y:116});
 const old=regionPixels(native,native.pages[0]),next=regionPixels(readback,readback.pages[0]);let verified=0,changed=0,cells=0;
 // Actual sprite/cursor overlaps the Pallet position. Exclude that 16×16
 // native sprite footprint; verify every remaining touched LCD pixel against
 // both exact decoded native tile images, not a simulated/cartridge mockup.
 for(const c of plan.changes){let compared=0;const cx=c.index%30*8,cy=Math.floor(c.index/30)*8;for(let y=cy;y<cy+8;y++)for(let x=cx;x<cx+8;x++){if(x>=stock.pos.x&&x<stock.pos.x+16&&y>=stock.pos.y&&y<stock.pos.y+16)continue;const i=(y*240+x)*4;for(let k=0;k<3;k++){assert(Math.abs(stock.pixels[i+k]-nativeBackground(old[i+k]))<=1,'stock LCD differs from decoded source at '+x+','+y);assert(Math.abs(edited.pixels[i+k]-nativeBackground(next[i+k]))<=1,'edited LCD differs from reviewed output at '+x+','+y);}verified++;compared++;if([0,1,2].some(k=>q(old[i+k])!==q(next[i+k])))changed++;}if(compared)cells++;}
 assert(verified>=128&&changed>=64);assert.equal(createHash('sha256').update(original).digest('hex'),hash);
 console.log('PASS actual native Kanto artwork in silent mGBA: '+plan.changes.length+' native tile words changed; '+verified+' visible LCD pixels across '+cells+' cells verified against stock/reviewed render (native 3/16 white blend, ±1 RGB); '+changed+' pixels changed; native current-position player at '+stock.pos.x+','+stock.pos.y+' unchanged. QA-only item grant; actual game Bag → Town Map; no audio or ROM distributed.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
