import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');

test('full-screen workspaces keep the slim top bar controls',()=>{
  const html=read('index.html'),app=read('app.js');
  for(const id of ['shellBar','shellHome','shellWorkspace','shellCounter','shellSave','shellExport','shellMenu'])assert.ok(html.includes(`id="${id}"`),id);
  const pages=app.split('PAGE_WORKSPACES=new Set([')[1]?.split('])')[0];
  for(const name of ['npcworkshop','tileworkshop','sprites','creatures','game','authoring','interface','source','play'])assert.ok(pages?.includes("'"+name+"'"),name);
  assert.match(app,/\$\('#shellExport'\)\.onclick=\(\)=>\$\('#exportButton'\)\.click\(\)/);
  assert.match(app,/\$\('#shellMenu'\)\.onclick=\(\)=>\$\('#menuButton'\)\.click\(\)/);
});

test('actions moved into bottom sheets are all still present',()=>{
  const game=read('game-ui.js'),creatures=read('creature-ui.js');
  for(const id of ['gameMaker','gameEvents','gameDoors','gameSprites','gameCreatures','gameCompile','gameCheck','gameEditExport','gameEditImport'])assert.ok(game.includes(`id="${id}"`),id);
  for(const id of ['creatureSheet','creatureNew','creatureAllSprites','creatureClone','creatureImport','creatureROM','creatureImportFile'])assert.ok(creatures.includes(`id="${id}"`),id);
});
