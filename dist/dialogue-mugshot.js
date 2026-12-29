import {MUGSHOT_EXPRESSIONS,spriteViewPalette} from './sprite-workbench.js';

export function mugshotGroups(project){return (project.spriteStudio?.groups||[]).filter(g=>g.kind==='character'&&g.views?.mugshot?.frames?.some(f=>f.some(Boolean)));}
export function validateMugshot(project,value){
 if(value===undefined||value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['groupId','frame','side'].includes(k))||typeof value.groupId!=='string'||!Number.isInteger(value.frame)||value.frame<0||value.frame>=MUGSHOT_EXPRESSIONS.length||!['left','right'].includes(value.side))throw Error('Choose a valid dialogue mugshot, expression and side.');
 const group=mugshotGroups(project).find(g=>g.id===value.groupId);
 if(!group||!group.views.mugshot.frames[value.frame]?.some(Boolean))throw Error('Draw or import the selected character’s mugshot expression first.');
 return group;
}
export function rejectNativeMugshot(value){if(value!=null)throw Error('Dialogue mugshots are saved in this editable project and preview, but no reviewed native mugshot adapter is available for this game. Remove the mugshot before compiling a playable ROM.');}
export function mugshotImage(project,value,doc=globalThis.document){
 const group=validateMugshot(project,value);if(!group)return null;
 const v=group.views.mugshot,palette=spriteViewPalette(group,'mugshot'),c=doc.createElement('canvas');c.width=v.width;c.height=v.height;const ctx=c.getContext('2d'),img=ctx.createImageData(v.width,v.height);v.frames[value.frame].forEach((n,i)=>{const rgb=parseInt(palette[n].slice(1),16);img.data.set([rgb>>>16,rgb>>>8&255,rgb&255,n?255:0],i*4);});ctx.putImageData(img,0,0);
 return {url:c.toDataURL('image/png'),name:group.name+' · '+MUGSHOT_EXPRESSIONS[value.frame],side:value.side};
}
export function mugshotPreviewMarkup(project,value,esc,text){
 const image=value?mugshotImage(project,value):null;
 return '<div class="dialogue-preview'+(image?' dialogue-with-mugshot '+image.side:'')+'">'+(image?'<img alt="'+esc(image.name)+'" src="'+esc(image.url)+'">':'')+'<div>'+esc(text).replace(/\n/g,'<br>')+'</div></div>';
}
export function mugshotEditorMarkup(index='',value){
 return '<details data-mugshot-editor="'+String(index)+'"'+(value?' open':'')+'><summary>Speaker mugshot · optional</summary><p class="hint-line">Draw a 64 × 64, 16-colour expression in Sprite Workshop or NPC Workshop. Editable project and generic event preview only. Reviewed native source dialogue calls have their own source tool.</p><label>Speaker<select data-mugshot-group></select></label><label>Expression<select data-mugshot-frame></select></label><label>Side<select data-mugshot-side><option value="left">Left</option><option value="right">Right</option></select></label><div data-mugshot-preview></div></details>';
}
export function mountMugshotEditor(root,project,initial,esc,getText,input){
 const groupInput=root.querySelector('[data-mugshot-group]'),frameInput=root.querySelector('[data-mugshot-frame]'),sideInput=root.querySelector('[data-mugshot-side]'),preview=root.querySelector('[data-mugshot-preview]'),groups=mugshotGroups(project);
 groupInput.innerHTML='<option value="">No mugshot</option>'+groups.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');
 groupInput.value=initial?.groupId||'';sideInput.value=initial?.side||'left';
 function frames(preferred){const g=groups.find(x=>x.id===groupInput.value);frameInput.innerHTML=g?g.views.mugshot.frames.map((f,i)=>f.some(Boolean)?'<option value="'+i+'">'+MUGSHOT_EXPRESSIONS[i]+'</option>':'').join(''):'<option value="">No expression</option>';frameInput.disabled=sideInput.disabled=!g;if(preferred!==undefined){if(!Array.from(frameInput.options).some(o=>o.value===String(preferred))){const option=frameInput.ownerDocument.createElement('option');option.value=String(preferred);option.textContent='Missing expression';frameInput.prepend(option);}frameInput.value=String(preferred);}}
 function read(){if(!groupInput.value){if(initial&&!groups.some(g=>g.id===initial.groupId)&&!groupInput.dataset.changed)throw Error('The stored mugshot is missing. Choose No mugshot or another character.');return undefined;}const v={groupId:groupInput.value,frame:Number(frameInput.value),side:sideInput.value};validateMugshot(project,v);return v;}
 function draw(){try{preview.innerHTML=mugshotPreviewMarkup(project,read(),esc,String(getText()||'Dialogue').slice(0,1000));}catch(e){preview.textContent=e.message;}}
 groupInput.onchange=()=>{groupInput.dataset.changed='true';frames();draw();};frameInput.onchange=sideInput.onchange=draw;input?.addEventListener('input',draw);frames(initial?.frame);draw();return {read,draw};
}
