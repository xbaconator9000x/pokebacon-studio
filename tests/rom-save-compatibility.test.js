import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gbaHeaderChecksum,scanSaveMarkers,inspectRomSaveCompatibility,formatRomSaveCompatibility,reviewedSaveExportStem,applyReviewedSaveCompatibility} from '../dist/rom-save-compatibility.js';
import {RomOutput,buildRom} from '../dist/rom-writer.js';
import {GbaMaps} from '../dist/rom.js';
const BPYE='a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74',BPEE='73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64';
const digest=b=>createHash('sha256').update(b).digest('hex');
const rom=code=>{const b=new Uint8Array(1024);b.set(new TextEncoder().encode(code),0xac);b.set(new TextEncoder().encode('FLASH1M_V103'),0x200);b[0xbd]=gbaHeaderChecksum(b);return b;};

test('unknown custom game code and marker are advisory only; marker does not authorize a header rewrite',async()=>{
 const original=rom('TEST'),r=inspectRomSaveCompatibility(original);
 assert.equal(r.code,'TEST');assert.equal(r.checksumValid,true);assert.deepEqual(r.markers,['FLASH1M_V103']);
 assert.equal(r.reviewed128K,false);assert.equal(r.legacyC27,false);assert.match(formatRomSaveCompatibility(r),/does not confirm actual emulator storage/);
 assert.equal(inspectRomSaveCompatibility(original,BPYE).legacyC27,false);
 const out=new RomOutput(original);assert.equal(await applyReviewedSaveCompatibility(original,'unreviewed',out,'preserve'),null);
 await assert.rejects(applyReviewedSaveCompatibility(original,BPYE,out,'c27-bpee'),/exact reviewed legacy/);
 assert.deepEqual(out.bytes,original);assert.equal(out.writes.length,0);
 assert.equal(reviewedSaveExportStem('My Hack BPYE','preserve'),'My Hack BPYE');assert.equal(reviewedSaveExportStem('C27-BPYE','c27-bpee'),'C27-BPEE');assert.equal(reviewedSaveExportStem('My Hack','c27-bpee'),'My Hack_BPEE');
});
test('bad header checksum, multiple and missing save markers are explicit, not guessed',()=>{
 const b=rom('TEST');b[0xbd]^=1;b.set(new TextEncoder().encode('SRAM_V113'),0x220);assert.deepEqual(scanSaveMarkers(b),['FLASH1M_V103','SRAM_V113']);
 const r=inspectRomSaveCompatibility(b);assert.equal(r.checksumValid,false);assert.match(formatRomSaveCompatibility(r),/Multiple save-driver marker types/);
 const absent=new Uint8Array(1024);assert.equal(inspectRomSaveCompatibility(absent).markers.length,0);assert.match(formatRomSaveCompatibility(inspectRomSaveCompatibility(absent)),/does not mean the game has no save system/);
});
test('compiled and source-built save screens show the advisory, and the reviewed legacy choice is opt-in',()=>{
 const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),source=fs.readFileSync(new URL('../dist/source-ui.js',import.meta.url),'utf8');
 assert.match(app,/inspectRomSaveCompatibility\(romSession\.reader\.bytes,romSession\.id\)/);
 assert.match(app,/id="reviewedC27Bpee">/);assert.doesNotMatch(app,/id="reviewedC27Bpee" checked/);
 assert.match(app,/saveCompatibility:\$\('#reviewedC27Bpee'\)\?\.checked\?'c27-bpee':'preserve'/);
 assert.match(source,/formatRomSaveCompatibility\(saveReport\)/);assert.match(source,/The source build’s header is preserved/);
});
test('optional exact private legacy conversion is two bytes and reproduces canonical BPEE; conflicts refuse atomically',{skip:!process.env.PB_C27_TITLE_BPYE},async()=>{
 const bytes=new Uint8Array(fs.readFileSync(process.env.PB_C27_TITLE_BPYE));assert.equal(digest(bytes),BPYE);
 const r=inspectRomSaveCompatibility(bytes,BPYE);assert.equal(r.legacyC27,true);assert.equal(r.reviewed128K,true);
 const out=new RomOutput(bytes);const text=await applyReviewedSaveCompatibility(bytes,BPYE,out,'c27-bpee');assert.match(text,/BPYE → BPEE/);assert.equal(digest(out.bytes),BPEE);assert.equal(digest(bytes),BPYE);assert.deepEqual(out.writes,[{address:0xae,length:1},{address:0xbd,length:1}]);
 assert.equal(inspectRomSaveCompatibility(out.bytes,BPEE).canonicalC27,true);
 const conflict=new RomOutput(bytes);conflict.write(0xae,bytes.subarray(0xae,0xaf));const before=conflict.bytes.slice();await assert.rejects(applyReviewedSaveCompatibility(bytes,BPYE,conflict,'c27-bpee'),/owns the reviewed ROM header/);assert.deepEqual(conflict.bytes,before);assert.equal(conflict.writes.length,1);
 const reader=await new GbaMaps(bytes).discover(),project={maps:[],assets:[],links:[]};const result=await buildRom(project,reader,{sourceId:BPYE,renderMap(){assert.fail('No map change');},saveCompatibility:'c27-bpee'});assert.equal(digest(result.bytes),BPEE);assert.equal(result.romIntegrity.unchangedOutsideDeclaredWrites,true);assert.equal(result.saveCompatibility,'c27-bpee');assert.equal(digest(reader.bytes),BPYE);
});
