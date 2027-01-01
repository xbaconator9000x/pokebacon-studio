import test from 'node:test';
import assert from 'node:assert/strict';
import {readTrainerPlacementDraft,storeTrainerPlacementDraft,clearTrainerPlacementDraft} from '../dist/source-trainer-placement-draft.js';
const storage=()=>{const m=new Map();return{m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const project=(id='p1',archiveId='source-123')=>({id,sourceEngine:{archiveId}});
const draft={map:'Practice',class:'Hiker',name:'Cave trainer',members:[{species:'SPECIES_PRACTICEFOX',level:43,moves:['MOVE_TEST_SPLASH']}]};
test('unqueued draft storage survives a fresh module instance and stays scoped to an exact project/source',async()=>{
 const st=storage(),p=project();assert.equal(storeTrainerPlacementDraft(p,draft,null,null,st),true);
 const fresh=await import('../dist/source-trainer-placement-draft.js?fresh-test=1');
 assert.deepEqual(fresh.readTrainerPlacementDraft(p,st),{version:1,draft,editIndex:null,base:null});
 assert.equal(fresh.readTrainerPlacementDraft(project('p2'),st),null);assert.equal(fresh.readTrainerPlacementDraft(project('p1','different'),st),null);
 const copy=readTrainerPlacementDraft(p,st);copy.draft.name='Changed elsewhere';assert.equal(readTrainerPlacementDraft(p,st).draft.name,draft.name);
 assert.equal(p.sourceEngine.sourceTrainerPlacements,undefined);
 clearTrainerPlacementDraft(p,st);assert.equal(fresh.readTrainerPlacementDraft(p,st),null);
});
test('editing queued records keeps original identity and denied device storage reports failure',async()=>{
 const p=project('p3'),st=storage(),base=JSON.stringify({name:'existing'});assert.equal(storeTrainerPlacementDraft(p,draft,0,base,st),true);
 assert.equal(readTrainerPlacementDraft(p,st).base,base);assert.equal(readTrainerPlacementDraft(p,st).editIndex,0);
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');}};
 assert.equal(storeTrainerPlacementDraft(project('p4'),draft,null,null,denied),false);assert.equal(readTrainerPlacementDraft(project('p4'),denied).draft.name,draft.name);
});
