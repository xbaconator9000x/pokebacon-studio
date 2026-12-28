import {inspectSourceNeighbourHouse,defaultNeighbourDialogue,NEIGHBOUR_DIALOGUE,validateNeighbourDialogue,validateSourceNeighbourHouse,extendNeighbourLot,applySourceNeighbourHouse} from './source-neighbour-house.js';
import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {sourceMapArtwork} from './decomp-project.js';
export function sourceNeighbourHouseUI(api,{files,settings,content,actions,button,state,status}){
 const p=inspectSourceNeighbourHouse(files,settings.engine),esc=api.esc;
 if(!p){content.innerHTML='<p class="callout">This source does not have the reviewed Pallet Town lot.</p>';actions('');return;}
 let working={...(settings.sourceNeighbourHouse?.dialogue||defaultNeighbourDialogue(files))},baseline=JSON.stringify(working),key=state.neighbourDialogueKey||'greenGreeting';
 if(!Object.hasOwn(working,key))key='greenGreeting';
 content.innerHTML='<p>Give the unchosen Kanto hero their own house without shifting the original town or its routes.</p>'+
 '<label>Placement<select id="neighbourPlacement"><option value="east">New east-side lot (10 columns)</option></select></label>'+
 '<label>Room template<select id="neighbourRoom"><option value="blue">Blue’s house · single floor</option></select></label>'+
 '<p class="hint-line">The tool keeps the original 24 × 20 town coordinates, copies the existing house artwork into a new lot, extends the solid tree boundary and adds one new room ID. The sign and resident follow the player’s gender.</p>'+
 '<p><b>Boy protagonist:</b> Green lives here.<br><b>Girl protagonist:</b> Red lives here.</p>'+
 '<button type="button" id="neighbourPreview">Preview town and room</button>'+
 '<div id="neighbourMaps" hidden><p class="hint-line">Source tile art · markers show doorway, sign and resident position. Native playtest required.</p><label>Town expansion</label><canvas id="neighbourOutdoor" style="width:100%;image-rendering:pixelated;display:block"></canvas>'+
 '<label>Indoor room</label><canvas id="neighbourIndoor" style="width:100%;max-width:260px;image-rendering:pixelated;display:block"></canvas></div>'+
 '<p id="neighbourPreviewStatus" class="hint-line" role="status"></p>'+
 '<label>Resident &amp; house sign dialogue<select id="neighbourDialogueKey">'+NEIGHBOUR_DIALOGUE.map(([k,label])=>'<option value="'+esc(k)+'" '+(k===key?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+dialogueComposerMarkup+
 '<p class="hint-line">Edit the greeting and sign for each character. No starter is given and no original quest flag is changed.</p>';
 const $=s=>content.querySelector(s),metrics=readFieldDialogueMetrics(files),composer=mountDialogueComposer($('#nativeDialogueComposer'),v=>validateNeighbourDialogue(files,{...working,[key]:v}),metrics);
 function read(){working[key]=composer.read();validateNeighbourDialogue(files,working);}
 function show(){state.neighbourDialogueKey=key;$('#neighbourDialogueKey').value=key;composer.set(working[key]);}
 state.neighbourCanLeave=()=>{read();if(JSON.stringify(working)!==baseline)throw Error('Queue the neighbour dialogue or discard unqueued text before leaving.');};
 $('#neighbourDialogueKey').onchange=e=>{try{read();key=e.target.value;show();}catch(err){e.target.value=key;api.error(err);}};
 async function preview(){
  const control=$('#neighbourPreview'),label=$('#neighbourPreviewStatus');control.disabled=true;label.textContent='Reading native tile art…';
  try{
   const outdoor=extendNeighbourLot(files.get('data/layouts/PalletTown_Frlg/map.bin')),indoor=files.get('data/layouts/PalletTown_RivalsHouse_Frlg/map.bin');
   for(const [id,data,w,h,source,markers]of [
    ['neighbourOutdoor',outdoor,p.width,p.height,'PalletTown_Frlg',[[p.door,'#fff'],[p.sign,'#ffd54f']]],
    ['neighbourIndoor',indoor,p.inn.width,p.inn.height,'PalletTown_RivalsHouse_Frlg',[[p.inside,'#fff'],[p.resident,'#92f9ff']]],
   ]){
    const canvas=$('#'+id);canvas.width=w*16;canvas.height=h*16;const ctx=canvas.getContext('2d'),view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const tiles=Array.from({length:w*h},(_,i)=>view.getUint16(i*2,true)&1023),art=await sourceMapArtwork(files,source,[...new Set(tiles)],{allowUnavailable:true});
    if(art.size!==new Set(tiles).size)throw Error('Some source metatiles are unavailable; do not rely on an incomplete map preview.');
    for(const [i,tile]of tiles.entries())ctx.putImageData(new ImageData(art.get(tile),16,16),i%w*16,Math.floor(i/w)*16);
    for(const [{x,y},colour]of markers){ctx.strokeStyle=colour;ctx.lineWidth=1;ctx.strokeRect(x*16+1,y*16+1,14,14);}
   }
   $('#neighbourMaps').hidden=false;label.textContent='Preview ready · both existing maps retained and room cloned.';
  }catch(e){label.textContent='Preview unavailable: '+e.message;}finally{control.disabled=false;}
 }
 $('#neighbourPreview').onclick=preview;
 actions(button('neighbourQueue','Queue neighbour house','class="primary"')+button('neighbourDiscard','Discard unqueued')+(settings.sourceNeighbourHouse?button('neighbourRestore','Restore original town'):''));
 document.querySelector('#neighbourQueue').onclick=()=>{try{read();const r={version:1,placement:$('#neighbourPlacement').value,dialogue:{...working}};validateSourceNeighbourHouse({sourceNeighbourHouse:r});applySourceNeighbourHouse(files,files,settings.engine,{sourceNeighbourHouse:r});api.change(()=>{settings.sourceNeighbourHouse=r;});api.refresh();baseline=JSON.stringify(working);status('Neighbour house queued. Review & build to export source.');}catch(e){api.error(e);}};
 document.querySelector('#neighbourDiscard').onclick=()=>{working={...(settings.sourceNeighbourHouse?.dialogue||defaultNeighbourDialogue(files))};baseline=JSON.stringify(working);show();};
 const restore=document.querySelector('#neighbourRestore');if(restore)restore.onclick=()=>{api.change(()=>{delete settings.sourceNeighbourHouse;});working=defaultNeighbourDialogue(files);baseline=JSON.stringify(working);api.refresh();show();status('Original town restored.');};
 show();
}
