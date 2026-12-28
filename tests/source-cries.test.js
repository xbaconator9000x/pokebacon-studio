import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,P,Q,edited} from './fixtures/source-cries.mjs';
import {readWAV,writeWAV} from '../dist/pcm-sample.js';
import {inspectSourceCries,sourceCrySample,applySourceCryEdits,validateSourceCryEdits} from '../dist/source-cries.js';
test('real symbolic slots and aliases are reviewed; only the selected WAV changes',()=>{
 const files=fixture(),rows=inspectSourceCries(files,'pokeemerald'),r=rows.find(x=>x.cry==='CRY_PIKACHU');
 assert.deepEqual(r.aliases,['SPECIES_PIKACHU','SPECIES_PIKACHU_STARTER']);assert.equal(r.path,P);
 assert.deepEqual(sourceCrySample(files,r).pcm,Uint8Array.of(0,20,255,200));
 const edits=[{cry:r.cry,path:r.path,before:r.before,aliases:r.aliases,rate:edited.rate,pcm:[...edited.pcm]}],s={engine:'pokeemerald',cryEdits:edits};
 const out=applySourceCryEdits(files,files,s);
 assert.deepEqual(readWAV(out.get(P)).pcm,edited.pcm);assert.deepEqual(files.get(P),fixture().get(P));assert.deepEqual(out.get(Q),files.get(Q));
 assert.deepEqual([...files].filter(([p,b])=>b!==out.get(p)).map(([p])=>p),[P]);
 for(const bad of [{...edits[0],aliases:['SPECIES_PIKACHU']},{...edits[0],before:'0'},{...edits[0],path:Q}])assert.throws(()=>applySourceCryEdits(files,files,{...s,cryEdits:[bad]}));
 assert.throws(()=>validateSourceCryEdits({...s,cryEdits:[edits[0],edits[0]]}));
 const changed=new Map(files);changed.set(P,writeWAV(edited));assert.throws(()=>applySourceCryEdits(files,changed,s),/changed/);
 const stale=new Map(files);stale.set(P.replace('.wav','.bin'),new Uint8Array(4));assert.equal(inspectSourceCries(stale,'pokeemerald').find(r=>r.path===P),undefined);
 const mismatch=new Map(files);mismatch.set('sound/cry_tables.inc',new TextEncoder().encode('cry Cry_Pikachu\ncry_reverse Cry_Raichu\n'));assert.equal(inspectSourceCries(mismatch,'pokeemerald'),null);
});
