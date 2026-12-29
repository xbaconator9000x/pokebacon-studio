import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {PARTS} from '../dist/manual.js';import {markdown} from '../scripts/build-manual.mjs';
test('manual is complete, images exist, no em dashes',()=>{
 const ids=new Set();let n=0;
 for(const p of PARTS)for(const c of p.chapters){assert.ok(c.id&&c.title&&c.intro,c.id);assert.ok(!ids.has(c.id));ids.add(c.id);
  assert.ok((c.steps?.length||0)+(c.sections?.length||0)>0,c.id);for(const i of c.imgs||[]){n++;assert.ok(existsSync('dist/manual-img/'+i.src),i.src);}}
 assert.ok(ids.size>=20&&n>=10);assert.ok(!JSON.stringify(PARTS).includes('\u2014'));
});
test('manual is cached offline and docs copy is current',()=>{
 const sw=readFileSync('dist/sw.js','utf8');assert.ok(sw.includes("'./manual.html'")&&sw.includes("'./manual.js'"));
 assert.equal(readFileSync('docs/manual/README.md','utf8'),markdown(),'run node scripts/build-manual.mjs');
});
test('a project can hold 300 maps from a ROM import',async()=>{
 const {GbaMaps}=await import('../dist/rom.js');const src=readFileSync('dist/rom-import.js','utf8');
 assert.ok(!/length>80/.test(src)&&src.includes('MAX_MAPS=300'));
 const m=readFileSync('dist/model.js','utf8');assert.ok(m.includes('MAX_MAPS=300')&&!m.includes('> 80'));
});
test('maps panel can unload maps and warns over the limit',()=>{
 const a=readFileSync('dist/app.js','utf8');assert.ok(a.includes('unloadMapsDialog')&&a.includes('over the limit of'));
});

test('illustrated walkthroughs include every step and image exactly once, in order',()=>{let count=0;for(const c of PARTS.flatMap(p=>p.chapters)){if(c.sectionImages){assert.equal(c.sectionImages.length,c.sections.length);assert.deepEqual(c.sectionImages.flat().sort((a,b)=>a-b),c.imgs.map((_,i)=>i));continue;}if(!c.layout)continue;count++;assert.ok(c.layout.every(p=>p.h&&p.steps.length&&p.images.length<=2));assert.deepEqual(c.layout.flatMap(p=>p.steps),c.steps.map((_,i)=>i));assert.deepEqual(c.layout.flatMap(p=>p.images),c.imgs.map((_,i)=>i));}assert.ok(count>=15);});

test('every manual image and GIF has a version caption with explicit provenance',()=>{for(const p of PARTS)for(const c of p.chapters)for(const i of c.imgs||[]){assert.ok(typeof i.version==='string'&&i.version.length>0,i.src);assert.match(i.version,/v\d+\.\d+\.\d+|version not recorded/);assert.ok(markdown().includes(i.version),i.src);}assert.ok(readFileSync('dist/manual.html','utf8').includes('capture-version'));});
