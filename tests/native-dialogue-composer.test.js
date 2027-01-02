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

import {readFieldDialogueMetrics,measureFieldDialogue,fitFieldDialogue} from '../dist/native-dialogue-composer.js';
function reviewedFixture(){
 const widths=Array(256).fill(6);widths[0]=3;widths[6]=3;widths[13]=8;
 return new Map([
 ['src/fonts.c','const u8 gFontNormalLatinGlyphWidths[] = {'+widths.join(',')+'};'],
 ['src/menu.c','sStandardTextBox_WindowTemplates[] = {{.width = 27,.height = 4},}; u16 AddTextPrinterParameterized2() {printer.x = 0;printer.letterSpacing = 0;} AddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4, 0);'],
 ['src/text.c','[FONT_NORMAL] = {.letterSpacing = 0,.maxLetterHeight = 16}'],
 ['charmap.txt',Array.from(' AaZz09!?.ilWx').map((c,i)=>"'"+c+"' = "+i.toString(16).padStart(2,'0').toUpperCase()).join('\n')],
 ['include/constants/global.h','#define PLAYER_NAME_LENGTH 7\n#define POKEMON_NAME_LENGTH 12']
 ]);
}
test('auto-fit measures source glyph widths and reserves native arrow pixels',()=>{
 const m=readFieldDialogueMetrics(reviewedFixture());assert.equal(m.width,208);assert.equal(measureFieldDialogue('a a',m),15);assert.equal(measureFieldDialogue('x',m),8);
 const original='Aa Aa\\nAa Aa\\lAa Aa\\p{PLAYER}! Aa';
 const fitted=fitFieldDialogue(original,m);
 assert.equal(fitted,'Aa Aa Aa Aa Aa Aa\\p{PLAYER}! Aa');assert.equal(fitted.split('\\p').length,2);assert.equal(fitFieldDialogue(fitted,m),fitted);
 const scroll=fitFieldDialogue(Array(100).fill('Aa').join(' '),m);
 assert.equal(scroll.split('\\n').length,2);assert(scroll.includes('\\l'));
 for(const line of scroll.split(/\\[nlp]/))assert(measureFieldDialogue(line,m)<=m.width);
});
test('auto-fit refuses unsafe effects, unknown bounds, glyphs, and unsupported sources',()=>{
 const files=reviewedFixture(),m=readFieldDialogueMetrics(files);
 assert.throws(()=>fitFieldDialogue('Aa \\xfc\\x01',m),/advanced effects/);
 assert.throws(()=>fitFieldDialogue('Aa {STR_VAR_1}',m),/cannot size/);
 assert.equal(fitFieldDialogue('Aa {STR_VAR_1}',m,{'{STR_VAR_1}':96}),'Aa {STR_VAR_1}');
 assert.throws(()=>fitFieldDialogue('Aa ☃',m),/No reviewed native width/);
 files.delete('src/fonts.c');assert.equal(readFieldDialogueMetrics(files),null);
});

import {inspectFieldDialogueLayout,assertFieldDialogueLayout} from '../dist/native-dialogue-composer.js';
test('source field dialogue checks later pages and scroll steps in native pixels without rewrapping',()=>{
 const metrics=readFieldDialogueMetrics(reviewedFixture()),wide='W'.repeat(40);
 const raw='Aa\\nAa\\lAa\\p'+wide+'\\nAa\\nAa';
 const result=inspectFieldDialogueLayout(raw,metrics);
 assert.deepEqual(result.issues.map(({page,line,kind,width})=>({page,line,kind,width})),[{page:2,line:1,kind:'width',width:240},{page:2,line:3,kind:'lines',width:undefined}]);
 assert.throws(()=>assertFieldDialogueLayout(raw,metrics),/Page 2, line 1: 240\/208 native pixels/);
 assert.equal(assertFieldDialogueLayout('Aa\\nAa\\lAa\\pAa',metrics).issues.length,0);
 assert.equal(inspectFieldDialogueLayout('Aa\\nAa\\lAa\\nAa',null).issues[0].kind,'lines');
 assert.equal(inspectFieldDialogueLayout('Aa\\p'+wide,null).metricsAvailable,false);
});
test('unknown dynamic text and advanced commands are clearly unmeasured, not silently shortened',()=>{
 const metrics=readFieldDialogueMetrics(reviewedFixture());
 const source='Aa {STR_VAR_1}\\pAa \\xfc\\x01';
 const result=inspectFieldDialogueLayout(source,metrics);
 assert.equal(result.issues.length,0);assert.equal(result.unknown.length,2);
 assert.match(result.unknown[0].message,/cannot size/);assert.match(result.unknown[1].message,/Advanced text effect/);
 assert.deepEqual(assertFieldDialogueLayout('Aa {STR_VAR_1}',metrics,{'{STR_VAR_1}':96}).unknown,[]);
 assert.equal(visualDialogueText(dialogueRuns(source)),source);
});

import {fitEditableFieldDialogue} from '../dist/native-dialogue-composer.js';
test('live editable fitting preserves Enter and new pages while wrapping at the native width',()=>{
 const m={width:30,glyphs:new Map([...('Aa Ww.!')].map(c=>[c,c===' '?3:5]))};
 assert.equal(fitEditableFieldDialogue('Aa\\nAa',m),'Aa\\nAa');
 assert.equal(fitEditableFieldDialogue('Aa\\nAa\\nAa',m),'Aa\\nAa\\lAa');
 assert.equal(fitEditableFieldDialogue('Aa Aa Aa\\nWw\\pAa',m),'Aa Aa\\nAa\\lWw\\pAa');
 assert.equal(fitEditableFieldDialogue('Aa\\n\\nAa',m),'Aa\\n\\lAa');
 assert.equal(fitEditableFieldDialogue('Aa\\lAa',m),'Aa\\lAa');
 const long=fitEditableFieldDialogue('Aa Aa Aa\\nWw\\pAa',m);
 assert.equal(fitEditableFieldDialogue(long,m),long);
 assert.equal(inspectFieldDialogueLayout(long,m).issues.length,0);
 assert.throws(()=>fitEditableFieldDialogue('Aa {STR_VAR_1}',m),/cannot size/);
});
