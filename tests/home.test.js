import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOME_GROUPS,homeMarkup,editLine,recentProjects} from '../dist/home.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const project={id:'a',name:'<Opal>',maps:[{},{}]};

test('home keeps every destination from the old workspace list',()=>{
  const ids=HOME_GROUPS.flatMap(([,items])=>items.map(i=>i[0]));
  assert.deepEqual(ids,['map','story','creatures','npcworkshop','tileworkshop','sprites','titleworkshop','game','encounters','authoring','interface','bagart','source','play']);
  const html=homeMarkup({esc,project,mapName:'Route <1>',edits:2});
  for(const id of ids)assert.ok(html.includes(`data-workspace="${id}"`),id);
  for(const id of ['homeExport','homeResume','homeOpenROM','homeNewProject','homeImport','workspaceProjects','workspaceNotes','workspaceReference'])assert.ok(html.includes(`id="${id}"`),id);
  assert.ok(html.includes('&lt;Opal&gt;')&&html.includes('Route &lt;1&gt;'));
  assert.ok(html.includes('2 edits to undo this session'));
  assert.ok(html.includes('Open GBA ROM'));
  assert.ok(homeMarkup({esc,project,mapName:'x',rom:'a.gba'}).includes('Browse ROM maps'));
});

test('edit line and recent projects',()=>{
  assert.equal(editLine(0),'Nothing edited this session');
  assert.equal(editLine(1),'1 edit to undo this session');
  const all=[{id:'a',updatedAt:'5'},{id:'b',updatedAt:'1'},{id:'c',updatedAt:'4'},{id:'d',updatedAt:'3'},{id:'e',updatedAt:'2'}];
  assert.deepEqual(recentProjects(all,'a').map(p=>p.id),['c','d','e']);
});

test('app opens the home screen on launch and from the brand mark',()=>{
  const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  assert.match(app,/if\(!\$\('#dialog'\)\.open\)workspaceMenu\(\);/);
  assert.match(app,/\.topbar \.brand'\)\.onclick/);
  assert.match(fs.readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8'),/'\.\/home\.js'/);
});
