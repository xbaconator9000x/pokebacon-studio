import test from 'node:test';
import assert from 'node:assert/strict';
import {findBadgeArt,validateBadgeEdits,installBadgeArt,badgeColours,gbaBadgeColour} from '../dist/trainer-badges.js';
import {RomOutput} from '../dist/rom-writer.js';
import {compressSpriteLZ,encodeSpritePalette,encodeSprite4bpp} from '../dist/native-sprites.js';
const A=[
 [0xc4418,'114c226811495018007800282ad01049104bd018007880004018006800216022ddf77efa0c4830212022ddf779fa20680a494018007800282fd0094810212022ddf76efa29e00000'],
 [0xc4460,'e89c03022a050000e4fa560835050000'],
 [0xc4474,'34050000acf456081049114bd018007880004018006800216022ddf753fa0d4830212022ddf74efa20680b4940180078002804d0094810212022ddf743fa084840212022ddf73efa3be00000f8fa560835050000'],
 [0xc44c8,'0cf5560834050000ccf456082cf55608'],
 [0xc2bd0,'04480168044a8818007800280ad00348034a32e0e89c03022a050000'],
 [0xc2bf0,'a81300000148024a27e0000014f85608a8130000'],
 [0xc2c4a,'891824f220fa0ce00000e89c0302']
];
const ptr=(b,a,p)=>new DataView(b.buffer).setUint32(a,0x08000000+p,true);
function fixture(){
 const b=new Uint8Array(16*1024*1024);b.fill(255);
 b.set([66,80,69,69],0xac);b[0xbc]=0;
 for(const[a,h]of A)b.set(Buffer.from(h,'hex'),a);
 ptr(b,0xc4470,0x56f4ec);ptr(b,0xc2bec,0x56f5cc);
 const colours=Array.from({length:16},(_,i)=>i?'#ff0000':'#123456');
 b.set(encodeSpritePalette(colours),0x56f4ec);
 b.set(encodeSpritePalette(colours),0x56f50c);
 const pixels=Uint8Array.from({length:2048},(_,i)=>((i>>4)+i)%16);
 b.set(compressSpriteLZ(encodeSprite4bpp(pixels,128,16)),0x56f5cc);
 return b;
}
test('reads the exact native 8-badge sheet and shared palette',()=>{
 const source=fixture(),art=findBadgeArt(source);
 assert.equal(art.frames.length,8);assert.ok(art.frames.every(f=>f.length===256));
 assert.equal(art.frames[0][16],8);assert.equal(art.frames[1][0],1);
 assert.equal(gbaBadgeColour('#123456'),'#103152');
 assert.equal(badgeColours(art,{colours:{1:'#0000ff'}})[1],'#0000ff');
});
test('writes and reopens native badge-only palette and pixels without changing source/card/Kanto bytes',()=>{
 const source=fixture(),orig=source.slice(),art=findBadgeArt(source),out=new RomOutput(source);
 const f=art.frames[3].slice();f[0]=6;f[111]=3;
 const reports=installBadgeArt(out,source,{frames:{3:f},colours:{5:'#00ff00'}});
 assert.equal(reports.length,2);assert.deepEqual(source,orig);
 const saved=findBadgeArt(out.bytes);assert.deepEqual(saved.frames[3],f);assert.equal(saved.colours[5],'#00ff00');
 assert.deepEqual(saved.frames[7],art.frames[7]);assert.equal(saved.colours[0],art.colours[0]);
 assert.deepEqual(out.bytes.slice(0x56f4ec,0x56f5cc),source.slice(0x56f4ec,0x56f5cc));
 assert.deepEqual(out.bytes.slice(0xc44c8,0xc44d8),source.slice(0xc44c8,0xc44d8));
 const ranges=out.writes.map(w=>[w.address,w.address+w.length]);
 for(let i=0;i<source.length;i++)if(source[i]!==out.bytes[i])assert.ok(ranges.some(([s,e])=>i>=s&&i<e),'unexpected write at '+i);
 assert.ok(out.allocations.every(a=>a.address>=0xe3df64));
 assert.equal(out.bytes.length,source.length);
});
test('refuses wrong games, altered code, wrong literal and unsafe palette edits',()=>{
 for(const [at,val]of [[0xac,65],[0xbc,1],[0xc443e,0],[0xc44c8,0],[0xc2bec,0],[0x56f4ed,255]]){
  const src=fixture();src[at]=val;assert.equal(findBadgeArt(src),null);
  assert.throws(()=>installBadgeArt(new RomOutput(src),src,{colours:{1:'#123456'}}),/not identified/);
 }
 for(const e of [{colours:{0:'#ffffff'}},{colours:{16:'#000000'}},{frames:{8:Array(256).fill(1)}},{frames:{1:Array(255).fill(1)}},{frames:{0:Array(256).fill(16)}},{left:1}])assert.throws(()=>validateBadgeEdits(e));
 const s=fixture(),o=new RomOutput(s);o.int(0xc4470,0x08100000);
 assert.throws(()=>installBadgeArt(o,s,{colours:{1:'#123456'}}),/Another ROM edit/);
});

test('validates empty recess frame indices and matches only the badge silhouette',async()=>{
 const {matchingBadgeRecess}=await import('../dist/trainer-badges.js');
 const blank=Array(256).fill(10),background=Array.from({length:256},(_,i)=>i%32<16?10:11),frame=Array(256).fill(0);
 for(let y=6;y<10;y++)for(let x=6;x<10;x++)frame[y*16+x]=3;
 const art={frames:[frame],recesses:[blank],recessBackground:[background],profile:{recessBlank:10,recessInk:1}};
 const r=matchingBadgeRecess(art,{},0);assert.equal(r[6*16+6],1);assert.equal(r[7*16+7],10);assert.equal(r[5*16+7],background[5*16+7]);
 assert.doesNotThrow(()=>validateBadgeEdits({recesses:{0:r}}));assert.throws(()=>validateBadgeEdits({recesses:{0:[10]}}));
});
