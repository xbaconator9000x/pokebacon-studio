import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSpriteGroup,validateSpriteStudio,studioData,animationFrameOrder,splitIndexedSpriteSheet,DEFAULT_PALETTE} from '../dist/sprite-workbench.js';
import {TRAINER_CLASS_CHOICES,sourceTrainerPresetAvailable,trainerPresetLabel} from '../dist/trainer-class-presets.js';
test('custom animation keeps frame geometry, palette, layout and playback after project serialization',()=>{
 const g=makeSpriteGroup('Balloons',{animation:[64,64,3],animationOptions:{layout:'horizontal',playback:'pingpong',delay:120}});
 assert.equal(g.kind,'animation');assert.equal(g.views.animation.width,64);assert.equal(g.views.animation.frames.length,3);
 g.views.animation.frames[1][123]=6;
 const project={};studioData(project).groups.push(g);validateSpriteStudio(project);
 const read=JSON.parse(JSON.stringify(project));validateSpriteStudio(read);
 assert.deepEqual(read.spriteStudio.groups[0],g);
 assert.deepEqual(animationFrameOrder(3,g.animation.playback),[0,1,2,1]);
 assert.deepEqual(animationFrameOrder(1,'pingpong'),[0]);assert.deepEqual(animationFrameOrder(2,'pingpong'),[0,1]);
 assert.throws(()=>makeSpriteGroup('Bad',{animation:[63,64,3]}),/multiples of 8/);
 assert.throws(()=>makeSpriteGroup('Bad',{animation:[64,64,65]}),/1–64/);
 read.spriteStudio.groups[0].animation.delay=0;assert.throws(()=>validateSpriteStudio(read),/40–2000/);
});
test('horizontal and vertical three-frame sheets split without scaling and keep one transparent palette',()=>{
 for(const vertical of [false,true]){
  const w=vertical?8:24,h=vertical?24:8,rgba=new Uint8Array(w*h*4);
  for(let f=0;f<3;f++){const x=vertical?0:8*f,y=vertical?8*f:0;const i=(y*w+x)*4;rgba.set([[255,0,0,255],[0,255,0,255],[0,0,255,255]][f],i);}
  const result=splitIndexedSpriteSheet(rgba,w,h,8,8,DEFAULT_PALETTE);assert.equal(result.colourCount,3);
  assert.deepEqual(result.frames.map(p=>result.palette[p[0]]),['#ff0000','#00ff00','#0000ff']);
  assert.ok(result.frames.every(p=>p.slice(1).every(v=>v===0)));
 }
});
test('expanded trainer presets use existing class, picture, music and object IDs; missing source refuses',()=>{
 const p=TRAINER_CLASS_CHOICES.Pokemaniac;
 assert.equal(trainerPresetLabel('Pokemaniac'),'Pokémaniac');assert.equal(p.gfx,'OBJ_EVENT_GFX_SUPER_NERD');
 assert.equal(p.pic,'Pokemaniac Frlg');assert.equal(p.music,'Suspicious');
 const bytes=s=>new TextEncoder().encode(s),f=new Map([
  ['include/constants/trainers.h',bytes('TRAINER_CLASS_POKEMANIAC_FRLG,\nTRAINER_PIC_FRONT_POKEMANIAC_FRLG,\n#define TRAINER_ENCOUNTER_MUSIC_SUSPICIOUS 3')],
  ['include/constants/event_objects.h',bytes('#define OBJ_EVENT_GFX_SUPER_NERD 279')],
  ['src/data/trainers_pikayellow.party',bytes('=== TRAINER_TEST ===\nClass: Pokemaniac Frlg\nPic: Pokemaniac Frlg\nGender: Male\nMusic: Suspicious\n')],
  [p.frontArt,bytes('present')],[p.overworldArt,bytes('present')]
 ]);
 assert.ok(sourceTrainerPresetAvailable(f,'Pokemaniac'));f.delete(p.overworldArt);assert.ok(!sourceTrainerPresetAvailable(f,'Pokemaniac'));
 assert.ok(!sourceTrainerPresetAvailable(f,'constructor'));assert.ok(sourceTrainerPresetAvailable(f,'Hiker'));
 assert.equal(TRAINER_CLASS_CHOICES.Lass.pic,'Lass Frlg');
});
