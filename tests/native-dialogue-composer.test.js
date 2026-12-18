import test from 'node:test';
import assert from 'node:assert/strict';
import {dialogueRuns,visualDialogueText,dialoguePreviewSteps} from '../dist/native-dialogue-composer.js';
import {decodeScriptText} from '../dist/script-engine.js';
import {installTextEdits} from '../dist/rom-text.js';
import {encodeCompressedText} from '../dist/compressed-text.js';
import {encodedText} from '../dist/item-maker.js';

test('names and original game effects remain byte-identical when decoded and shown visually',()=>{
 const raw='Hi {PLAYER}!\\xfc\\x01\\x03\\nNext\\lLine.\\pDone.\\$';
 assert.equal(visualDialogueText(dialogueRuns(raw)),raw);
 assert.deepEqual(dialogueRuns(raw).filter(r=>r.opaque).map(r=>r.code),['\\xfc\\x01\\x03']);
 assert.deepEqual(dialoguePreviewSteps(raw).map(r=>r.text),['Hi Trainer!\nNext','Next\nLine.','Done.$']);
});
test('plain editing cannot type or paste game commands through the visual surface',()=>{
 for(const text of ['\\p','{PLAYER}','\\xff'])assert.throws(()=>visualDialogueText([{text}]),/Use the dialogue buttons/);
 assert.equal(visualDialogueText([{text:'A\nB $25'}]),'A\\nB \\$25');
});
test('export repoints only decoded references and round-trips on reopening',()=>{
 const address=0x210,ref=0x340,other=0x344,relocated=0x500;
 const raw='Hello!\\pGoodbye.';
 for(const encoder of [encodedText,encodeCompressedText]){
  const rom=new Uint8Array(0x800);rom.set(encoder(raw),address);
  const dv=new DataView(rom.buffer);dv.setUint32(ref,0x08000000+address,true);dv.setUint32(other,0x08000000+address,true);
  const before=rom.slice(),edit=visualDialogueText([{text:'Hi '},{code:'{PLAYER}'},{code:'\\p'},{text:'Bye!'}]);
  installTextEdits({textEdits:{a:{[address]:{original:raw,text:edit,references:[ref]}}}},{bytes:before},'a',{
   allocate(bytes){rom.set(bytes,relocated);return relocated;},int(at,v){dv.setUint32(at,v,true);}
  });
  assert.equal(dv.getUint32(ref,true),0x08000000+relocated);
  assert.equal(dv.getUint32(other,true),0x08000000+address);
  assert.equal(decodeScriptText(rom,address).text,raw);
  assert.equal(decodeScriptText(rom,relocated).text,edit);
 }
});
