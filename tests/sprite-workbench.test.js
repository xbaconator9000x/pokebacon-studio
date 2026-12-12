import test from'node:test';import assert from'node:assert/strict';
import{newProject,snapshot,restore,validateProject,usedAssetIds}from'../dist/model.js';
import{makeSpriteGroup,mergeLayers,drawPixelLine,fillPixels,indexRGBA,quantColour,readPaletteFile,paletteGPL,studioData,validateSpriteStudio,checkHnSSet}from'../dist/sprite-workbench.js';
import{creatureDefaults,formRecord,validateCreature}from'../dist/creature-model.js';
import{gateBounds,gateInteractsAt,gateInteractionCells,validateGateMasks}from'../dist/gate-cells.js';
import{movementAt,setMovement}from'../dist/world-model.js';
test('clothing remains independent, clips to the base and visibility affects export',()=>{const base={pixels:[0,1,1,0],visible:true},coat={pixels:[4,4,0,4],clip:true,visible:true};assert.deepEqual(mergeLayers([base,coat],4),[0,4,1,0]);coat.clip=false;assert.deepEqual(mergeLayers([base,coat],4),[4,4,1,4]);coat.visible=false;assert.deepEqual(mergeLayers([base,coat],4),[0,1,1,0]);assert.deepEqual(base.pixels,[0,1,1,0]);});
test('pixel strokes interpolate, mirror, fill closed areas and respect a silhouette',()=>{const p=Array(64).fill(0);drawPixelLine(p,8,8,{x:0,y:0},{x:7,y:7},3);assert.equal(p.filter(n=>n===3).length,8);drawPixelLine(p,8,8,{x:1,y:0},{x:1,y:0},4,{mirror:true});assert.equal(p[1],4);assert.equal(p[6],4);const q=[1,1,1,1,0,1,1,1,1];fillPixels(q,3,3,1,1,7);assert.deepEqual(q,[1,1,1,1,7,1,1,1,1]);drawPixelLine(q,3,3,{x:0,y:0},{x:2,y:0},8,{clip:[0,1,0,0,0,0,0,0,0]});assert.deepEqual(q.slice(0,3),[1,8,1]);});
test('saved RGB5 palettes roundtrip without replacing indexed pixel art',()=>{const g=makeSpriteGroup('Shade');g.views.front.frames[0][10]=5;g.normal[5]=quantColour('#d38351');const text=paletteGPL('Shade',g.normal),p=readPaletteFile(text);assert.deepEqual(p.normal,g.normal);assert.equal(g.views.front.frames[0][10],5);assert.throws(()=>readPaletteFile(JSON.stringify({normal:g.normal,shiny:['#000000']})),/16/);const rgba=Uint8Array.from([211,131,81,255,0,0,0,0]),out=indexRGBA(rgba,g.normal);assert.deepEqual(out.pixels,[5,0]);});
test('sprite groups, layers, references and paired palettes survive project export and history',()=>{const p=newProject('Sprites'),g=makeSpriteGroup('Clothed');studioData(p).groups.push(g);p.assets.push({id:'trace',name:'Guide',width:16,height:16,tileSize:16,data:'data:image/png;base64,iVBORw0KGgo='});p.spriteStudio.drafts['custom:'+g.id+':front:0']={width:64,height:64,layers:[{name:'Base',pixels:[...g.views.front.frames[0]]}],reference:{assetId:'trace',x:0,y:0,w:16,h:16,opacity:.4}};const before=snapshot(p);g.normal[2]='#ff0000';restore(p,before);assert.notEqual(p.spriteStudio.groups[0].normal[2],'#ff0000');assert.ok(usedAssetIds(p).has('trace'));validateProject(JSON.parse(JSON.stringify(p)),[]);});
test('a custom native form needs explicit parent, valid statistics, evolution targets and ability rules',()=>{const g=makeSpriteGroup('Regional'),c=creatureDefaults(g);assert.throws(()=>formRecord(g,906),/parent/);c.parent=1;c.category='regional';c.evolutions=[{method:'level',param:16,target:907}];c.learnset=[{move:33,level:150}];assert.equal(formRecord(g,906).evolutions[0].target,907);c.abilityDesigns=[{id:'a',name:'Night veil',description:'Heal in moonlight',rules:[{when:'turn_end',condition:'weather',effect:'heal_percent',value:6,parameter:'moonlight'}]}];validateCreature(c);c.stats[0]=0;assert.throws(()=>validateCreature(c),/stats/);});
test('vertical gates open only their middle and interact there while both supports stay solid',()=>{const p=newProject('Gate'),m=p.maps[0],g={id:'vertical',x:5,y:6,w:1,h:3,closedMask:[[1],[1],[1]],openMask:[[1],[0],[1]],interactionMask:[[0],[1],[0]],behindMask:[[0],[0],[0]]};validateGateMasks(g);m.gates=[g];for(let y=4;y<=6;y++)setMovement(m,5,y,{mode:'walk'});assert.deepEqual(gateBounds(g),{x:5,y:4,w:1,h:3});assert.deepEqual(gateInteractionCells(g),[{x:5,y:5}]);assert.equal(gateInteractsAt(g,5,6),false);for(let y=4;y<=6;y++)assert.equal(movementAt(m,5,y).collision,1);const openGates=new Set(['vertical']);assert.equal(movementAt(m,5,5,{openGates}).collision,0);assert.equal(movementAt(m,5,4,{openGates}).collision,1);assert.equal(movementAt(m,5,6,{openGates}).collision,1);});

test('tile groups are one free-size view and pass validation',()=>{
  const g=makeSpriteGroup('Grass',{tile:[16,32]});
  assert.equal(g.kind,'tile');
  assert.deepEqual(Object.keys(g.views),['tile']);
  assert.equal(g.views.tile.width,16);assert.equal(g.views.tile.height,32);
  assert.equal(g.views.tile.frames[0].length,16*32);
  const project={spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}};
  validateSpriteStudio(project);
});

test('wrapped strokes continue across tile edges',()=>{
  const w=8,h=8,px=Array(w*h).fill(0);
  drawPixelLine(px,w,h,{x:6,y:3},{x:9,y:3},1,{wrap:true});
  assert.deepEqual([6,7,0,1].map(x=>px[3*w+x]),[1,1,1,1]);
  const plain=Array(w*h).fill(0);drawPixelLine(plain,w,h,{x:6,y:3},{x:9,y:3},1);
  assert.equal(plain[3*w],0);
});

test('tile groups can hold several tiles and still validate',()=>{
  const g=makeSpriteGroup('Set',{tile:[8,8,6]});
  assert.equal(g.views.tile.frames.length,6);
  validateSpriteStudio({spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}});
});

test('Heart & Soul sets have the engine layout and the checker flags gaps',()=>{
  const g=makeSpriteGroup('Fakemon',{hns:true});
  assert.deepEqual(Object.keys(g.views),['front','back','icon','follower']);
  assert.equal(g.views.follower.frames.length,6);assert.equal(g.views.follower.width,32);
  assert.equal(g.views.icon.frames.length,2);
  validateSpriteStudio({spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}});
  assert.ok(checkHnSSet(g).length>=10);
  for(const v of Object.values(g.views))v.frames.forEach(f=>{f[0]=1;});
  assert.equal(checkHnSSet(g).length,0);
  g.views.follower.frames.pop();
  assert.match(checkHnSSet(g)[0].fix,/needs 6 frames/);
});
