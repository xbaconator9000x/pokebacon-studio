import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,P,Q,edited} from './fixtures/source-cries.mjs';
import {renderCry} from '../dist/cry-workshop-dsp.js';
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

test('shared DSP payload uses same reviewed alias-bound source writer, with neutral PCM exact and processed sample isolated',()=>{
 const files=fixture(),input={rate:10512,pcm:Uint8Array.from({length:5000},(_,i)=>Math.round(75*Math.sin(i*.21))&255)};
 files.set(P,writeWAV(input));const r=inspectSourceCries(files,'pokeemerald').find(x=>x.path===P),source=sourceCrySample(files,r);
 assert.deepEqual(renderCry(source,{}).pcm,input.pcm);
 const processed=renderCry(source,{pitch:4,independentTempo:true,reverse:true,vibratoDepth:2,drive:10});
 assert.equal(processed.pcm.length,input.pcm.length);assert.notDeepEqual(processed.pcm,input.pcm);
 const edit={cry:r.cry,path:r.path,before:r.before,aliases:r.aliases,rate:processed.rate,pcm:[...processed.pcm]};
 const out=applySourceCryEdits(files,files,{engine:'pokeemerald',cryEdits:[edit]});
 assert.deepEqual(readWAV(out.get(P)).pcm,processed.pcm);assert.deepEqual([...files].filter(([p,b])=>b!==out.get(p)).map(([p])=>p),[P]);assert.deepEqual(readWAV(files.get(P)).pcm,input.pcm);
});
