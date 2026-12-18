import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GbaMaps} from '../dist/rom.js';
import {decodeScriptText,disassembleScript} from '../dist/script-engine.js';
import {dialogueParts} from '../dist/native-dialogue-writer.js';
import {HNS206_ANIMATION_SOURCE} from '../dist/hns206-tile-animation.js';

const [original,edited]=process.argv.slice(2);
if(!original||!edited)throw Error('Usage: node scripts/verify-hns206-animated-route-export.mjs ORIGINAL.gba EDITED.gba');
const a=new Uint8Array(fs.readFileSync(original)),b=new Uint8Array(fs.readFileSync(edited));
assert.equal(createHash('sha256').update(a).digest('hex'),HNS206_ANIMATION_SOURCE);
assert.equal(a.length,b.length);
const ar=await new GbaMaps(a).discover(),br=await new GbaMaps(b).discover();

const am=ar.byKey('0.21'),bm=br.byKey('0.21');
assert.ok(am&&bm,'Route 39 must reimport');
assert.deepEqual(ar.events(am),br.events(bm),'Map events must remain in place');
assert.deepEqual(ar.blocks(am),br.blocks(bm),'Tile grid and collision must not change');
assert.deepEqual([am.layout.primary,am.layout.secondary],[bm.layout.primary,bm.layout.secondary]);
const callbacks=[am.layout.primary,am.layout.secondary].map(at=>ar.u32(at+20));
assert.ok(callbacks.some(Boolean),'This test must exercise a native animated tileset');
assert.deepEqual(callbacks,[bm.layout.primary,bm.layout.secondary].map(at=>br.u32(at+20)));
const sign=ar.events(am).signs.find(o=>o.x===25&&o.y===17);
assert.ok(sign?.script,'Original MooMoo Farm sign not found');
const before=disassembleScript(a,sign.script,ar.engine,true).texts,after=disassembleScript(b,sign.script,br.engine,true).texts;
assert.equal(before.length,1);assert.equal(after.length,1);
assert.notEqual(before[0].text,after[0].text);
assert.ok(after[0].text.startsWith('Farm notice'));
assert.deepEqual(after[0].references,before[0].references);
const controls=r=>dialogueParts(r).filter(p=>p.kind!=='text').map(p=>p.raw);
assert.deepEqual(controls(before[0].text),controls(after[0].text));
const allowed=new Set(before[0].references.flatMap(ref=>[ref,ref+1,ref+2,ref+3]));
const len=decodeScriptText(b,after[0].address).length;
for(let j=0;j<len;j++)allowed.add(after[0].address+j);
let n=0;
for(let j=0;j<a.length;j++)if(a[j]!==b[j]){assert.ok(allowed.has(j),'Unexpected changed byte at '+j.toString(16));n++;}
assert.ok(n>0);
console.log('Route 39 reimport: original animation callbacks, tiles, collision and event records unchanged; only permitted sign text bytes changed.');
