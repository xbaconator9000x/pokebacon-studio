import test from 'node:test';
import assert from 'node:assert/strict';
import {packCompiledTitleLayer} from '../dist/compiled-title.js';
import {stageROMHexBatch,installROMHexEdits,validateHexStudio,stagedHexCount} from '../dist/native-hex-workspace.js';
import {RomOutput} from '../dist/rom-writer.js';

// No commercial artwork: reviewed-slot shape, synthetic flat colours only.
const profile={name:'Synthetic title',role:'foreground',tiles:512,tilesCap:256,tilesSize:128,map:768,mapCap:512,mapSize:1280,pal:1280,bank:13,customPalette:true};
const source=()=>new Uint8Array(2048).fill(0x55);
const raster=()=>{const rgba=new Uint8ClampedArray(240*160*4);rgba.set([248,64,32,255],0);rgba.set([32,176,248,255],32);return rgba;};
const id='synthetic-title';

test('a reviewed title plan survives project serialization and native writer export exactly',()=>{
 const original=source(), expected=original.slice(), plan=packCompiledTitleLayer(profile,original,raster());
 for(const write of plan.writes)expected.set(write.bytes,write.at);
 const project={};const queued=stageROMHexBatch(project,id,original,plan.writes);
 assert(queued.total>0);assert.equal(queued.total,stagedHexCount(project,id));
 const reopened=JSON.parse(JSON.stringify(project));assert.equal(validateHexStudio(reopened.hexStudio),true);
 const output=new RomOutput(original);const installed=installROMHexEdits(reopened,id,original,output);
 assert.equal(installed.bytes,queued.total);assert.deepEqual(output.bytes,expected);assert.deepEqual(original,source());
 assert.equal(output.allocations.length,0);
});

test('title queue refuses wrong original bytes or overlapping output ownership atomically',()=>{
 const original=source(), plan=packCompiledTitleLayer(profile,original,raster()), project={};
 stageROMHexBatch(project,id,original,plan.writes);
 const at=project.hexStudio.sources[id].patches[0].at;
 const incorrect=original.slice();incorrect[at]^=1;const wrongOutput=new RomOutput(incorrect);
 assert.throws(()=>installROMHexEdits(project,id,incorrect,wrongOutput),/no longer matches original/);assert.equal(wrongOutput.writes.length,0);
 const occupied=new RomOutput(original);occupied.write(at,original.subarray(at,at+1));const snapshot=occupied.bytes.slice();
 assert.throws(()=>installROMHexEdits(project,id,original,occupied),/ownership conflict/);
 assert.equal(occupied.writes.length,1);assert.deepEqual(occupied.bytes,snapshot);
});
