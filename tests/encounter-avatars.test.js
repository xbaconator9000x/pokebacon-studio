import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import{readableEncounterName,sourceEncounterRoute,sourceEncounterSpecies,sourceEncounterAvatar,nativeEncounterAvatar}from'../dist/encounter-avatars.js';
const enc=s=>new TextEncoder().encode(s);
test('readable names use source identity and retain canonical case, without exposing raw internal constants',()=>{const files=new Map([['src/data/pokemon/species_info/gen_3_families.h',enc('[SPECIES_WURMPLE] = { .speciesName = _("Wurmple"), .natDexNum = NATIONAL_DEX_WURMPLE, .iconSprite = gMonIcon_Wurmple, .iconPalIndex = 0, },\n[SPECIES_ROTOM_HEAT] = { .speciesName = _("Rotom"), .natDexNum = NATIONAL_DEX_ROTOM, .iconSprite = gMonIcon_RotomHeat, .iconPalIndex = 0, },')]]);const rows=sourceEncounterSpecies(files,[{id:'SPECIES_WURMPLE',name:'WURMPLE'},{id:'SPECIES_ROTOM_HEAT',name:'ROTOM'},{id:'SPECIES_MR_MIME',name:'Mr. Mime'}]);assert.deepEqual(rows.map(r=>r.display),['Wurmple','Rotom · Heat','Mr. Mime']);assert.equal(readableEncounterName('ROUTE 29'),'Route 29');assert.equal(sourceEncounterRoute('MAP_ROUTE101'),'Route 101');assert.notEqual(rows[0].id,rows[0].display);});
test('unresolved source and native avatar data fail to placeholder, never guessed from ID',async()=>{assert.equal(await sourceEncounterAvatar(new Map(),'SPECIES_WURMPLE'),null);assert.equal(nativeEncounterAvatar({reader:{bytes:new Uint8Array()},sprites:null},265),null);});
const root=process.env.PB_WILD_SOURCE;
test('attached reviewed source Wurmple/Poochyena icons use actual indexed art and verified shared palettes',{skip:!root},async()=>{const paths=['src/data/pokemon/species_info/gen_3_families.h','src/data/graphics/pokemon.h','src/graphics.c','include/config/pokemon.h',...Array.from({length:6},(_,i)=>'graphics/pokemon/icon_palettes/pal'+i+'.pal'),'graphics/pokemon/wurmple/icon.png','graphics/pokemon/poochyena/icon.png'];const files=new Map(paths.map(p=>[p,fs.readFileSync(path.join(root,p))]));const a=await sourceEncounterAvatar(files,'SPECIES_WURMPLE'),b=await sourceEncounterAvatar(files,'SPECIES_POOCHYENA');assert.equal(a.pixels.length,1024);assert.equal(a.pixels.filter(n=>n).length,185);assert.notDeepEqual(a.pixels,b.pixels);assert.notDeepEqual(a.palette,b.palette);const missing=new Map(files);missing.delete('graphics/pokemon/wurmple/icon.png');assert.equal(await sourceEncounterAvatar(missing,'SPECIES_WURMPLE'),null);});

import{deflateSync}from'node:zlib';
import{crc32}from'../dist/zip.js';
const pngChunk=(type,data)=>{const head=Buffer.alloc(8),b=Buffer.from(type),crc=Buffer.alloc(4);head.writeUInt32BE(data.length);b.copy(head,4);crc.writeUInt32BE(crc32(Buffer.concat([b,data])));return Buffer.concat([head,data,crc]);};
function syntheticIcon(value){const head=Buffer.alloc(13);head.writeUInt32BE(32);head.writeUInt32BE(64,4);head[8]=8;head[9]=3;const raw=Buffer.alloc(33*64);for(let y=0;y<64;y++)for(let x=0;x<32;x++)raw[y*33+1+x]=y===0&&x===0?0:value;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',head),pngChunk('PLTE',Buffer.alloc(48)),pngChunk('IDAT',deflateSync(raw)),pngChunk('IEND',Buffer.alloc(0))]);}
const oldDecl='#if !P_GBA_STYLE_SPECIES_ICONS\n    const u8 gMonIcon_Test[] = INCBIN_U8("graphics/pokemon/test/icon.4bpp");\n#else\n    const u8 gMonIcon_Test[] = INCBIN_U8("graphics/pokemon/test/icon_gba.4bpp");\n#endif\n';
function sourceIconFixture(style='FALSE',decl=oldDecl,modern=false){
 const files=new Map([['src/data/pokemon/species_info/gen_1_families.h',enc('[SPECIES_TEST] = {\n .speciesName = _("Test"), .natDexNum = NATIONAL_DEX_TEST,\n .iconSprite = gMonIcon_Test, .iconPalIndex = P_GBA_STYLE_SPECIES_ICONS ? 1 : 4,\n    },\n')],['src/data/graphics/pokemon.h',enc(decl)],['include/config/pokemon.h',enc('#define P_GBA_STYLE_SPECIES_ICONS '+style)],['src/graphics.c',enc('const u16 gMonIconPalettes[][16] = {\n'+Array.from({length:6},(_,i)=>modern?'INCGFX_U16("graphics/pokemon/icon_palettes/pal'+i+'.pal", ".gbapal"),':'INCBIN_U16("graphics/pokemon/icon_palettes/pal'+i+'.gbapal"),').join('\n')+'\n};')],['graphics/pokemon/test/icon.png',syntheticIcon(1)],['graphics/pokemon/test/icon_gba.png',syntheticIcon(2)]]);
 for(let i=0;i<6;i++)files.set('graphics/pokemon/icon_palettes/pal'+i+'.pal',enc('JASC-PAL\n0100\n16\n'+Array.from({length:16},()=>i*40+' 0 0').join('\n')+'\n'));
 return files;
}
test('H&S typed INCBIN declarations use exact source PNG, bank switch and style-dependent shared palette',async()=>{
 const modern=await sourceEncounterAvatar(sourceIconFixture(),'SPECIES_TEST'),gba=await sourceEncounterAvatar(sourceIconFixture('TRUE'),'SPECIES_TEST');
 assert.equal(modern.pixels[0],0);assert.equal(modern.pixels[1],1);assert.equal(gba.pixels[1],2);assert.equal(modern.pixels.length,1024);assert.equal(modern.palette[1],'#9c0000');assert.equal(gba.palette[2],'#290000');
});
test('newer INCGFX source declarations still use their literal PNG and shared palette',async()=>{
 const declarations=oldDecl.replace(/INCBIN_U8\("([^"]+)\.4bpp"\)/g,'INCGFX_U8("$1.png", ".4bpp")');
 const icon=await sourceEncounterAvatar(sourceIconFixture('TRUE',declarations,true),'SPECIES_TEST');
 assert.equal(icon.pixels[1],2);assert.equal(icon.palette[2],'#290000');
});
test('ambiguous branches, traversal paths, missing palettes and invalid palette values do not invent art',async()=>{
 for(const fixture of [
  sourceIconFixture('FALSE',oldDecl.replace('!P_GBA_STYLE_SPECIES_ICONS','OTHER_FLAG')),
  sourceIconFixture('FALSE',oldDecl.replace('graphics/pokemon/test/icon.4bpp','graphics/pokemon/../icon.4bpp')),
  sourceIconFixture('UNREVIEWED'),
 ])assert.equal(await sourceEncounterAvatar(fixture,'SPECIES_TEST'),null);
 const missing=sourceIconFixture();missing.delete('graphics/pokemon/icon_palettes/pal4.pal');assert.equal(await sourceEncounterAvatar(missing,'SPECIES_TEST'),null);
 const malformed=sourceIconFixture();malformed.set('graphics/pokemon/icon_palettes/pal4.pal',enc('JASC-PAL\n0100\n16\n'+Array.from({length:16},()=> '999 0 0').join('\n')));assert.equal(await sourceEncounterAvatar(malformed,'SPECIES_TEST'),null);
});

test('whitespace in native INCBIN declarations is legal, including a single shared art bank',async()=>{const fixture=sourceIconFixture('TRUE','const u8 gMonIcon_Test[] = INCBIN_U8( "graphics/pokemon/test/icon.4bpp" );');const icon=await sourceEncounterAvatar(fixture,'SPECIES_TEST');assert.equal(icon.pixels[1],1);assert.equal(icon.palette[1],'#290000');});
