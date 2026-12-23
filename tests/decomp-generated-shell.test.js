import test from 'node:test';import assert from 'node:assert/strict';
import {reviewedGeneratedMake,reviewedMapVersionRecipe,reviewedIncFind,literalSed} from '../dist/decomp-build/generated-shell.js';
import {reviewedExpansionGenerator,scriptCommandsHeader,wildEncountersHeader} from '../dist/decomp-build/expansion-generators.js';
test('reviewed versioned generated make and stable marker syntax, no arbitrary shell',()=>{
 assert.equal(reviewedGeneratedMake('make MAP_VERSION=emerald generated | sed "s/ /__SPACE__/g"'),'emerald');
 assert.equal(reviewedGeneratedMake('make MAP_VERSION=firered generated | sed "s/ /__SPACE__/g"'),'firered');
 assert.equal(reviewedGeneratedMake('make MAP_VERSION=foo generated | sed "s/ /__SPACE__/g"'),null);
 assert.equal(reviewedGeneratedMake('make MAP_VERSION=emerald generated | sed "s/ /__SPACE__/g" && extra'),null);
 assert.equal(reviewedMapVersionRecipe('(echo "emerald" | cmp .map_version -) || echo "emerald" > .map_version'),'emerald');
 assert.equal(reviewedMapVersionRecipe('(echo "emerald" | cmp .map_version -) || echo "firered" > .map_version'),null);
 assert.equal(reviewedIncFind("find data/ -type f -name '*.inc'",['base/data/y.inc','base/data/a/x.inc','base/data/not.json','base/src/a.inc'],'base'),'data/a/x.inc data/y.inc');
 assert.equal(reviewedIncFind("find data/ -type f -name '*.inc' -delete",[]),null);
 assert.equal(literalSed('s#foo/bar#baz#g','foo/bar foo/bar'),'baz baz');
 assert.equal(literalSed('s/ /__SPACE__/g','a b'),'a__SPACE__b');
 assert.throws(()=>literalSed('e malicious','x'),/Unsupported sed/);
});
test('reviewed browser generators refuse arbitrary Python and source drift without writes',async()=>{
 let writes=0;const read=()=>new TextEncoder().encode('unreviewed content'),write=()=>writes++;
 assert.equal(await reviewedExpansionGenerator('tools/other.py',read,write),false);
 await assert.rejects(reviewedExpansionGenerator('tools/misc/make_scr_cmd_constants.py',read,write),/Unreviewed Python generator/);
 assert.equal(writes,0);
});
test('script and wild encounter generators preserve native formatting and explicit time configuration',()=>{
 const cmd=scriptCommandsHeader('    script_cmd_table_entry SCR_OP_TEST ScrCmd_test\n#ignored\n script_cmd_table_entry SCR_OP_NEXT ScrCmd_next');
 assert.match(cmd,/SCR_OP_TEST = 0x0,\n    SCR_OP_NEXT = 0x1,/);
 const data={wild_encounter_groups:[{label:'gTest',for_maps:true,fields:[{type:'land_mons',encounter_rates:[100]}],encounters:[{map:'MAP_TEST',base_label:'Test',land_mons:{encounter_rate:10,mons:[{species:'SPECIES_TEST'}]}}]}]};
 const config='#define OW_TIME_OF_DAY_ENCOUNTERS FALSE\n#define OW_TIME_OF_DAY_DISABLE_FALLBACK FALSE\n#define OW_TIME_OF_DAY_FALLBACK TIME_MORNING',rtc='enum TimeOfDay { TIME_MORNING, TIME_NIGHT, TIMES_OF_DAY_COUNT, };';
 const header=wildEncountersHeader(JSON.stringify(data),config,rtc);
 assert.match(header,/ENCOUNTER_CHANCE_LAND_MONS_SLOT_0 100/);assert.match(header,/\{ 2, 100, SPECIES_TEST \}/);assert.match(header,/\[TIME_MORNING\]/);assert.doesNotMatch(header,/\[TIME_NIGHT\]/);
 assert.match(wildEncountersHeader(JSON.stringify(data),config.replace('FALSE','TRUE'),rtc),/\[TIME_NIGHT\]/);
 assert.throws(()=>wildEncountersHeader(JSON.stringify(data),'',rtc),/not defined/);
});
