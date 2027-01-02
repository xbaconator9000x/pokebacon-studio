import test from 'node:test';
import assert from 'node:assert/strict';
import {fitNativeTrainerDialogue} from '../dist/native-trainer-dialogue-ui.js';
import {fitEditableFieldDialogue,inspectFieldDialogueLayout} from '../dist/native-dialogue-composer.js';
const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .!?';const metrics={width:60,glyphs:new Map([...chars].map(c=>[c,c===' '?3:5]))},charmap=[...chars].map((c,i)=>"'"+c+"' = "+i.toString(16).padStart(2,'0')).join('\n');
test('trainer dialogue fits against source widths and preserves explicit pages',()=>{
 const text='A long challenge from this trainer.\\pTime to battle!';
 const fitted=fitNativeTrainerDialogue(text,metrics,charmap);
 assert.equal(fitted,fitEditableFieldDialogue(text,metrics));
 assert(fitted.includes('\\n'));assert.equal(fitted.split('\\p').length,2);
 assert.equal(inspectFieldDialogueLayout(fitted,metrics).issues.length,0);
});
test('ordinary textarea line endings and empty optional rewards are handled',()=>{
 assert.equal(fitNativeTrainerDialogue('Hi!\r\nHi!',metrics,charmap),'Hi!\\nHi!');
 assert.equal(fitNativeTrainerDialogue('',metrics,charmap),'');
 assert.throws(()=>fitNativeTrainerDialogue('Too long!',metrics,charmap,3),/character limit/);
});
