import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tileGroups,makeTileWorkshopGroup,tileArtwork,tileSheet} from '../dist/tile-workshop.js';
import {newProject,validateProject} from '../dist/model.js';
import {studioData} from '../dist/sprite-workbench.js';
test('Tile Workshop creates compatible existing sprite groups and rejects invalid input',()=>{
 const p=newProject('Tiles'),g=makeTileWorkshopGroup(p,{name:'Grass',kind:'tile',width:16,height:16,frames:2});studioData(p).groups.push(g);
 assert.equal(tileGroups(p)[0],g);assert.equal(tileArtwork(g).painted,0);assert.equal(g.views.tile.frames[0].length,256);validateProject(p,[]);
 for(const o of [{name:''},{width:15},{frames:65},{width:32},{kind:'unknown'}])assert.throws(()=>makeTileWorkshopGroup(p,{name:'Grass',kind:'tile',width:16,height:16,frames:2,...o}));
});
test('Tile sheet packs exact indices/transparency without altering source',()=>{
 const p=newProject('Tiles'),g=makeTileWorkshopGroup(p,{name:'Grass',kind:'tileset',width:16,height:16,frames:5});
 for(let i=0;i<5;i++)g.views.tile.frames[i][0]=i+1;
 const source=structuredClone(g),s=tileSheet(g);assert.equal(s.width,64);assert.equal(s.height,32);assert.equal(s.rgba[3],255);assert.equal(s.rgba[7],0);
 assert.deepEqual(Array.from(s.rgba.slice(16*4,16*4+4)),[...g.normal[2].slice(1).match(/../g).map(x=>parseInt(x,16)),255]);
 assert.equal(s.rgba[(16*64)*4+3],255);assert.deepEqual(g,source);
 const f=tileSheet(g,{mode:'frame',frame:4});assert.equal(f.width,16);assert.equal(f.height,16);
 g.views.tile.frames[0].fill(0);assert.throws(()=>tileSheet(g),/draw or import/i);
 const small=makeTileWorkshopGroup(p,{name:'8px',kind:'tile',width:8,height:8,frames:1});small.views.tile.frames[0][0]=1;assert.throws(()=>tileSheet(small),/map grid/);assert.equal(tileSheet(small,{mapTileSize:8}).width,8);
});

test('exact sheet split preserves black, alpha and dimensions across 4 full frames',async()=>{
 const {splitIndexedSpriteSheet,DEFAULT_PALETTE}=await import('../dist/sprite-workbench.js'),w=256,h=64,rgba=new Uint8ClampedArray(w*h*4);
 for(let f=0;f<4;f++){const pos=(f*64+5+6*w)*4;rgba.set([0,0,0,255],pos);rgba.set([132,132,132,255],pos+4);}
 const out=splitIndexedSpriteSheet(rgba,w,h,64,64,DEFAULT_PALETTE);assert.equal(out.frames.length,4);
 for(const frame of out.frames){assert.equal(frame[6*64+4],0);assert.notEqual(frame[6*64+5],0);assert.equal(out.palette[frame[6*64+5]],'#000000');assert.equal(out.palette[frame[6*64+6]],'#848484');}
 assert.throws(()=>splitIndexedSpriteSheet(rgba,w,h,48,64,DEFAULT_PALETTE),/exact frame/);
});

test('optional character back adds only on explicit request and preserves existing role data',async()=>{
 const {makeSpriteGroup,ensureOptionalCharacterBack}=await import('../dist/sprite-workbench.js');
 const g=makeSpriteGroup('Character',{human:true}),p={spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}};
 g.views.portrait.frames[0][9]=6;const ow=g.views.overworld;
 const back=ensureOptionalCharacterBack(p,g.id);assert.equal(back.frames.length,1);assert.equal(g.views.portrait.frames[0][9],6);assert.equal(g.views.overworld,ow);
 back.frames[0][2]=4;assert.equal(ensureOptionalCharacterBack(p,g.id).frames[0][2],4);
 const mon=makeSpriteGroup('Species'),d=p.spriteStudio.groups;d.push(mon);assert.throws(()=>ensureOptionalCharacterBack(p,mon.id),/custom character/);
});

test('frame strip order options are explicit and preserve indexed source pixels',async()=>{
 const {splitIndexedSpriteSheet,DEFAULT_PALETTE}=await import('../dist/sprite-workbench.js'),rgba=new Uint8ClampedArray(16*16*4);
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){let n=(y>=8?2:0)+(x>=8?1:0),i=(y*16+x)*4;rgba.set([n*66,0,0,255],i);}
 const colors=order=>{const r=splitIndexedSpriteSheet(rgba,16,16,8,8,DEFAULT_PALETTE,order);return r.frames.map(f=>r.palette[f[0]]);};
 assert.deepEqual(colors('row-major'),['#000000','#420000','#840000','#c50000']);
 assert.deepEqual(colors('column-major'),['#000000','#840000','#420000','#c50000']);
 assert.deepEqual(colors('reverse-row-major'),['#c50000','#840000','#420000','#000000']);
 assert.throws(()=>colors('random'),/valid frame order/);
});
