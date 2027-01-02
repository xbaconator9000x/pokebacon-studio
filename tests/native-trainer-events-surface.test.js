import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('ordinary native trainer placement has its own Events surface and normal map return',()=>{
 const src=readFileSync('dist/source-ui.js','utf8'),mark="if(ready&&state.trainerFromEvents&&state.tab==='sourceTrainerPlacement')",start=src.indexOf(mark),end=src.indexOf("if(ready&&state.tab==='sourceWild')",start);
 assert(start>=0&&end>start);
 const eventTask=src.slice(start,end);
 assert(eventTask.includes("'Trainer battle · Events'"));assert(!eventTask.includes('sourceToolsToggle'));assert(eventTask.includes('sourceTrainerBackToMap'));assert(eventTask.includes('_beforeLeave=()=>state.trainerPlacementCanLeave?.()'));assert(eventTask.includes("api.mode('event')"));
 assert.match(src,/openNativeTrainer\(map,x,y\)[^\n]+state\.trainerFromEvents=true/);
 const placement=readFileSync('dist/source-trainer-placement-ui.js','utf8');assert(placement.includes("state.trainerFromEvents?'Save trainer':'Queue trainer placement'"));assert(placement.includes('use the main Export button'));
});
