import test from 'node:test';
import assert from 'node:assert/strict';
import {makeZip} from '../dist/zip.js';
import {readSourceZip,sourceText,sourceBytes} from '../dist/source-archive.js';

const empty = new Uint8Array();
const archive = async entries => new Uint8Array(await makeZip(entries).arrayBuffer());

test('ordinary ZIP directory placeholders do not count against the source file cap', async()=>{
 const entries = Array.from({length:40000},(_,i)=>['root/d'+i+'/',empty]);
 entries.push(['root/Makefile',sourceBytes('build target')]);
 const result=await readSourceZip(await archive(entries));
 assert.equal(result.size,1);
 assert.equal(sourceText(result.get('Makefile')),'build target');
});

test('the actual file cap is enforced, even when filtered output would fit', async()=>{
 const entries = Array.from({length:40001},(_,i)=>['root/build/f'+i+'.o',empty]);
 await assert.rejects(readSourceZip(await archive(entries)),/40,000 files/);
});

test('ZIP64 sentinel and multi-volume archives remain refused', async()=>{
 const bytes=await archive([['root/Makefile',sourceBytes('make')]]);
 const zip64=bytes.slice(), multivolume=bytes.slice();
 new DataView(zip64.buffer).setUint16(zip64.length-22+10,65535,true);
 new DataView(multivolume.buffer).setUint16(multivolume.length-22+4,1,true);
 await assert.rejects(readSourceZip(zip64),/without ZIP64/);
 await assert.rejects(readSourceZip(multivolume),/without ZIP64/);
});
