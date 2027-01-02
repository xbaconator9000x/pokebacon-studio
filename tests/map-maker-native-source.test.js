import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sourceMapView,sourceMapNames,sourceMapWalkingCatalogue,paintSourceWalkingRule,snapshotSourceMapEdit,applySourceMapEdits,blockCollision,blockElevation,blockMetatile} from '../dist/decomp-project.js';
const root=process.env.PB_MAP_MAKER_SOURCE;
test('real source map edits preserve all unrelated bytes and map metadata',{skip:!root},()=>{
 const files=new Map();
 function scan(dir){for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())scan(p);else if(/\.(json|bin|h|c|cfg)$/.test(p))files.set(p,fs.readFileSync(path.join(root,p)));}}
 for(const dir of ['data/maps','data/layouts','data/pikayellow/maps','data/tilesets','include','src/data/tilesets'])if(fs.existsSync(path.join(root,dir)))scan(dir);
 for(const p of ['Makefile','src/fieldmap.c','src/metatile_behavior.c','porymap.project.cfg','data/pikayellow/maps/map_groups.json'])if(fs.existsSync(path.join(root,p)))files.set(p,fs.readFileSync(path.join(root,p)));
 const names=sourceMapNames(files),verified=[];
 for(const name of ['PalletTown_Frlg','ViridianCity_Frlg','Route1_Frlg','LittlerootTown','Route101'].filter(n=>names.includes(n))){
  let v;try{v=sourceMapView(files,name);}catch{continue;}if(v.owners.length!==1)continue;
  const at=v.blocks.findIndex((b,i)=>blockCollision(b)===0&&!v.warpProtection.some(w=>w.at===i)&&!v.events.some(e=>e.x+e.y*v.width===i));
  if(at<0)continue;const next=v.blocks.slice();next[at]=paintSourceWalkingRule(v,next[at],next[at],'block');assert.notEqual(blockCollision(next[at]),0);assert.equal(blockElevation(next[at]),blockElevation(v.blocks[at]));assert.equal(blockMetatile(next[at]),blockMetatile(v.blocks[at]));
  const edit=snapshotSourceMapEdit(v,{blocks:next}),out=applySourceMapEdits(files,{mapEdits:[edit]}).files,newView=sourceMapView(out,name);
  assert.deepEqual(newView.blocks,next);assert.deepEqual(newView.events,v.events);assert.deepEqual(newView.connections,v.connections);assert.deepEqual(newView.header,v.header);
  assert.deepEqual([...files].filter(([p,b])=>!Buffer.from(out.get(p)).equals(b)).map(([p])=>p),[v.blockdata]);
  assert.throws(()=>applySourceMapEdits(out,{mapEdits:[edit]}));verified.push(name);
 }
 console.log('Verified native source maps:',verified.join(', '));assert(verified.length>=2);
});
