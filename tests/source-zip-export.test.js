import test from 'node:test';
import assert from 'node:assert/strict';
import {packSourceZip} from '../dist/source-project.js';
import {makeZip,makeZipAsync} from '../dist/zip.js';
import {readSourceZip,sourceBytes,SOURCE_LIMIT} from '../dist/source-archive.js';

function directoryMethods(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),end=bytes.length-22;
 let p=v.getUint32(end+16,true),methods=[];
 while(p<end){assert.equal(v.getUint32(p,true),0x02014b50);methods.push(v.getUint16(p+10,true));p+=46+v.getUint16(p+28,true)+v.getUint16(p+30,true)+v.getUint16(p+32,true);}
 return methods;
}
const manyFiles=()=>new Map([
 ['Makefile',sourceBytes('ROM_NAME = pokefirered')],
 ['empty',new Uint8Array()],
 ...Array.from({length:1050},(_,i)=>['src/component'+i+'.c',sourceBytes('/* example '+i+' */\n'+'int example;\n'.repeat(60))])
]);
test('compact many-file export round-trips every entry with conventional ZIP methods and batched yields',async()=>{
 const files=manyFiles(),plain=makeZip([...files]);let yields=0,progress=0;
 const zip=await packSourceZip(files,{yieldTask:async()=>{yields++;},progress:()=>{progress++;}}),bytes=new Uint8Array(await zip.arrayBuffer());
 const methods=directoryMethods(bytes);
 assert.ok(methods.includes(0));assert.ok(methods.includes(8));
 assert.ok(zip.size<plain.size/3,`${zip.size} vs ${plain.size}`);
 assert.ok(yields<files.size*2);assert.ok(progress<files.size/8);
 assert.deepEqual(await readSourceZip(bytes),files);
});
test('older WebView without raw deflate safely writes stored ZIP without altering bytes',async()=>{
 const files=manyFiles();let compressorCalls=0;
 const zip=await packSourceZip(files,{yieldTask:async()=>{},compressorFactory:()=>{compressorCalls++;throw Error('unsupported');}}),bytes=new Uint8Array(await zip.arrayBuffer());
 assert.equal(compressorCalls,1);assert.ok(directoryMethods(bytes).every(m=>m===0));
 assert.deepEqual(await readSourceZip(bytes),files);
});
test('source ZIP refuses exports the existing importer cannot re-open',async()=>{
 const empty=new Uint8Array();
 await assert.rejects(packSourceZip(new Map(Array.from({length:40001},(_,i)=>['src/'+i,empty]))),/40,000 files/);
 await assert.rejects(packSourceZip(new Map([['../escaped',empty]])),/Unsafe source path/);
 await assert.rejects(packSourceZip(new Map([['huge',new Uint8Array(32*1024*1024+1)]])),/32 MB/);
 const chunk=new Uint8Array(32*1024*1024);
 await assert.rejects(packSourceZip(new Map(Array.from({length:9},(_,i)=>['src/'+i,chunk]))),/256 MB/);
});
test('existing ROM archive option still uses raw deflate for all entries',async()=>{
 const files=new Map([['one.gba',new Uint8Array(384)],['EDITING.txt',sourceBytes('read me')]]),bytes=new Uint8Array(await(await makeZipAsync([...files],{yieldTask:async()=>{}})).arrayBuffer());
 assert.deepEqual(directoryMethods(bytes),[8,8]);
 // Existing importer excludes a .gba at archive root; verify exact retained text.
 assert.deepEqual(await readSourceZip(bytes),new Map([['EDITING.txt',files.get('EDITING.txt')]]));
});
