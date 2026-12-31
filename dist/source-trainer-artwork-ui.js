import {inspectTrainerArtwork, projectedTrainerArtwork, packTrainerArtworkRGBA, queueTrainerArtwork, trainerArtworkPNG} from './source-trainer-artwork.js';

function previewData(b){
 let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return 'data:image/png;base64,'+btoa(s);
}
async function readArt(file,role){
 if(!file||file.size>1024*1024)throw Error('Choose a PNG under 1 MB.');
 const b=new Uint8Array(await file.arrayBuffer());
 if(b.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)||String.fromCharCode(...b.subarray(12,16))!=='IHDR')throw Error('Choose a PNG, not another picture format.');
 const v=new DataView(b.buffer),w=v.getUint32(16),h=v.getUint32(20);
 if(role==='front'?(w!==64||h!==64):!(w===64&&h===256||w===256&&h===64))throw Error(role==='front'?'The front must be 64 × 64 pixels.':'Use a 64 × 256 or 256 × 64 back sheet, with four 64 × 64 frames.');
 const img=await createImageBitmap(new Blob([b],{type:'image/png'}));
 try{
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0);return packTrainerArtworkRGBA(w,h,ctx.getImageData(0,0,w,h).data,role);
 }finally{img.close();}
}
export function sourceTrainerArtworkUI(api,{files,settings,content,actions,button,status,state}){
 let projected=files;
 try{projected=projectedTrainerArtwork(files,settings.engine,settings);}catch(e){content.innerHTML='<p class="callout">Review or discard the queued trainer before assigning art.</p>';actions('');return;}
 const v=inspectTrainerArtwork(projected,settings.engine);
 if(!v?.candidates.length){content.innerHTML='<p class="callout">Attach reviewed Yellow Heart &amp; Soul source. For an opponent front picture, first create and queue your trainer.</p>';actions('');return;}
 const options=v.candidates;let selected=options.find(c=>c.role+':'+c.target===state.trainerArtworkTarget)||options[0],draft=null,loading=false;
 const $=id=>content.querySelector('#'+id),a=id=>document.getElementById(id);
 const pending=()=>settings.sourceTrainerArtwork?.rows.find(r=>r.role===selected.role&&r.target===selected.target);
 const installed=()=>v.rows.find(r=>r.role===selected.role&&r.target===selected.target);
 const canLeave=()=>{if(loading||draft)throw Error('Queue or discard the artwork before leaving.');};state.trainerArtworkCanLeave=canLeave;
 content.innerHTML='<h3>Trainer battle artwork</h3><p>Give a trainer their own battle picture without replacing a shared class sprite.</p><label>Trainer or partner<select id="trainerArtworkTarget"></select></label><p id="trainerArtworkHelp"></p><label>Import artwork PNG<input id="trainerArtworkPNG" type="file" accept="image/png,.png"></label><div id="trainerArtworkPreview"></div><p class="hint-line">Use up to 15 colours plus a transparent background. This does not change overworld sprites or the trainer class.</p>';
 const select=$('trainerArtworkTarget');select.replaceChildren(...options.map(c=>new Option(c.name+' · '+(c.role==='front'?'opponent front':'battle partner back'),c.role+':'+c.target)));
 actions(button('trainerArtworkQueue','Queue trainer artwork','class="primary"')+button('trainerArtworkDiscard','Discard unqueued artwork')+button('trainerArtworkRemove','Remove queued change'));
 function draw(){
  select.value=state.trainerArtworkTarget=selected.role+':'+selected.target;
  $('trainerArtworkHelp').textContent=selected.role==='front'?'Opponent introduction: one 64 × 64 frame.':'Ally’s side of a partner battle: four 64 × 64 frames. An opponent does not show a back picture.';
  const p=$('trainerArtworkPreview'),q=pending(),r=installed(),image=draft||q?.image;
  p.replaceChildren();if(image||r){
   const label=document.createElement('p');label.textContent=draft?'Unqueued preview':q?'Queued artwork':'Installed native artwork';
   const url=previewData(image?trainerArtworkPNG(image):files.get('graphics/trainers/'+(selected.role==='front'?'front_pics':'back_pics')+'/pb_artwork_'+r.slot+'.png'));p.append(label);
   if(selected.role==='front'){
    const img=document.createElement('img');img.alt='Trainer front picture';img.width=128;img.height=128;img.style.imageRendering='pixelated';img.src=url;p.append(img);
   }else{
    const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;max-width:280px';p.append(grid);
    for(let i=0;i<4;i++){
     const cell=document.createElement('figure'),frame=document.createElement('div'),title=document.createElement('figcaption');
     cell.style.margin='0';frame.style.cssText='width:96px;height:96px;image-rendering:pixelated;background-repeat:no-repeat;background-size:96px 384px';frame.style.backgroundImage='url('+url+')';frame.style.backgroundPosition='0 -'+(i*96)+'px';title.textContent='Frame '+(i+1);cell.append(frame,title);grid.append(cell);
    }
   }
  }
  a('trainerArtworkQueue').disabled=!draft||loading;a('trainerArtworkDiscard').disabled=!draft||loading;a('trainerArtworkRemove').disabled=!q||!!draft||loading;
 }
 select.onchange=()=>{try{canLeave();selected=options.find(c=>c.role+':'+c.target===select.value)||selected;$('trainerArtworkPNG').value='';draw();}catch(e){select.value=state.trainerArtworkTarget;api.error(e);}};
 $('trainerArtworkPNG').onchange=async()=>{const input=$('trainerArtworkPNG');if(!input.files?.[0]||loading)return;loading=true;draw();try{draft=await readArt(input.files[0],selected.role);status('Review the picture, then queue it before exporting.');}catch(e){api.error(e);input.value='';}finally{loading=false;draw();}};
 a('trainerArtworkDiscard').onclick=()=>{draft=null;$('trainerArtworkPNG').value='';draw();};
 a('trainerArtworkQueue').onclick=()=>{try{if(!draft||loading)return;const q=queueTrainerArtwork(files,settings.engine,settings.sourceTrainerArtwork,selected.role,selected.target,draft,settings);api.change(()=>{settings.sourceTrainerArtwork=q;});draft=null;$('trainerArtworkPNG').value='';api.refresh();draw();status('Trainer artwork queued. Export and rebuild the source.');}catch(e){api.error(e);}};
 a('trainerArtworkRemove').onclick=()=>{try{canLeave();const q=settings.sourceTrainerArtwork,rows=q?.rows.filter(r=>r.role!==selected.role||r.target!==selected.target)||[];api.change(()=>{if(rows.length)settings.sourceTrainerArtwork={...q,rows};else delete settings.sourceTrainerArtwork;});api.refresh();draw();status('Queued picture change removed.');}catch(e){api.error(e);}};
 draw();
}
