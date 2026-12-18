const tools = [
 ['\\n','New line'], ['\\p','New page'], ['\\l','Scroll line'], ['{PLAYER}','Player name']
];
const labels = new Map([...tools,['{RIVAL}','Rival name'],['{STR_VAR_1}','Game text 1'],['{STR_VAR_2}','Game text 2'],['{STR_VAR_3}','Game text 3'],['{STR1}','Game text 1'],['{STR2}','Game text 2'],['{STR3}','Game text 3']]);
const tokenPattern = /(?:\\x[0-9a-fA-F]{2})+|\\[nlp]|\\["'$]|\{[^{}\r\n]+\}/g;
const literal = new Map([['\\$','$'],['\\"','"'],["\\'","'"]]);
export function dialogueRuns(raw){
 const rows=[];let end=0;
 for(const match of raw.matchAll(tokenPattern)){
  if(match.index>end)rows.push({text:raw.slice(end,match.index)});
  const code=match[0];
  if(literal.has(code))rows.push({text:literal.get(code),literal:code});
  else rows.push({code,label:labels.get(code)??'Original game effect',opaque:!labels.has(code)});
  end=match.index+code.length;
 }
 if(end<raw.length)rows.push({text:raw.slice(end)});
 return rows;
}
export function visualDialogueText(runs){
 return runs.map(r=>{
  if(r.code)return r.code;
  if(r.literal)return r.literal;
  // Ordinary typing or paste cannot introduce hidden commands.
  if(/[\\{}]/.test(r.text))throw Error('Use the dialogue buttons to add a game control. For codes, open Advanced.');
  return r.text.replace(/\r\n?|\n/g,'\\n').replace(/\$/g,'\\$');
 }).join('');
}
export function dialoguePreviewSteps(raw){
 const steps=[];let current='',next='Next page';
 for(const r of dialogueRuns(raw)){
  if(r.code==='\\p'||r.code==='\\l'){
   steps.push({text:current,next:r.code==='\\p'?'Next page':'Scroll line'});
   current=r.code==='\\p'?'':current.split('\n').at(-1)+'\n';
  }else if(r.code==='\\n')current+='\n';
  else if(r.code==='{PLAYER}')current+='Trainer';
  else if(r.code==='{RIVAL}')current+='Rival';
  else if(r.code&&!r.opaque)current+='['+r.label+']';
  else if(!r.code)current+=r.text;
 }
 steps.push({text:current,next:'End'});
 return steps;
}
export const dialogueComposerMarkup = [
 '<div id="nativeDialogueComposer" class="native-dialogue-composer">',
 '<div role="group" aria-label="Insert dialogue controls" class="native-dialogue-tools">',
 ...tools.map(([,label],i)=>'<button type="button" data-dialogue-insert="'+i+'">'+label+'</button>'),
 '</div><div class="native-dialogue-input" data-dialogue-input tabindex="0" role="textbox" aria-label="Dialogue message" aria-multiline="true" contenteditable="true" autocapitalize="sentences"></div>',
 '<p class="hint-line" data-dialogue-status role="status"></p>',
 '<div class="native-dialogue-preview" aria-label="In-game layout preview"><div data-dialogue-page></div><span data-dialogue-arrow aria-hidden="true">▼</span></div>',
 '<div class="native-dialogue-preview-nav"><button type="button" data-dialogue-prev>Back</button><span data-dialogue-count aria-live="polite"></span><button type="button" data-dialogue-next>Next</button></div>',
 '<p class="hint-line">Layout preview. Player names are examples; the game controls the exact font, colour, and timing.</p>',
 '<details data-dialogue-advanced><summary>Advanced: original text codes</summary><label>Text codes<textarea data-dialogue-raw rows="5" spellcheck="false"></textarea></label><button type="button" data-dialogue-apply>Apply advanced text</button> <button type="button" data-dialogue-discard>Discard advanced changes</button></details>',
 '</div>'
].join('');
export function mountDialogueComposer(root, validate){
 const $=s=>root.querySelector(s), edit=$('[data-dialogue-input]'),raw=$('[data-dialogue-raw]'),advanced=$('[data-dialogue-advanced]'),status=$('[data-dialogue-status]');
 const view=$('[data-dialogue-page]'),prev=$('[data-dialogue-prev]'),next=$('[data-dialogue-next]');
 const doc=root.ownerDocument,sel=()=>doc.getSelection(),chips=new WeakMap();
 let savedRange=null,opaque=[],step=0,rawDirty=false;
 function chip(r){
  const node=doc.createElement('span');node.className='native-dialogue-chip';node.contentEditable='false';node.textContent=r.label;chips.set(node,r);return node;
 }
 function getRuns(){
  const out=[];
  const walk=node=>{
   if(chips.has(node)){out.push(chips.get(node));return;}
   if(node.nodeType===3){out.push({text:node.data});return;}
   if(node.nodeName==='BR')return; // Chromium's empty-caret filler, not a native control
   for(const child of node.childNodes)walk(child);
  };
  walk(edit);return out;
 }
 function read(){
  if(rawDirty)throw Error('Apply or discard the advanced text before saving.');
  const runs=getRuns(),seen=runs.filter(r=>r.opaque).map(r=>r.code);
  if(seen.length!==opaque.length||opaque.some((c,i)=>seen[i]!==c))throw Error('An original game effect was removed or moved. Undo the change, or edit it deliberately in Advanced.');
  return visualDialogueText(runs);
 }
 function show(){
  try{
   const src=read(),steps=dialoguePreviewSteps(src);
   step=Math.min(step,steps.length-1);
   view.textContent=steps[step].text;
   prev.disabled=step===0;next.disabled=step===steps.length-1;
   next.textContent=steps[step].next==='Scroll line'?'Scroll line':'Next';
   $('[data-dialogue-arrow]').hidden=next.disabled;
   $('[data-dialogue-count]').textContent=(step+1)+' of '+steps.length;
   status.textContent=steps[step].text.split('\n').length>2?'More than two lines in this box. Try Scroll line or New page.':'';
  }catch(error){status.textContent=error.message;}
 }
 function set(src){
  const runs=dialogueRuns(src);opaque=runs.filter(r=>r.opaque).map(r=>r.code);
  edit.replaceChildren(...runs.map(r=>r.code?chip(r):doc.createTextNode(r.text)));
  savedRange=null;step=0;rawDirty=false;raw.value=src;show();
 }
 function remember(){
  const s=sel();
  if(s.rangeCount&&edit.contains(s.getRangeAt(0).commonAncestorContainer))savedRange=s.getRangeAt(0).cloneRange();
 }
 function insert(nodes){
  remember();
  const range=savedRange??doc.createRange();
  if(!savedRange){range.selectNodeContents(edit);range.collapse(false);}
  range.deleteContents();const fragment=doc.createDocumentFragment();
  nodes.forEach(n=>fragment.append(n));
  range.insertNode(fragment);
  if(nodes.length)range.setStartAfter(nodes.at(-1));
  range.collapse(true);edit.focus({preventScroll:true});sel().removeAllRanges();sel().addRange(range);remember();show();
 }
 const insertCode=i=>insert([chip(dialogueRuns(tools[i][0])[0])]);
 for(const b of root.querySelectorAll('[data-dialogue-insert]')){
  b.addEventListener('pointerdown',remember);
  b.onclick=()=>insertCode(Number(b.dataset.dialogueInsert));
 }
 edit.oninput=()=>{remember();show();};
 edit.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();insertCode(e.shiftKey?2:0);}};
 edit.addEventListener('beforeinput',e=>{
  if((e.inputType==='insertParagraph'||e.inputType==='insertLineBreak')&&e.cancelable){e.preventDefault();insertCode(0);}
 });
 edit.onpaste=e=>{
  e.preventDefault();const parts=(e.clipboardData?.getData('text/plain')??'').split(/\r\n?|\n/);
  insert(parts.flatMap((part,i)=>[...(i?[chip(dialogueRuns('\\n')[0])]:[]),doc.createTextNode(part)]));
 };
 edit.ondrop=e=>e.preventDefault();
 prev.onclick=()=>{step--;show();};next.onclick=()=>{step++;show();};
 advanced.ontoggle=()=>{if(advanced.open&&!rawDirty){try{raw.value=read();}catch{}}};
 raw.oninput=()=>{rawDirty=true;status.textContent='Apply advanced text to keep these changes.';};
 $('[data-dialogue-apply]').onclick=()=>{try{validate(raw.value);set(raw.value);advanced.open=false;}catch(e){status.textContent=e.message;}};
 $('[data-dialogue-discard]').onclick=()=>{rawDirty=false;try{raw.value=read();advanced.open=false;}catch(error){status.textContent=error.message;}show();};
 return {set,read};
}
