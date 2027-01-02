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

test('converted FRLG and Emerald artwork select opposite runtime banks, not the base defaults',async()=>{
 const {converterArtworkFixture}=await import('../scripts/synthetic-source-metatile-banks.mjs');
 const files=converterArtworkFixture(),fr=sourceMapView(files,'EarlyTown'),em=sourceMapView(files,'EmeraldTown');
 assert.equal(fr.metatileChoices.verified,true,fr.metatileChoices.reason);assert.equal(em.metatileChoices.verified,true,em.metatileChoices.reason);
 assert.equal(fr.primarySplit,640);assert.equal(em.primarySplit,512);
 assert(fr.metatileChoices.ids.includes(642));assert(!fr.metatileChoices.ids.includes(512));
 assert(em.metatileChoices.ids.includes(514));assert(!em.metatileChoices.ids.includes(640));
 const before=new Map([...files].map(([p,b])=>[p,new Uint8Array(b)]));
 const frArt=await sourceMapArtwork(files,'EarlyTown',[1,13,642]),emArt=await sourceMapArtwork(files,'EmeraldTown',[1,14,514]);
 const solid=(rgba,color)=>{assert.equal(rgba.length,16*16*4);for(let i=0;i<rgba.length;i+=4)assert.deepEqual([...rgba.slice(i,i+4)],color);};
 solid(frArt.get(1),[255,0,0,255]);solid(frArt.get(13),[0,255,0,255]);solid(emArt.get(14),[0,0,255,255]);solid(frArt.get(642),[255,0,0,255]);solid(emArt.get(514),[255,0,0,255]);
 for(const [p,b] of files)assert.deepEqual(new Uint8Array(b),before.get(p),'preview mutated '+p);
 await assert.rejects(()=>sourceMapArtwork(files,'EarlyTown',[512]),/outside the verified/);
 const incomplete=await sourceMapArtwork(files,'EarlyTown',[13,14],{allowUnavailable:true});assert(incomplete.has(13));assert(!incomplete.has(14));
 const {sampleSourceMapBrush,paintSourceMapBrush,sourceMapWalkingCatalogue,sourceLayerCloneCandidate,sourceTilesetMetatiles,sourceTilesetPalettes}=await import('../dist/decomp-project.js');
 const brush=sampleSourceMapBrush(fr,0x3000|642),newBlock=paintSourceMapBrush(fr,0xB401,brush);
 assert.equal(newBlock,0xB400|642); // preserve collision and elevation by default
 const change=snapshotSourceMapEdit(fr,{blocks:[newBlock,...fr.blocks.slice(1)]}),out=applySourceMapEdits(files,{mapEdits:[change]}).files;
 assert.deepEqual([...out].filter(([p,b])=>!b.every((v,i)=>v===files.get(p)[i])).map(([p])=>p),[fr.blockdata]);
 assert.deepEqual([...out.get(fr.blockdata)].slice(0,2),[130,0xB6]);
 for(const call of [()=>sourceMapWalkingCatalogue(files,'EarlyTown'),()=>sourceLayerCloneCandidate(files,'EarlyTown',1,2),()=>sourceTilesetMetatiles(files,'EarlyTown'),()=>sourceTilesetPalettes(files,'EarlyTown')])assert.throws(call,/separate review/);
 // Existing Emerald palette / metatile authoring must still work.
 assert(sourceTilesetPalettes(files,'EmeraldTown').slots.length>=2);
 assert.equal(sourceTilesetMetatiles(files,'EmeraldTown').banks.length,2);
});

test('a block with some tiles past the end of its sheet shows the others, tall sheets open, and a file named twice can be read',async()=>{
 const {converterArtworkFixture}=await import('../scripts/synthetic-source-metatile-banks.mjs'),{readIndexedPNG}=await import('../dist/ui-game-assets.js'),{renderSourceMetatile}=await import('../dist/decomp-project.js');
 const enc=s=>new TextEncoder().encode(s),files=converterArtworkFixture(),bin=files.get('data/tilesets/primary/synthetic/metatiles.bin'),words=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 for(let j=0;j<8;j++)words.setUint16(15*16+j*2,j<4?639:0,true);                                  // below: nothing there. Above: the one tile of the sheet
 await assert.rejects(()=>sourceMapArtwork(files,'EarlyTown',[15]),/missing source graphics/);
 const art=await sourceMapArtwork(files,'EarlyTown',[14,15],{allowUnavailable:true});
 assert.deepEqual([...art.get(15).slice(0,4)],[255,0,0,255]);assert(!art.has(14));
 const colours=Array.from({length:16},(_,i)=>i?[255,0,0]:[8,16,24]),sheet=n=>({width:16,height:8,pixels:Uint8Array.from({length:128},(_,i)=>i%16<8?0:n)});
 const half=renderSourceMetatile([700,0,0,0,1,0,0,0],[sheet(1),sheet(1)],new Map([[0,colours]]),640,{blanks:true});
 assert.deepEqual([...half.slice(0,4)],[255,0,0,255]);assert.deepEqual([...half.slice(36,40)],[8,16,24,255]); // tile 1 on top, the backdrop elsewhere
 assert(renderSourceMetatile(Array(8).fill(0xF000),[sheet(1),sheet(1)],new Map([[0,colours]]),640,{blanks:true}).length); // an empty tile in a menu palette
 assert.throws(()=>renderSourceMetatile(Array(8).fill(0x7000),[sheet(1),sheet(1)],new Map([[0,colours]]),640,{blanks:true}),/missing/); // but one of the map's own is missing for real
 assert.throws(()=>renderSourceMetatile(Array(8).fill(0xF001),[sheet(1),sheet(1)],new Map([[0,colours]]),640,{blanks:true}),/missing/);
 // pokeemerald-expansion has a second, unused name for the indoor tileset's files
 files.set('src/data/tilesets/metatiles.h',enc(new TextDecoder().decode(files.get('src/data/tilesets/metatiles.h'))+'const u16 gMetatiles_Unused[] = INCBIN_U16("data/tilesets/primary/synthetic/metatiles.bin");\nconst u16 gAttrs_Unused[] = INCBIN_U16("data/tilesets/primary/synthetic/metatile_attributes.bin");\n'));
 files.set('src/data/tilesets/graphics.h',enc(new TextDecoder().decode(files.get('src/data/tilesets/graphics.h'))+'const u16 gPals_Unused[][16] = { INCGFX_U16("data/tilesets/primary/synthetic/00.pal", ".gbapal"), };\n'));
 const view=sourceMapView(files,'EarlyTown');assert.equal(view.metatileChoices.verified,true,view.metatileChoices.reason);assert((await sourceMapArtwork(files,'EarlyTown',[1])).has(1));
 const {deflateSync}=await import('node:zlib'),chunk=(type,body)=>{const b=Buffer.alloc(12+body.length);b.writeUInt32BE(body.length);b.write(type,4);body.copy(b,8);return b;},png=(w,h)=>{const head=Buffer.alloc(13);head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=4;head[9]=3;return new Uint8Array(Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('PLTE',Buffer.alloc(48)),chunk('IDAT',deflateSync(Buffer.alloc((w/2+1)*h))),chunk('IEND',Buffer.alloc(0))]));};
 assert.equal((await readIndexedPNG(png(8,2936))).height,2936);                                    // one tile wide, as the Upgrade Project writes some
 await assert.rejects(()=>readIndexedPNG(png(8,8200)));await assert.rejects(()=>readIndexedPNG(png(1024,4096)));
});

test('converter graphics fail closed for unsupported selector, conflicting compiler metadata or native attribute width',async()=>{
 const {converterArtworkFixture}=await import('../scripts/synthetic-source-metatile-banks.mjs'),enc=s=>new TextEncoder().encode(s);
 const edit=(f,path,fn)=>f.set(path,enc(fn(new TextDecoder().decode(f.get(path)))));
 const reject=async mutate=>{const f=converterArtworkFixture();mutate(f);assert.equal(sourceMapView(f,'EarlyTown').metatileChoices.verified,false);await assert.rejects(()=>sourceMapArtwork(f,'EarlyTown',[13],{allowUnavailable:true}));};
 await reject(f=>edit(f,'src/fieldmap.c',s=>s.replace('mapLayout->isFrlg ? NUM_METATILES_IN_PRIMARY_FRLG : NUM_METATILES_IN_PRIMARY;','mapLayout->isFrlg ? NUM_METATILES_IN_PRIMARY : NUM_METATILES_IN_PRIMARY_FRLG;')));
 await reject(f=>edit(f,'tools/mapjson/mapjson.cpp',s=>s.replace('byte TRUE','byte FALSE')));
 await reject(f=>edit(f,'include/global.fieldmap.h',s=>s.replace('bool8 isFrlg','u32 isFrlg')));
 await reject(f=>edit(f,'data/layouts/layouts.json',s=>s.replace('"layout_version":"frlg"','"layout_version":"hns"')));
 await reject(f=>edit(f,'data/layouts/layouts.json',s=>s.replace('"layout_version":"frlg",','')));
 await reject(f=>edit(f,'include/fieldmap.h',s=>s+'\n#define NUM_METATILES_IN_PRIMARY_EMERALD 512\n'));
 await reject(f=>edit(f,'include/fieldmap.h',s=>s.replace('NUM_METATILES_IN_PRIMARY_FRLG 640','NUM_METATILES_IN_PRIMARY_FRLG 512')));
 await reject(f=>{const k='data/tilesets/secondary/synthetic/metatile_attributes.bin';f.set(k,new Uint8Array(f.get(k).length/2));});
 // Graphics/palette selection also independently refuses a broken selector;
 // map block geometry alone may remain editable.
 for(const kind of ['TILES','PALS']){
  const f=converterArtworkFixture();edit(f,'src/fieldmap.c',s=>s.replace('mapLayout->isFrlg ? NUM_'+kind+'_IN_PRIMARY_FRLG : NUM_'+kind+'_IN_PRIMARY;','return 640;'));
  assert.equal(sourceMapView(f,'EarlyTown').metatileChoices.verified,true);
  await assert.rejects(()=>sourceMapArtwork(f,'EarlyTown',[13],{allowUnavailable:true}),/runtime split/);
 }
});

// Optional provenance integration check. Only the four source-code metadata
// files from the reviewed public engine pin are required, no ROM/artwork.
test('pinned Upgrade engine metadata selects the generated FRLG artwork fixture',{skip:!process.env.PB_UPC_PINNED_ROOT},async()=>{
 const fs=await import('node:fs/promises'),path=await import('node:path'),{createHash}=await import('node:crypto'),{converterArtworkFixture}=await import('../scripts/synthetic-source-metatile-banks.mjs');
 const files=converterArtworkFixture(),pins={
  'include/fieldmap.h':'a8ab957ac779c73187150932d276dc3015390992',
  'include/global.fieldmap.h':'4fe25b2a24d6c35643165720661738bc20d43d16',
  'src/fieldmap.c':'b3451193a2003c9d09268e8d203a10a4f702824b',
  'tools/mapjson/mapjson.cpp':'d05467ab03f9bd10dba77e1d987de68ff8043281',
 };
 for(const [file,sha] of Object.entries(pins)){
  const bytes=await fs.readFile(path.join(process.env.PB_UPC_PINNED_ROOT,file));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);
  files.set(file,new Uint8Array(bytes));
 }
 const fr=sourceMapView(files,'EarlyTown'),em=sourceMapView(files,'EmeraldTown');
 assert.equal(fr.metatileChoices.verified,true,fr.metatileChoices.reason);assert.equal(fr.primarySplit,640);
 assert.equal(em.metatileChoices.verified,true,em.metatileChoices.reason);assert.equal(em.primarySplit,512);
 assert.deepEqual([...(await sourceMapArtwork(files,'EarlyTown',[13])).get(13).slice(0,4)],[0,255,0,255]);
 assert.deepEqual([...(await sourceMapArtwork(files,'EmeraldTown',[14])).get(14).slice(0,4)],[0,0,255,255]);
});
