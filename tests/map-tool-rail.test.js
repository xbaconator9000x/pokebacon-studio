import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TOOL_CHOICES,SUBTOOLS,toolbarOrder} from '../dist/toolbar-ui.js';

const read=name=>fs.readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');

test('the map tool rail defaults to the five tools plus More',()=>{
  for(const phone of [true,false])assert.deepEqual(toolbarOrder(phone),['brush','stamp','move','event','connections']);
  assert.match(read('app.js'),/id="moreMapTools"/);
});

test('tools that left the old strip stay reachable',()=>{
  const paint=[...SUBTOOLS.brush,...SUBTOOLS.brushes].map(([id])=>id);
  for(const id of ['brush','rect','fill','erase','pick','terrain','tree','wall'])assert.ok(paint.includes(id),id);
  for(const id of ['brushes','erase','pick','rect','rules','link','play'])assert.ok(TOOL_CHOICES.includes(id),id);
});

test('the sheet replaces the bottom dock without losing its actions',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.doesNotMatch(html,/mobile-dock/);
  for(const panel of ['toolbox','maps','layers','connections'])assert.ok(html.includes(`data-panel="${panel}"`),panel);
  for(const id of ['mapTitle','newMapButton','romButton','referenceButton','gridButton','eventOverlay','quickHelp'])assert.ok(app.includes(`item('${id}'`),id);
});
