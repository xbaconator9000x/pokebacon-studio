import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {TUTORIALS} from '../dist/tutorials.js';import {markdown} from '../scripts/build-tutorials.mjs';
test('tutorials are complete and cached offline',()=>{
 assert.ok(TUTORIALS.length>=6);const ids=new Set();
 for(const t of TUTORIALS){assert.ok(t.id&&t.title&&t.intro&&t.why&&t.steps.length>=3,t.id);assert.ok(!ids.has(t.id));ids.add(t.id);}
 const sw=readFileSync('dist/sw.js','utf8');assert.ok(sw.includes("'./tutorials.html'")&&sw.includes("'./tutorials.js'"));
});
test('public tutorial text has no em dashes and docs copy is current',()=>{
 const all=JSON.stringify(TUTORIALS);assert.ok(!all.includes('\u2014'));
 assert.equal(readFileSync('docs/tutorials/README.md','utf8'),markdown(),'run node scripts/build-tutorials.mjs');
});
