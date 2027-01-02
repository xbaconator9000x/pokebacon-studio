import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceMoveMetadata,compiledMoveMetadata,moveSearchText,moveRowMarkup} from '../dist/pokemon-move-metadata.js';
const enc=s=>new TextEncoder().encode(s);
test('reads actual source move values, explicit config, method and description without inventing absent fields',()=>{
 const files=new Map([
 ['include/config/general.h',enc('#define GEN_6 5\n#define GEN_9 8\n#define GEN_LATEST GEN_9\n')],
 ['include/config/battle.h',enc('#define B_UPDATED_MOVE_DATA GEN_LATEST\n')],
 ['src/data/moves_info.h',enc('static const u8 sDesc[] = _("A useful move.");\n    [MOVE_THUNDERBOLT] = {\n        .type = TYPE_ELECTRIC,\n        .category = DAMAGE_CATEGORY_SPECIAL,\n        .power = B_UPDATED_MOVE_DATA >= GEN_6 ? 90 : 95,\n        .accuracy = 100,\n        .pp = 15,\n        .description = COMPOUND_STRING("May paralyse\\n" "the target."),\n    },\n    [MOVE_TEST] = {\n        .type = TYPE_NORMAL,\n        .power = UNKNOWN_POWER,\n        .description = sDesc,\n    },\n')]
 ]);
 const map=sourceMoveMetadata(files);assert.deepEqual(map.get('MOVE_THUNDERBOLT'),{type:'Electric',category:'Special',power:90,accuracy:100,pp:15,description:'May paralyse the target.'});
 assert.equal(map.get('MOVE_TEST').power,null);assert.equal(map.get('MOVE_TEST').description,'A useful move.');
 assert.equal(moveSearchText({name:'Thunderbolt',details:map.get('MOVE_THUNDERBOLT'),method:'TM / Lv 30'}),'Thunderbolt TM / Lv 30 Electric Special May paralyse the target.');
 assert.match(moveRowMarkup({name:'Thunderbolt',details:map.get('MOVE_THUNDERBOLT'),method:'TM / Lv 30'},String),/Power.*90/);
 assert.match(moveRowMarkup({name:'Unknown',details:null},String),/unavailable/);
});
test('duplicate native source entries and conflicting config are not resolved by order',()=>{
 const body='    [MOVE_DUP] = {\n        .type = TYPE_NORMAL,\n    },\n';
 assert.equal(sourceMoveMetadata(new Map([['src/data/moves_info.h',enc(body+body)]])).get('MOVE_DUP'),null);
 const text='    [MOVE_TEST] = {\n        .power = B_UPDATED_MOVE_DATA >= GEN_6 ? 90 : 95,\n        .pp = 5,\n    },';
 const m=sourceMoveMetadata(new Map([['include/config/general.h',enc('#define GEN_6 5\n')],['include/config/battle.h',enc('#define B_UPDATED_MOVE_DATA 7\n#define B_UPDATED_MOVE_DATA 3\n')],['src/data/moves_info.h',enc(text)]]));
 assert.equal(m.get('MOVE_TEST').power,null);
});
test('compiled exact table packed bits and pointer range, no inferred learn methods',()=>{
 const bytes=new Uint8Array(1024),v=new DataView(bytes.buffer);const p={gMovesInfo:512,gMovesInfoCount:2},o=580;
 v.setUint16(o+10,(90<<7)|(1<<5)|14,true);v.setUint16(o+12,100,true);bytes[o+14]=15;
 assert.deepEqual(compiledMoveMetadata(bytes,p,1),{type:'Electric',category:'Special',power:90,accuracy:100,pp:15,description:null});
 assert.equal(compiledMoveMetadata(bytes,p,2),null);v.setUint16(o+10,31,true);assert.equal(compiledMoveMetadata(bytes,p,1),null);
});
