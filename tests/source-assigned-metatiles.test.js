import test from 'node:test';import assert from 'node:assert/strict';import{sourceMapArtwork,sourceMapView,snapshotSourceMapEdit,applySourceMapEdits,fillSourceMap}from '../dist/decomp-project.js';import{sourceMetatileFixture,sourceArtworkFixture}from '../scripts/synthetic-source-metatile-banks.mjs';
test('assigned source banks expose unused primary metatiles and each reviewed runtime split',()=>{
 const files=sourceMetatileFixture(),fr=sourceMapView(files,'EarlyTown'),em=sourceMapView(files,'EmeraldTown');
 assert.equal(fr.metatileChoices.verified,true,fr.metatileChoices.reason);assert.equal(em.metatileChoices.verified,true,em.metatileChoices.reason);
 assert.equal(fr.primarySplit,640);assert.equal(em.primarySplit,512);assert(fr.metatileChoices.ids.includes(13));assert(!fr.blocks.includes(13));
 assert(fr.metatileChoices.ids.includes(642));assert(!fr.metatileChoices.ids.includes(643));assert(!fr.metatileChoices.ids.includes(512));
 assert(em.metatileChoices.ids.includes(514));assert(!em.metatileChoices.ids.includes(640));
 const blocks=fr.blocks.slice();blocks[0]=0x300d;blocks[1]=0x3000|642;
 const change=snapshotSourceMapEdit(fr,{blocks}),out=applySourceMapEdits(files,{mapEdits:[change]}).files;
 assert.deepEqual([...out.get(fr.blockdata)].slice(0,4),[13,0x30,130,0x32]);
 assert.deepEqual([...files.get(fr.blockdata)].slice(0,4),[1,0x30,2,0x30]);
 assert.deepEqual([...out].filter(([p,b])=>!b.every((v,i)=>v===files.get(p)[i])).map(([p])=>p),[fr.blockdata]);
 assert.equal(fillSourceMap(fr,fr.blocks,0,0x300d).blocks[0],0x300d);
 for(const invalid of [32,512,643,1023])assert.throws(()=>applySourceMapEdits(files,{mapEdits:[snapshotSourceMapEdit(fr,{blocks:[0x3000|invalid,...fr.blocks.slice(1)]})]}),/verified in the assigned/);
 files.delete('data/tilesets/secondary/synthetic/metatile_attributes.bin');assert.equal(sourceMapView(files,'EarlyTown').metatileChoices.verified,false);
 assert.throws(()=>applySourceMapEdits(files,{mapEdits:[change]}),/verified in the assigned/);
});

test('mixed graphic and palette banks follow each actual layout version, not game name',async()=>{
 const files=sourceArtworkFixture(),fr=await sourceMapArtwork(files,'EarlyTown',[1,13,642]),em=await sourceMapArtwork(files,'EmeraldTown',[1,14,514]);
 const solid=(rgba,color)=>{assert.equal(rgba.length,16*16*4);for(let i=0;i<rgba.length;i+=4)assert.deepEqual([...rgba.slice(i,i+4)],color);};
 solid(fr.get(1),[255,0,0,255]);solid(fr.get(13),[0,255,0,255]);solid(em.get(14),[0,0,255,255]);solid(fr.get(642),[255,0,0,255]);solid(em.get(514),[255,0,0,255]);
 await assert.rejects(()=>sourceMapArtwork(files,'EarlyTown',[512]),/outside the verified/);
 const incomplete=await sourceMapArtwork(files,'EarlyTown',[13,14],{allowUnavailable:true});assert(incomplete.has(13));assert(!incomplete.has(14));
 files.delete('src/fieldmap.c');await assert.rejects(()=>sourceMapArtwork(files,'EarlyTown',[13]),/not verified/);
});
