import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSpriteGroup,spriteViewPalette,setSpriteViewPalette,validateSpriteStudio} from '../dist/sprite-workbench.js';
import {sourceSpriteBytes,spritePNG} from '../dist/source-assets.js';
import {encodeSpritePalette} from '../dist/native-sprites.js';
import {formSpriteEdits} from '../dist/creature-model.js';

test('legacy inheritance, scoped colours, independent shiny palettes and JSON validation',()=>{
 const g=makeSpriteGroup('Professor',{human:true}),original=[...g.normal],shine=[...g.shiny],green=[...original];
 green[1]='#00ff00';
 assert.equal(spriteViewPalette(g,'overworld'),g.normal);
 setSpriteViewPalette(g,'overworld',false,green,{isolate:true});
 const project=JSON.parse(JSON.stringify({spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}}));
 validateSpriteStudio(project);
 assert.deepEqual(spriteViewPalette(g,'portrait'),original);
 assert.deepEqual(spriteViewPalette(g,'overworld'),green);
 assert.deepEqual(spriteViewPalette(g,'overworld',true),shine);
 assert.deepEqual(spriteViewPalette(project.spriteStudio.groups[0],'overworld'),green);
 g.views.overworld.shiny=['invalid'];
 assert.throws(()=>validateSpriteStudio({spriteStudio:{...project.spriteStudio,groups:[g]}}),/16 valid colours/);
});
test('source indexed PNG and separate palette export preserve view colours',()=>{
 const g=makeSpriteGroup('Professor',{human:true}),pal=[...g.normal];pal[1]='#00ff00';g.views.overworld.frames[0][0]=1;
 setSpriteViewPalette(g,'overworld',false,pal,{isolate:true});
 const orig=spritePNG(g.views.overworld.frames.flat(),16,288,g.normal);
 const out=sourceSpriteBytes(g,'overworld','graphics/ow.png',orig);
 assert.deepEqual(out,spritePNG(g.views.overworld.frames.flat(),16,288,pal));
 assert.deepEqual(sourceSpriteBytes(g,'overworld','graphics/ow.gbapal',new Uint8Array(32)),encodeSpritePalette(pal));
 assert.deepEqual(sourceSpriteBytes(g,'portrait','graphics/portrait.gbapal',new Uint8Array(32)),encodeSpritePalette(g.normal));
});
test('native form writer refuses incompatible palettes on a shared front/back slot',()=>{
 const g=makeSpriteGroup('Creature'),pal=[...g.normal];pal[1]='#00ff00';
 delete g.views.icon;delete g.views.overworld;
 const read=e=>{if(e.kind!=='mon'||e.female)throw Error('No art');return{width:64,height:64,frames:[Array(4096).fill(0)],palettes:[g.normal],pixelRow:e.side==='front'?100:200,paletteRow:e.shiny?400:300};};
 const p={spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}},forms=[{slot:456,groupId:g.id}];
 assert.equal(formSpriteEdits(p,forms,read).filter(x=>x.palette).length,2);
 setSpriteViewPalette(g,'back',false,pal,{isolate:true});
 assert.throws(()=>formSpriteEdits(p,forms,read),/share one native palette/);
});
