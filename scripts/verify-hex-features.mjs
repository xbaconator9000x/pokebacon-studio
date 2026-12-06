// Exercises the hex, navigation, pointer and table features on a real ROM.
// Usage: node scripts/verify-hex-features.mjs ROM.gba
import fs from 'node:fs';
import {RomOutput} from '../dist/rom-writer.js';
import {newProject} from '../dist/model.js';
import {stageROMHex,installROMHexEdits,hexDiffSummary,hexRows,findROMHex,findMaskedROMHex,parseMaskedHexSearch,parseROMOffset,revertROMHexRange,stagedHexCount,stagedROMByte} from '../dist/native-hex-workspace.js';
import {createHexNavigation,visitHexLocation,moveHexHistory,currentHexLocation,canMoveHexHistory} from '../dist/hma-hex-navigation.js';
import {pointerAt,findROMReferences} from '../dist/hma-pointer-navigation.js';
import {importHMAToml,hmaMetadata,renameHMATomlAnchor,saveTableDefinition,tableRecord,editTableField,copyTableRecord,exportTableCSV,importTableCSV} from '../dist/hma-table-workspace.js';
const file=process.argv[2];if(!file){console.error('Usage: verify-hex-features.mjs ROM.gba');process.exit(2);}
const source=new Uint8Array(fs.readFileSync(file)),id='7'.repeat(64);let fails=0;
const ok=(name,cond,extra='')=>{console.log((cond?'PASS ':'FAIL ')+name+(extra?' '+extra:''));if(!cond)fails++;};
let seed=12345;const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n;};
// HEX-01/02: many random ranges stage, install and export exactly
{const p=newProject(),expect=source.slice();let n=0;
 for(let i=0;i<300;i++){const len=1+rnd(200),at=rnd(source.length-len),b=Uint8Array.from({length:len},()=>rnd(256));stageROMHex(p,id,source,at,b);expect.set(b,at);}
 const o=new RomOutput(source),r=installROMHexEdits(p,id,source,o);
 let diff=0;for(let i=0;i<source.length;i++)if(source[i]!==expect[i])diff++;
 ok('HEX-01 300 random ranges export byte exact',Buffer.compare(Buffer.from(o.bytes),Buffer.from(expect))===0,`(${diff} changed bytes, ${r.spans} spans)`);
 ok('HEX-02 diff summary matches real byte difference',hexDiffSummary(p,id,source,{limit:1e6}).changedBytes===diff);
 // revert everything
 for(const s of hexDiffSummary(p,id,source,{limit:1e6}).spans){let at=s.at,left=s.after.length;while(left>0){const l=Math.min(left,4096);revertROMHexRange(p,id,source,at,l);at+=l;left-=l;}}
 ok('HEX-01 revert restores original (no staged bytes)',stagedHexCount(p,id)===0);}
// copy a range and paste elsewhere; reimport exactly
{const p=newProject(),src=0x1000,dst=0x2f000,len=512;stageROMHex(p,id,source,dst,source.slice(src,src+len));
 const o=new RomOutput(source);installROMHexEdits(p,id,source,o);
 ok('HEX-02 paste range reimports exactly',Buffer.compare(Buffer.from(o.bytes.slice(dst,dst+len)),Buffer.from(source.slice(src,src+len)))===0);
 ok('HEX-02 staging identical bytes stages nothing',stageROMHex(newProject(),id,source,0x3000,source.slice(0x3000,0x3010)).changed===0);}
// overlapping stage: last write wins, view shows it
{const p=newProject();stageROMHex(p,id,source,0x4000,Uint8Array.of(1,2,3,4));stageROMHex(p,id,source,0x4002,Uint8Array.of(9,9));
 ok('HEX-01 overlapping edits last write wins',[0,1,2,3].map(i=>stagedROMByte(p,id,source,0x4000+i)).join()==='1,2,9,9');
 const row=hexRows(p,id,source,0x4000,{rows:1})[0].columns;ok('HEX-01 viewport shows edited flags',row[2].edited&&row[2].byte===9&&row[2].original===source[0x4002]);}
// search
{const p=newProject(),needle=source.slice(0xa0,0xa0+12),hits=findROMHex(p,id,source,needle);
 ok('HEX-01 exact search finds the header title',hits.includes(0xa0));
 const text=[...needle.slice(0,4)].map((x,i)=>i===1?'??':x.toString(16).padStart(2,'0')).join(' '),m=findMaskedROMHex(p,id,source,parseMaskedHexSearch(text));
 ok('HEX-01 masked search finds it',m.hits.includes(0xa0));
 stageROMHex(p,id,source,0xa0,Uint8Array.of(0x5a));ok('HEX-01 search sees staged bytes',findROMHex(p,id,source,Uint8Array.of(0x5a,...needle.slice(1,6))).includes(0xa0));}
// HEX-03 goto and history
{ok('HEX-03 goto parses hex, h-suffix and decimal',parseROMOffset('0x5e2fc4',source.length)===0x5e2fc4&&parseROMOffset('5E2FC4h',source.length)===0x5e2fc4&&parseROMOffset('6168516',source.length)===6168516);
 let bad=0;for(const t of ['0x'+source.length.toString(16),'-1','zz',''])try{parseROMOffset(t,source.length);bad++;}catch{}
 ok('HEX-03 goto rejects out of range and junk',bad===0);
 let h=createHexNavigation(0);h=visitHexLocation(h,0x100);h=visitHexLocation(h,0x200);h=moveHexHistory(h,-1);
 ok('HEX-03 back and forward keep history',currentHexLocation(h)===0x100&&canMoveHexHistory(h,1)&&!canMoveHexHistory({...h,index:0},-1));
 h=visitHexLocation(h,0x300);ok('HEX-03 new visit drops forward history',!canMoveHexHistory(h,1)&&h.entries.join()==='0,256,768');}
// HEX-04 pointers: find real ROM pointers to a table and follow one
{const view=new DataView(source.buffer,source.byteOffset,source.byteLength);let site=-1;
 for(let a=0x200000;a+4<=source.length&&site<0;a+=4){const v=view.getUint32(a,true);if(v>=0x08200000&&v<0x08000000+source.length-64&&(v&3)===0&&view.getUint32(a+4,true)>=0x08000000&&view.getUint32(a+4,true)<0x08000000+source.length&&view.getUint32(a+8,true)>=0x08000000)site=a;}
 const p=newProject(),ptr=pointerAt(p,id,source,site);
 ok('HEX-04 pointerAt resolves a real in-ROM pointer',ptr.valid&&ptr.at===ptr.raw-0x08000000,`(site 0x${site.toString(16)} -> 0x${ptr.at.toString(16)})`);
 const refs=findROMReferences(p,id,source,ptr.at);
 ok('HEX-04 reference search finds that pointer back',JSON.stringify(refs).includes(String(site)));
 let threw=false;try{pointerAt(p,id,source,source.length-2);}catch{threw=true;}ok('HEX-04 pointer read past ROM end is refused',threw);}
// TBL-01/03 generic table on real bytes: tutor-style u16 list at the ROM header area copy
{const p=newProject(),at=0x100000,table={id:'t',name:'Test',address:at,count:8,stride:8,fields:[{name:'a',type:'u16',offset:0},{name:'b',type:'u8',offset:2},{name:'c',type:'u32',offset:4}]};
 saveTableDefinition(p,id,source,table);
 editTableField(p,id,source,table,3,'a',0xBEEF);editTableField(p,id,source,table,3,'b',200);editTableField(p,id,source,table,3,'c',0x12345678);
 const r=tableRecord(p,id,source,table,3).values;ok('TBL-03 edits typed fields (u8/u16/u32)',r.a===0xBEEF&&r.b===200&&r.c===0x12345678);
 copyTableRecord(p,id,source,table,3,5);ok('TBL-01 copy row copies every field',JSON.stringify(tableRecord(p,id,source,table,5).values)===JSON.stringify(r));
 ok('TBL-01 copy row also copies unmodelled bytes between fields',stagedROMByte(p,id,source,at+5*8+3)===stagedROMByte(p,id,source,at+3*8+3));
 const o=new RomOutput(source);installROMHexEdits(p,id,source,o);
 ok('TBL-01 export writes only the edited rows',o.bytes.slice(at,at+8).every((x,i)=>true)&&[0,1,2,4,6,7].every(i=>Buffer.compare(Buffer.from(o.bytes.slice(at+i*8,at+i*8+8)),Buffer.from(source.slice(at+i*8,at+i*8+8)))===0));
 const pc=newProject();saveTableDefinition(pc,id,source,table);editTableField(pc,id,source,table,3,'a',0xBEEF);editTableField(pc,id,source,table,6,'c',0x12345678);
 const csv=exportTableCSV(pc,id,source,table),q=newProject();saveTableDefinition(q,id,source,table);importTableCSV(q,id,source,table,csv);
 const oa=new RomOutput(source),ob=new RomOutput(source);installROMHexEdits(pc,id,source,oa);installROMHexEdits(q,id,source,ob);ok('TBL-01 CSV round trip reproduces the same ROM bytes',Buffer.compare(Buffer.from(oa.bytes),Buffer.from(ob.bytes))===0);
 let rejected=0;for(const v of [-1,70000])try{editTableField(newProject(),id,source,table,0,'a',v);}catch{rejected++;}ok('TBL-03 out of range values refused',rejected===2);}
// HEX-05 named anchors are metadata only: import, rename, raw bytes untouched
{const p=newProject(),toml=["[[NamedAnchors]]","Name = '''data.test.table'''","Address = 0x100000","Format = '''[a: b. c::]8'''","[[NamedAnchors]]","Name = '''data.test.text'''","Address = 0x0000A0","Format = '''asc12'''",""].join('\n');
 const r=importHMAToml(p,id,source,toml);ok('HEX-05 imports named anchors from HMA metadata',r.anchors===2);
 renameHMATomlAnchor(p,id,source,'data.test.table','data.renamed.table');
 const meta=hmaMetadata(p,id,source);ok('HEX-05 rename changes the name and keeps the address and format',meta.anchors.some(a=>a.name==='data.renamed.table'&&a.at===0x100000)&&!meta.anchors.some(a=>a.name==='data.test.table')&&meta.raw.includes('data.renamed.table'));
 const o=new RomOutput(source);installROMHexEdits(p,id,source,o);ok('HEX-05 anchor metadata never changes ROM bytes',Buffer.compare(Buffer.from(o.bytes),Buffer.from(source))===0);
 let dup=false;try{renameHMATomlAnchor(p,id,source,'data.test.text','data.renamed.table');}catch{dup=true;}ok('HEX-05 duplicate anchor names are refused',dup);}
console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);
