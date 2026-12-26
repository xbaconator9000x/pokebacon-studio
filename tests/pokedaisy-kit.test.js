import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {makePokedaisyKit,pokedaisyROMFacts,sha1Fallback,derivePokedaisyEvolutionLayout,POKEDAISY_KIT_PROFILES} from '../dist/pokedaisy-kit.js';
import {crc32} from '../dist/zip.js';
import {openPokedaisyKit} from '../dist/pokedaisy-kit-ui.js';

const md={id:'wade.example',name:'Example "kit"',author:"Wade's name",title:'A local hack',gameVersion:'1.2',version:1};
const digest=(s,b)=>createHash(s).update(b).digest('hex');
const fixture=()=>{const b=new Uint8Array(512);b.set(new TextEncoder().encode('BPRE'),0xac);return b;};
test('SHA1 pure fallback matches independent Node crypto around padding boundaries',()=>{
 for(const n of [0,1,3,55,56,57,63,64,65,127,128,255,1024]){
  const b=Uint8Array.from({length:n},(_,i)=>(i*13+7)&255);assert.equal(sha1Fallback(b),digest('sha1',b));
 }
});
test('exact raw and normalised file identity with header mutation, no source mutation',async()=>{
 const b=fixture();b[0xc4]=1;b[0xc9]=2;const saved=b.slice(),masked=b.slice();masked.fill(0,0xc4,0xca);
 const f=await pokedaisyROMFacts(b);
 assert.equal(f.sha1,digest('sha1',b));assert.equal(f.gameSha1,digest('sha1',masked));assert.equal(f.sha256,digest('sha256',b));assert.equal(f.crc32,crc32(b).toString(16).padStart(8,'0'));assert.equal(f.code,'BPRE');assert.equal(f.size,b.length);assert.deepEqual(b,saved);
 const same=await pokedaisyROMFacts(masked);assert.equal(same.sha1,same.gameSha1);
});
test('five exact reviewed stock identities, no user-selected/header-only profile',async()=>{
 assert.equal(POKEDAISY_KIT_PROFILES.length,5);
 assert.deepEqual(POKEDAISY_KIT_PROFILES.map(x=>x.base),['firered_rev0_retail','emerald_retail','leafgreen_rev1_retail','ruby','sapphire']);
 const fake=new Uint8Array(0x1000000);fake.set(new TextEncoder().encode('BPRE'),0xac);
 await assert.rejects(makePokedaisyKit(fake,fake,md),/exact supported stock/);
 fake[0xac]=0;await assert.rejects(makePokedaisyKit(fake,fake,md),/Invalid GBA game code/);
});
test('reject malformed metadata, unsupported container and forged official identity',async()=>{
 const b=fixture();
 for(const patch of [{id:'official.hack'},{id:'../outside'},{id:'bad ID'},{id:'-bad'},{id:'ABc'},{name:' '},{name:'a\nb'},{author:'a\u202eb'},{author:'\ud800'},{title:'x'.repeat(65)},{gameVersion:1},{version:0},{version:1.5},{version:1000001}]){
  await assert.rejects(makePokedaisyKit(b,b,{...md,...patch}),/Kit|Author|Game/);
 }
 await assert.rejects(makePokedaisyKit(new Uint8Array(10),b,md),/standard GBA/);
 await assert.rejects(makePokedaisyKit(new Uint8Array(0x2000001),b,md),/standard GBA/);
 await assert.rejects(makePokedaisyKit(new ArrayBuffer(512),b,md),/GBA ROM file/);
});

test('reviewed table-shaped evolution probe derives from final ROM, not a default 16',()=>{
 const b=new Uint8Array(512),table=0x08000200; // use a table outside the header
 const rom=new Uint8Array(1024);rom.set(b);
 const descriptor={table,perMon:2,record:8,speciesCount:4,itemCount:12};
 const row=(species,slot,method,param,target,pad=0)=>{const v=new DataView(rom.buffer),i=0x200+(species*2+slot)*8;[method,param,target,pad].forEach((n,j)=>v.setUint16(i+j*2,n,true));};
 row(1,0,4,16,2);row(2,0,7,3,3);
 let r=derivePokedaisyEvolutionLayout(rom,descriptor);assert.deepEqual(r,{scheme:'VANILLA',table,perMon:2,record:8,probeLevel:16,edgeCount:2,sourceCount:2});
 row(1,0,4,17,2);r=derivePokedaisyEvolutionLayout(rom,descriptor);assert.equal(r.probeLevel,17);assert.equal(r.edgeCount,2);assert.deepEqual(derivePokedaisyEvolutionLayout(rom,{...descriptor,probeLevel:17}),r);
 assert.throws(()=>derivePokedaisyEvolutionLayout(rom,{...descriptor,probeLevel:16}),/does not match/);
 row(1,0,4,17,3);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/probe cannot be represented/);
 row(1,0,7,3,2);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/probe cannot be represented/);
 row(1,0,0,0,0);row(1,1,4,17,2);assert.equal(derivePokedaisyEvolutionLayout(rom,descriptor).probeLevel,17);
 row(2,0,16,3,3);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/Unsupported evolution record/);
 row(2,0,4,101,3);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/Unsupported evolution record/);
 row(2,0,7,12,3);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/Unsupported evolution record/);
 row(2,0,0,3,3);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/nonempty inactive record/);
 row(2,0,4,18,3,1);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,descriptor),/Unsupported evolution record/);
 row(2,0,4,18,3,0);assert.throws(()=>derivePokedaisyEvolutionLayout(rom,{...descriptor,table:0x080003f0}),/outside the reviewed/);
 assert.throws(()=>derivePokedaisyEvolutionLayout(rom,{...descriptor,scheme:'CFRU'}),/outside the reviewed/);
});

function readZipManifest(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint16(8,true),0);
 const length=v.getUint32(18,true),n=v.getUint16(26,true),start=30+n;
 assert.equal(new TextDecoder().decode(bytes.subarray(30,start)),'kit.toml');
 const data=bytes.subarray(start,start+length);
 assert.equal(v.getUint32(14,true),crc32(data));assert.equal(v.getUint32(start+length,true),0x02014b50);
 const end=bytes.length-22;assert.equal(v.getUint32(end,true),0x06054b50);assert.equal(v.getUint16(end+10,true),1);assert.equal(v.getUint32(end+16,true),start+length);
 return new TextDecoder().decode(data);
}
for(const p of POKEDAISY_KIT_PROFILES){
 const path=process.env['PB_PD_'+p.code];
 test('actual exact '+p.label+' local ROM → candidate kit', {skip:!path},async()=>{
  const src=new Uint8Array(fs.readFileSync(path)),originalHash=digest('sha256',src);assert.equal(originalHash,p.sha256);
  const final=src.slice();
  // No mutation to original, real changed fixed native records, no code.
  if(p.tables){const t=p.tables;final.fill(255,t.species+11,t.species+22);final[t.species+11]=187;final[t.baseStats+28]=99;final[t.battleMoves+12+1]=43;final[t.items+44+16]=1;}
  const r=await makePokedaisyKit(src,final,md);
  assert.equal(r.filename,'wade.example.pdkit');assert.equal(r.profile,p.label);assert.equal(r.facts.sha1,digest('sha1',final));assert.equal(r.facts.sha256,digest('sha256',final));assert.equal(r.facts.crc32,crc32(final).toString(16).padStart(8,'0'));
  assert.equal(r.evolution.probeLevel,16);assert.equal(r.evolution.edgeCount,184);assert.equal(r.edits.evolutionRows,0);
  const zip=new Uint8Array(await r.blob.arrayBuffer()),text=readZipManifest(zip);assert.equal(text,r.manifest);assert.ok(zip.length<4096);assert.ok(text.includes('name = "Example \\"kit\\""'));assert.ok(text.includes('base = "'+p.base+'"'));assert.ok(!text.includes(originalHash));assert.ok(text.includes('probeLevel = 16'));assert.ok(text.includes('base = "'+p.dexBase+'"'));assert.equal(digest('sha256',src),originalHash);
  if(p.tables){
   assert.equal(r.edits.nameRows,1);assert.equal(r.edits.speciesRows,1);assert.equal(r.edits.moveRows,1);assert.equal(r.edits.itemRows,1);assert.ok(r.edits.changedBytes>4);
   assert.ok(text.includes('speciesCount = 412'));
   const evolved=final.slice(),ev=new DataView(evolved.buffer),evo=p.evolutions-0x08000000+5*8;
   ev.setUint16(evo+2,17,true);const changedEvo=await makePokedaisyKit(src,evolved,md);assert.equal(changedEvo.evolution.probeLevel,17);assert.equal(changedEvo.edits.evolutionRows,1);assert.match(changedEvo.manifest,/probeLevel = 17/);assert(!changedEvo.manifest.includes('probeLevel = 16'));
   ev.setUint16(evo+4,3,true);await assert.rejects(makePokedaisyKit(src,evolved,md),/probe cannot be represented/);assert.ok(text.includes('itemCount = '+p.tables.itemCount));assert.ok(!text.includes('BULBASAUR'));
   if(p.ownerSites){assert(!text.includes('pokemonStoragePtr'));const owner2=final.slice();owner2[p.ownerSites.items[1]]^=4;await assert.rejects(makePokedaisyKit(src,owner2,md),/owner changed/);const dummy=final.slice(),bad= p.tables.items+348*44+16;dummy[bad]^=1;await assert.rejects(makePokedaisyKit(src,dummy,md),/Unverified edit/);}else assert.ok(text.includes('pokemonStoragePtr'));
   const pointer=final.slice();pointer[p.ownerSites?.species[0]??324]^=4;await assert.rejects(makePokedaisyKit(src,pointer,md),/owner changed/);
   const unrelated=final.slice();unrelated[0x200]^=1;await assert.rejects(makePokedaisyKit(src,unrelated,md),/Unverified edit/);
   const noTerm=final.slice();noTerm.fill(187,p.tables.species+11,p.tables.species+22);await assert.rejects(makePokedaisyKit(src,noTerm,md),/unterminated/);
   const badType=final.slice();badType[p.tables.baseStats+28+6]=255;await assert.rejects(makePokedaisyKit(src,badType,md),/Invalid base stats/);
   const badMove=final.slice();badMove[p.tables.battleMoves+12+4]=255;await assert.rejects(makePokedaisyKit(src,badMove,md),/Invalid move type/);
   await assert.rejects(makePokedaisyKit(src,final.subarray(0,final.length-1),md),/resized/);
   const wrongSource=src.slice();wrongSource[0x200]^=1;await assert.rejects(makePokedaisyKit(wrongSource,final,md),/exact supported stock/);
  }else{assert.equal(r.edits.changedBytes,0);const unrelated=final.slice();unrelated[0x200]^=1;await assert.rejects(makePokedaisyKit(src,unrelated,md),/Edited .* layouts/);}
 });
}

test('compiled-output UI handler uses the exact captured final bytes',{skip:!process.env.PB_PD_BPRE},async()=>{
 const src=new Uint8Array(fs.readFileSync(process.env.PB_PD_BPRE)),final=src.slice();
 final[0x254784+28]=99;
 const fields={pdKitStatus:{textContent:''},pdKitExport:{disabled:false},pdKitId:{value:'qa.compiled'},pdKitName:{value:'UI "test"'},pdKitAuthor:{value:"QA's name"},pdKitTitle:{value:'Changed species'},pdKitGameVersion:{value:'1'},pdKitVersion:{value:'1'}};
 const previous=globalThis.document;globalThis.document={getElementById:id=>fields[id]};
 try{
  let output=null;openPokedaisyKit({modal:(title,body)=>{assert.equal(title,'PokéDaisy game kit');assert.ok(body.includes('exact plain .gba'));assert.ok(!body.includes('id="pdKitBase"'));},esc:String,save:async(blob,name)=>output={blob,name},source:src,target:final,filename:'private.gba',projectName:'Local compiled game'});
  await fields.pdKitExport.onclick();assert.ok(output);assert.equal(output.name,'qa.compiled.pdkit');assert.match(fields.pdKitStatus.textContent,/Candidate kit saved/);
  const manifest=readZipManifest(new Uint8Array(await output.blob.arrayBuffer()));assert.ok(manifest.includes(digest('sha1',final)));assert.ok(!manifest.includes(digest('sha1',src)));
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('Ghost Grey exact profile is separate, pinned and not granted by stock game code',async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js');
 assert.equal(POKEDAISY_HACK_PROFILES.length,3);const [p]=POKEDAISY_HACK_PROFILES;
 assert.equal(p.code,'BPRE');assert.equal(p.size,0x2000000);assert.equal(p.tables.moveCount,487);assert.equal(p.extraType,23);assert.equal(p.sha256,'2acb9cfc6e31400a6fe254cb2f0f061e9e997849a647c39a77cd0e897b2e965c');
});
test('exact private Ghost Grey original and edited native data produce candidate kit without inherited guide',{skip:!process.env.PB_PD_GHOST},async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js'),[p]=POKEDAISY_HACK_PROFILES,src=new Uint8Array(fs.readFileSync(process.env.PB_PD_GHOST));
 assert.equal(digest('sha256',src),p.sha256);const t=p.tables;
 const original=await makePokedaisyKit(src,src,md);assert.equal(original.evolution.probeLevel,17);assert.equal(original.evolution.edgeCount,166);assert.equal(original.evolution.sourceCount,159);
 assert.equal(original.edits.changedBytes,0);assert.equal(readZipManifest(new Uint8Array(await original.blob.arrayBuffer())),original.manifest);
 assert.match(original.manifest,/moveCount = 487/);assert.match(original.manifest,/typeNames = \[\[23, "Fairy"\]\]/);assert.match(original.manifest,/\[config\.pokedex\]/);assert.match(original.manifest,/\[guide\]\nkeep = false/);assert.match(original.manifest,/mapSectionCount = 109/);
 const edited=src.slice(),v=new DataView(edited.buffer),species=t.baseStats+28,move=t.battleMoves+486*12,evo=p.evolutions-0x08000000+5*8;
 edited[species]=99;edited[species+6]=23;edited[move+1]=57;edited[move+2]=23;v.setUint16(evo+2,18,true);v.setUint16(t.items+13*44+16,123,true);
 const candidate=await makePokedaisyKit(src,edited,md);assert.equal(candidate.evolution.probeLevel,18);assert.equal(candidate.edits.speciesRows,1);assert.equal(candidate.edits.moveRows,1);assert.equal(candidate.edits.evolutionRows,1);assert.equal(candidate.edits.itemRows,1);assert.equal(candidate.facts.sha1,digest('sha1',edited));assert.equal(digest('sha256',src),p.sha256);assert.match(candidate.manifest,/probeLevel = 18/);assert(!candidate.manifest.includes(original.facts.sha1));assert(candidate.blob.size<4096);
 const reject=edited.slice();reject[move+2]=18;await assert.rejects(makePokedaisyKit(src,reject,md),/Invalid move type/);
 const pointer=edited.slice();pointer[328]^=4;await assert.rejects(makePokedaisyKit(src,pointer,md),/owner changed/);
 const outside=edited.slice();outside[0x200]^=1;await assert.rejects(makePokedaisyKit(src,outside,md),/Unverified edit/);
 const beyond=edited.slice();beyond[t.battleMoves+487*12+1]^=1;await assert.rejects(makePokedaisyKit(src,beyond,md),/Unverified edit/);
 const changedSource=src.slice();changedSource[0x200]^=1;await assert.rejects(makePokedaisyKit(changedSource,edited,md),/exact supported stock/);
});

test('Heart & Soul inherits an exact expansion profile, not the stock Emerald layout',async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js'),p=POKEDAISY_HACK_PROFILES.find(p=>p.hns);
 assert.equal(p.base,'heart_and_soul');assert.equal(p.kind,'HEART_AND_SOUL');assert.equal(p.tables.speciesStride,268);assert.equal(p.tables.moveStride,68);assert.equal(p.tables.speciesCount,1573);assert.equal(p.tables.moveCount,901);
});
test('actual private Heart & Soul edited expansion data retains native evolution and runtime layout',{skip:!process.env.PB_PD_HNS},async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js'),p=POKEDAISY_HACK_PROFILES.find(p=>p.hns),src=new Uint8Array(fs.readFileSync(process.env.PB_PD_HNS)),t=p.tables;
 assert.equal(digest('sha256',src),p.sha256);
 const a=await makePokedaisyKit(src,src,md);assert.deepEqual(a.evolution,{scheme:'HNS_INHERITED',edgeCount:725,sourceCount:535});assert.equal(a.edits.changedBytes,0);
 const edited=src.slice(),sv=new DataView(edited.buffer),species=t.species+t.speciesStride,move=t.moves+33*t.moveStride+10;
 edited[species]=99;edited[species+6]=19;edited.fill(0,species+44,species+57);edited[species+44]=187;edited[species+45]=255;
 const beforeBits=sv.getUint16(move,true);sv.setUint16(move,(beforeBits&0x60)|19|(57<<7),true);
 const r=await makePokedaisyKit(src,edited,md);assert.equal(r.edits.nameRows,1);assert.equal(r.edits.moveRows,1);assert.equal(r.edits.speciesRows,1);assert.deepEqual(r.evolution,a.evolution);assert.equal(r.facts.sha1,digest('sha1',edited));assert.equal(readZipManifest(new Uint8Array(await r.blob.arrayBuffer())),r.manifest);
 assert.match(r.manifest,/kind = "HEART_AND_SOUL"/);assert.match(r.manifest,/base = "heart_and_soul"/);assert.match(r.manifest,/speciesStride = 268/);assert.match(r.manifest,/movePacked = true/);assert.match(r.manifest,/\[19, "Fairy"\]/);assert(!r.manifest.includes('evoLayout'));assert(!r.manifest.includes('shinyBelow'));assert(!r.manifest.includes('pokemonStoragePtr'));
 const owner=edited.slice();owner[0x1bc]^=4;await assert.rejects(makePokedaisyKit(src,owner,md),/owner changed/);
 const category=edited.slice();category[move]^=0x20;await assert.rejects(makePokedaisyKit(src,category,md),/preserve category/);
 const wrongType=edited.slice();wrongType[species+6]=10;await assert.rejects(makePokedaisyKit(src,wrongType,md),/Invalid Heart & Soul/);
 const evo=edited.slice();evo[species+0xa4]^=4;await assert.rejects(makePokedaisyKit(src,evo,md),/Unverified edit/);
 const blank=edited.slice(),blankId=Array.from({length:t.speciesCount-1},(_,i)=>i+1).find(i=>!src[t.species+i*t.speciesStride]);assert(blankId);blank[t.species+blankId*t.speciesStride]=1;await assert.rejects(makePokedaisyKit(src,blank,md),/Unverified edit/);
 assert.equal(digest('sha256',src),p.sha256);
 if(process.env.PB_PD_HNS_RECEIPT){fs.writeFileSync(process.env.PB_PD_HNS_RECEIPT+'.pdkit',new Uint8Array(await r.blob.arrayBuffer()));fs.writeFileSync(process.env.PB_PD_HNS_RECEIPT+'.gba',edited);}
});

test('Radical Red exact profile uses the supported CFRU runtime, never stock FireRed',async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js'),p=POKEDAISY_HACK_PROFILES.find(p=>p.rr);
 assert.equal(p.base,'radical_red_v4_1');assert.equal(p.kind,'RADICAL_RED');assert.equal(p.tables.speciesCount,1376);assert.equal(p.tables.moveCount,1004);assert.equal(p.tables.itemCount,750);
});
test('actual private Radical Red preserves native CFRU evolution, supports extended moves and item prices',{skip:!process.env.PB_PD_RR},async()=>{
 const {POKEDAISY_HACK_PROFILES}=await import('../dist/pokedaisy-kit.js'),p=POKEDAISY_HACK_PROFILES.find(p=>p.rr),src=new Uint8Array(fs.readFileSync(process.env.PB_PD_RR)),t=p.tables;
 assert.equal(digest('sha256',src),p.sha256);assert.equal(digest('sha1',src),'964f951a0fdaf209e4ea1344883ef0d557bb3a80');
 const a=await makePokedaisyKit(src,src,md);assert.deepEqual(a.evolution,{scheme:'RR_INHERITED',edgeCount:592,sourceCount:500});
 const e=src.slice(),species=t.baseStats+925*28,move=t.battleMoves+825*12,item=t.items+747*44;
 e[species]=99;e[species+6]=23;e[move+1]=57;e[move+2]=12;new DataView(e.buffer).setUint16(item+16,123,true);
 const r=await makePokedaisyKit(src,e,md);assert.equal(r.edits.speciesRows,1);assert.equal(r.edits.moveRows,1);assert.equal(r.edits.itemRows,1);assert.deepEqual(r.evolution,a.evolution);assert.equal(r.facts.sha1,digest('sha1',e));assert.equal(readZipManifest(new Uint8Array(await r.blob.arrayBuffer())),r.manifest);
 assert.match(r.manifest,/kind = "RADICAL_RED"/);assert.match(r.manifest,/base = "radical_red_v4_1"/);assert.match(r.manifest,/moveNameLength = 17/);assert.match(r.manifest,/moveCount = 1004/);assert(!r.manifest.includes('evoLayout'));assert(!r.manifest.includes('shinyBelow'));
 const bad=e.slice();bad[move+2]=18;await assert.rejects(makePokedaisyKit(src,bad,md),/Invalid Radical Red move type/);
 for(const offset of [0x144,0xbfaa4,0x42f6c]){const moved=e.slice();moved[offset]^=4;await assert.rejects(makePokedaisyKit(src,moved,md),/owner changed/);}
 for(const offset of [t.evolutions+16*8+2,t.moves+825*17,t.items+750*44+16,t.battleMoves+1004*12+1,0x200]){
  const unsafe=e.slice();unsafe[offset]^=1;await assert.rejects(makePokedaisyKit(src,unsafe,md),/Unverified edit/);
 }
 assert.equal(digest('sha256',src),p.sha256);
 if(process.env.PB_PD_RR_RECEIPT){fs.writeFileSync(process.env.PB_PD_RR_RECEIPT+'.pdkit',new Uint8Array(await r.blob.arrayBuffer()));fs.writeFileSync(process.env.PB_PD_RR_RECEIPT+'.gba',e);}
});
