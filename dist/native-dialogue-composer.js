// Source-backed, conservative Latin field-message sizing. No ROM or game text bundled.
export function readFieldDialogueMetrics(files){
 const read=path=>{const value=files.get(path);return typeof value==='string'?value:value?new TextDecoder().decode(value):'';};
 const fonts=read('src/fonts.c'), menu=read('src/menu.c'), text=read('src/text.c'), charmap=read('charmap.txt');
 const widths=fonts.match(/gFontNormalLatinGlyphWidths\[\]\s*=\s*\{([^}]+)\}/)?.[1].match(/\d+/g)?.map(Number);
 const box=menu.match(/sStandardTextBox_WindowTemplates\[\]\s*=\s*\{\s*\{([^}]+)\}/)?.[1];
 const printer=menu.match(/u16 AddTextPrinterParameterized2[^{]+\{([^}]+)\}/)?.[1];
 const normal=text.match(/\[FONT_NORMAL\]\s*=\s*\{([^}]+)\}/)?.[1];
 if(!widths||widths.length<256||!/\.height\s*=\s*4\b/.test(box??'')||!normal||!/\.letterSpacing\s*=\s*0\b/.test(normal)||!/\.maxLetterHeight\s*=\s*16\b/.test(normal)||!printer||!/printer\.x\s*=\s*0\b/.test(printer)||!/printer\.letterSpacing\s*=\s*0\b/.test(printer)||!menu.match(/AddTextPrinterParameterized2\(0, FONT_NORMAL, gStringVar4,/))return null;
 const width=Number(box.match(/\.width\s*=\s*(\d+)/)?.[1])*8-8; // leave the native 8px scroll/page arrow
 if(!(width>0&&width<=232))return null;
 const glyphs=new Map();
 for(const line of charmap.split(/\r?\n/)){
  const m=line.match(/^'((?:\\.|[^'])+)'\s*=\s*([\dA-Fa-f]{2})(?:\s*$|\s+@)/);
  if(m){const c=m[1]==="\\'"?"'":m[1];if([...c].length===1)glyphs.set(c,widths[parseInt(m[2],16)]);}
 }
 if([...(' AaZz09!?.')].some(c=>!glyphs.has(c)))return null;
 const nameWidths=[...glyphs.values()];
 const gameConstants=read('include/constants/global.h');
 const playerLength=Number(gameConstants.match(/#define\s+PLAYER_NAME_LENGTH\s+(\d+)/)?.[1]);
 const pokemonLength=Number(gameConstants.match(/#define\s+POKEMON_NAME_LENGTH\s+(\d+)/)?.[1]);
 return {width,glyphs,nameWidth:Math.max(...nameWidths),playerLength:playerLength||null,pokemonLength:pokemonLength||null};
}
export function measureFieldDialogue(raw,metrics,placeholderWidths={}){
 let sum=0;
 for(const token of raw.matchAll(/\{[^{}]+\}|\\["'$]|./gu)){
  const c=token[0];
  if(c==='\\n'||c==='\\l'||c==='\\p')throw Error('Measure one line at a time.');
  if(c.startsWith('{')){
   const reserved=placeholderWidths[c]??((c==='{PLAYER}'||c==='{RIVAL}')&&metrics.playerLength?metrics.nameWidth*metrics.playerLength:undefined);
   if(!Number.isFinite(reserved))throw Error('Auto-fit cannot size '+c+' safely. Keep manual lines or provide a reviewed bound.');
   sum+=reserved;continue;
  }
  const glyph=c.startsWith('\\')?c.slice(1):c;
  const width=metrics.glyphs.get(glyph);
  if(width===undefined)throw Error('No reviewed native width for '+JSON.stringify(c)+'. Keep manual lines.');
  sum+=width;
 }
 return sum;
}
export function fitFieldDialogue(raw,metrics,placeholderWidths={}){
 if(!metrics)throw Error('Native field font metrics not available for this source.');
 if(/\\(?![nlp"'$])|[\r\n\t]/.test(raw))throw Error('Auto-fit does not change advanced effects or literal line endings.');
 return raw.split('\\p').map(page=>{
  const words=page.replace(/\\[nl]/g,' ').trim().split(/ +/);
  const lines=[];let line='';
  for(const word of words){
   if(!word)continue;
   if(measureFieldDialogue(word,metrics,placeholderWidths)>metrics.width)throw Error('A word or game text token is too wide to fit safely.');
   const next=line?line+' '+word:word;
   if(measureFieldDialogue(next,metrics,placeholderWidths)>metrics.width){lines.push(line);line=word;}else line=next;
  }
  if(line)lines.push(line);
  return lines.map((value,index)=>(index===0?'':index===1?'\\n':'\\l')+value).join('');
 }).join('\\p');
}

// Editable messages keep intentional line and page boundaries. Within each
// authored line, wrap words to the reviewed native width automatically.
// A third visible line scrolls instead of overflowing the two-line box.
export function fitEditableFieldDialogue(raw,metrics,placeholderWidths={}){
 if(!metrics)throw Error('Native field font metrics not available for this source.');
 if(/\\(?![nlp"'$])|[\r\n\t]/.test(raw))throw Error('Auto-fit does not change advanced effects or literal line endings.');
 return raw.split('\\p').map(page=>{
  const parts=page.split(/(\\[nl])/),out=[];let visible=0;
  for(let i=0;i<parts.length;i+=2){
   const wrapped=fitFieldDialogue(parts[i],metrics,placeholderWidths).split(/\\[nl]/);
   for(let j=0;j<wrapped.length;j++){
    if(visible){const scroll=visible>=2||(j===0&&parts[i-1]==='\\l');out.push(scroll?'\\l':'\\n');visible=scroll?2:visible+1;}else visible=1;
    out.push(wrapped[j]);
   }
  }
  return out.join('');
 }).join('\\p');
}

// Check the actual source field box, across every page and scroll step.
// Unknown dynamic tokens/effects are explicitly unmeasured, never guessed.
export function inspectFieldDialogueLayout(raw,metrics=null,placeholderWidths={}){
 const issues=[],unknown=[];let measured=0;
 for(const [pageIndex,page] of raw.split('\\p').entries()){
  const pieces=page.split(/(\\[nl])/);let visible=1,line=1;
  for(let i=0;i<pieces.length;i+=2,line++){
   if(i){visible=pieces[i-1]==='\\l'?Math.min(2,visible+1):visible+1;}
   const position={page:pageIndex+1,line};
   if(visible>2)issues.push({...position,kind:'lines',message:'Page '+position.page+', line '+line+': more than two visible lines. Use Scroll line or New page.'});
   if(!metrics)continue;
   try{
    if(/\\(?!["'$])/.test(pieces[i]))throw Error('Advanced text effect may change the native layout.');
    const width=measureFieldDialogue(pieces[i],metrics,placeholderWidths);measured++;
    if(width>metrics.width)issues.push({...position,kind:'width',width,limit:metrics.width,message:'Page '+position.page+', line '+line+': '+width+'/'+metrics.width+' native pixels. Shorten the line or use Auto-fit lines.'});
   }catch(e){unknown.push({...position,message:'Page '+position.page+', line '+line+': '+e.message});}
  }
 }
 return{issues,unknown,measured,metricsAvailable:!!metrics};
}
export function assertFieldDialogueLayout(raw,metrics=null,placeholderWidths={}){
 const result=inspectFieldDialogueLayout(raw,metrics,placeholderWidths);
 if(result.issues.length)throw Error(result.issues[0].message+(result.issues.length>1?' '+(result.issues.length-1)+' more layout issue(s).':''));
 return result;
}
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
 '<button type="button" data-dialogue-fit hidden>Auto-fit now</button></div><div class="native-dialogue-input" data-dialogue-input tabindex="0" role="textbox" aria-label="Dialogue message" aria-multiline="true" contenteditable="true" autocapitalize="sentences"></div>',
 '<p class="hint-line" data-dialogue-status role="status"></p>',
 '<div class="native-dialogue-preview" aria-label="In-game layout preview"><div data-dialogue-page></div><span data-dialogue-arrow aria-hidden="true">▼</span></div>',
 '<div class="native-dialogue-preview-nav"><button type="button" data-dialogue-prev>Back</button><span data-dialogue-count aria-live="polite"></span><button type="button" data-dialogue-next>Next</button></div>',
 '<p class="hint-line">Edited text automatically fits the native width. Enter starts a new line and New page starts a new box. Layout preview. Player names are examples; the game controls the exact font, colour, and timing.</p>',
 '<details data-dialogue-advanced><summary>Advanced: original text codes</summary><label>Text codes<textarea data-dialogue-raw rows="5" spellcheck="false"></textarea></label><button type="button" data-dialogue-apply>Apply advanced text</button> <button type="button" data-dialogue-discard>Discard advanced changes</button></details>',
 '</div>'
].join('');
export function mountDialogueComposer(root, validate, fitMetrics=null, placeholderWidths={}){
 const $=s=>root.querySelector(s), edit=$('[data-dialogue-input]'),raw=$('[data-dialogue-raw]'),advanced=$('[data-dialogue-advanced]'),status=$('[data-dialogue-status]');
 const view=$('[data-dialogue-page]'),prev=$('[data-dialogue-prev]'),next=$('[data-dialogue-next]');
 const doc=root.ownerDocument,sel=()=>doc.getSelection(),chips=new WeakMap();
 let savedRange=null,opaque=[],step=0,rawDirty=false,edited=false,composing=false,initial='';
 const fit=$('[data-dialogue-fit]');fit.hidden=!fitMetrics;
 // Native line controls, not browser wrapping, determine preview rows.
 // Reduce the illustrative (not native) font proportionally when necessary.
 let previewFits=true,lastPreviewWidth=0;
 function fitPreview(){
  if(!view.style)return;
  view.style.fontSize='';
  const width=view.clientWidth,needed=view.scrollWidth;
  if(width>0&&needed>width){
   const size=parseFloat(doc.defaultView?.getComputedStyle(view).fontSize)||16;
   const scaled=size*Math.max(0,(width-1)/needed);
   view.style.fontSize=(previewFits?scaled:Math.max(11,scaled))+'px';
  }
  lastPreviewWidth=width;
 }
 if(doc.defaultView?.ResizeObserver){
  const observer=new doc.defaultView.ResizeObserver(()=>{
   if(!view.isConnected){observer.disconnect();return;}
   if(view.clientWidth!==lastPreviewWidth)fitPreview();
  });
  observer.observe(view);
 }
 function chip(r){
  if(r.code==='\\n'){const br=doc.createElement('br');chips.set(br,r);return br;}
  const node=doc.createElement('span');node.className='native-dialogue-chip';node.contentEditable='false';node.textContent=r.label;chips.set(node,r);return node;
 }
 function getRuns(){
  const out=[];
  const walk=node=>{
   if(chips.has(node)){out.push(chips.get(node));return;}
   if(node.nodeType===3){const value=node.data.replace(/\u200b/g,'');if(value)out.push({text:value});return;}
   if(node.nodeName==='BR'){if(node.nextSibling)out.push({code:'\\n'});return;} // trailing browser caret filler
   if(node!==edit&&['DIV','P'].includes(node.nodeName)&&out.length&&out.at(-1).code!=='\\n')out.push({code:'\\n'});
   for(const child of node.childNodes)walk(child);
  };
  walk(edit);return out;
 }
 function readRaw(){
  if(rawDirty)throw Error('Apply or discard the advanced text before saving.');
  const runs=getRuns(),seen=runs.filter(r=>r.opaque).map(r=>r.code);
  if(seen.length!==opaque.length||opaque.some((c,i)=>seen[i]!==c))throw Error('An original game effect was removed or moved. Undo the change, or edit it deliberately in Advanced.');
  return visualDialogueText(runs);
 }
 function bounds(){return typeof placeholderWidths==='function'?placeholderWidths():placeholderWidths;}
 function resolved(){if(!edited&&!rawDirty)return {text:initial,error:''};const original=readRaw();if(!fitMetrics)return {text:original,error:''};try{return {text:fitEditableFieldDialogue(original,fitMetrics,bounds()),error:''};}catch(e){return {text:original,error:e.message};}}
 function read(){return resolved().text;}
 function show(){
  try{
   const current=resolved(),src=current.text,steps=dialoguePreviewSteps(src);
   step=Math.min(step,steps.length-1);
   view.textContent=steps[step].text;
   prev.disabled=step===0;next.disabled=step===steps.length-1;
   next.textContent=steps[step].next==='Scroll line'?'Scroll line':'Next';
   $('[data-dialogue-arrow]').hidden=next.disabled;
   $('[data-dialogue-count]').textContent=(step+1)+' of '+steps.length;
   const layout=inspectFieldDialogueLayout(src,fitMetrics,typeof placeholderWidths==='function'?placeholderWidths():placeholderWidths);
   const problem=layout.issues[0],unmeasured=layout.unknown[0];
   previewFits=!!fitMetrics&&!problem&&!unmeasured;fitPreview();
   status.textContent=current.error?'Auto-fit unavailable: '+current.error:problem?(problem.message+(layout.issues.length>1?' '+(layout.issues.length-1)+' more layout issue(s).':'')):unmeasured?unmeasured.message:fitMetrics?(edited?'Auto-fitted · ':'')+layout.measured+' line(s) against '+fitMetrics.width+' native pixels.':'';
   status.classList.toggle('native-dialogue-layout-warning',!!(current.error||problem||unmeasured));
  }catch(error){status.textContent=error.message;}
 }
 function set(src,{autoFitInitial=false}={}){
  const runs=dialogueRuns(src);opaque=runs.filter(r=>r.opaque).map(r=>r.code);
  edit.replaceChildren(...runs.map(r=>r.code?chip(r):doc.createTextNode(r.text)));
  savedRange=null;step=0;rawDirty=false;edited=autoFitInitial;initial=src;raw.value=src;show();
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
  if(nodes.length){const last=nodes.at(-1);if(last.nodeName==='BR'){
   // Chromium may normalize a caret directly after BR to the previous line.
   // A zero-width text anchor guarantees a real caret position on the new
   // line; getRuns strips anchors, so none enter native dialogue.
   const anchor=doc.createTextNode('\u200b');last.after(anchor);range.setStart(anchor,1);
  }else range.setStartAfter(last);}
  range.collapse(true);edit.focus({preventScroll:true});sel().removeAllRanges();sel().addRange(range);edited=true;remember();show();
 }
 const insertCode=i=>insert([chip(dialogueRuns(tools[i][0])[0])]);
 for(const b of root.querySelectorAll('[data-dialogue-insert]')){
  b.addEventListener('pointerdown',remember);
  b.onclick=()=>insertCode(Number(b.dataset.dialogueInsert));
 }
 fit.onclick=()=>{try{const original=readRaw(),fitted=fitEditableFieldDialogue(original,fitMetrics,bounds());validate(fitted);set(fitted);status.textContent='Lines fitted to '+fitMetrics.width+' native pixels (space reserved for the arrow). Page breaks retained.';}catch(e){status.textContent=e.message;}};
 edit.oninput=e=>{edited=true;remember();if(!composing&&!e.isComposing)show();};
 edit.oncompositionstart=()=>{composing=true;};edit.oncompositionend=()=>{composing=false;edited=true;remember();show();};
 edit.onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();if(!e.isComposing&&!composing){e.preventDefault();insertCode(e.shiftKey?2:0);}}};
 edit.addEventListener('beforeinput',e=>{
  if((e.inputType==='insertParagraph'||e.inputType==='insertLineBreak')&&e.cancelable&&!e.isComposing&&!composing){e.preventDefault();insertCode(0);}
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
