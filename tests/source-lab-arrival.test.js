import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceLabArrivalProfile,validateLabArrivalDraft,labArrivalExportBlocker,labArrivalPlan} from '../dist/source-lab-arrival.js';
test('one-ball stage is explicit, reversible and prevents misleading source export',()=>{
 const s={sourceLabArrivalDraft:{version:1,visibleBall:'LOCALID_SQUIRTLE_BALL'}};
 assert.doesNotThrow(()=>validateLabArrivalDraft(s));
 assert.match(labArrivalExportBlocker(s),/not playable yet/);
 delete s.sourceLabArrivalDraft;assert.equal(labArrivalExportBlocker(s),null);
 for(const visibleBall of ['LOCALID_POKEDEX_1','FLAG_PY_FRLG_HIDE_OAK_IN_HIS_LAB',''])assert.throws(()=>validateLabArrivalDraft({sourceLabArrivalDraft:{version:1,visibleBall}}),/Invalid/);
 const files=new Map();assert.equal(sourceLabArrivalProfile(files,'pokeemerald'),null);assert.throws(()=>labArrivalPlan(files,'pokeemerald',{}),/reviewed lab/);
});
