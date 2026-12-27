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
