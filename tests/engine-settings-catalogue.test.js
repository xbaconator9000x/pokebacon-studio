import test from 'node:test';
import assert from 'node:assert/strict';
import {engineSettingCatalogue,engineSettingMatches} from '../dist/game-ui.js';
test('native catalogue preserves detected controls and includes unsupported guidance without enabling it',()=>{
 const native=[{id:'safari-steps',label:'Safari Zone step limit',min:1,max:65535,value:500,description:'Native limit'},{id:'future-reviewed-rule',label:'Future',value:2,min:0,max:5}];
 const rows=engineSettingCatalogue(native).flatMap(g=>g.rows);
 assert.equal(rows.find(r=>r.id==='safari-steps').value,500);
 assert.equal(rows.find(r=>r.id==='safari-steps').max,65535);
 assert.equal(rows.find(r=>r.id==='global-rules').available,false);
 assert.equal(rows.find(r=>r.id==='numeric-iv-ev-summary').available,false);
 assert.equal(rows.find(r=>r.id==='future-reviewed-rule').group,'Other verified settings');
 assert.deepEqual(rows.filter(r=>r.available).map(r=>r.id),['safari-steps','future-reviewed-rule']);
 assert.equal(engineSettingCatalogue([],true).flatMap(g=>g.rows).find(r=>r.id==='global-rules').available,true);
});
test('plain-language catalogue searches case accents and all query words',()=>{
 const rows=engineSettingCatalogue([]).flatMap(g=>g.rows);
 const match=q=>rows.filter(r=>engineSettingMatches(r,q)).map(r=>r.id);
 assert.deepEqual(match('step counter'),['safari-steps']);
 assert.deepEqual(match('Pókédex'),['national-mode-new-game']);
 assert.deepEqual(match('badges money'),['blackout-money-loss','global-rules']);
 assert.deepEqual(match('IV/EV summary'),['numeric-iv-ev-summary']);
 assert.deepEqual(match('Gym battle invented'),[]);
 assert.equal(match(' ').length,rows.length);
});
