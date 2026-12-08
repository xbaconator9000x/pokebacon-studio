import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');

test('desktop floats the map sheet and keeps hidden map actions reachable',()=>{
  const css=read('shell.css'),app=read('app.js');
  assert.match(css,/#app \.panel:not\(\.closed\)\{position:absolute;z-index:10;top:12px;right:12px/);
  for(const id of ['newMapButton','romButton','referenceButton'])assert.ok(app.includes(`item('${id}'`),id);
  assert.match(app,/right:side\?Math\.max\(0,v\.right-sheet\.left\):0/);
});

test('desktop home, workspaces and Story use a side column',()=>{
  const css=read('shell.css');
  assert.match(css,/\.home\{display:grid;grid-template-columns:340px/);
  assert.match(css,/#dialogBody>\.author-sheet:not\(\[hidden\]\)\{position:fixed/);
  assert.match(css,/\.story-workspace:not\(\[hidden\]\)\{display:grid/);
});
