import {applySourceTradeHouse,tradeHouseReport} from './source-trade-house.js';
import {sourceMapView,sourceMapArtwork,blockMetatile} from './decomp-project.js';
export function sourceTradeHouseUI(api,{files,settings,content,actions,button,status}){
 const $=q=>content.querySelector(q);
 content.innerHTML='<h3>Relocate the Jynx trade</h3><p>Move the existing couple from Cerulean to the unused green house in southeast Celadon. The old trade script and completion flag remain unchanged. The new house is accessible in both Kanto eras.</p><p class="hint-line">Reviewed source only. No unrelated warps or shared tileset/layout are changed.</p><button id="tradeHousePreview">Preview both locations</button><p id="tradeHousePreviewStatus" role="status"></p><div id="tradeHouseMaps" hidden><p>Early Kanto exterior</p><canvas id="tradeHouseEarly" style="width:100%;image-rendering:pixelated;display:block"></canvas><p>Later Kanto exterior</p><canvas id="tradeHouseLater" style="width:100%;image-rendering:pixelated;display:block"></canvas><p>Early room (actor markers)</p><canvas id="tradeHouseRoom" style="width:100%;max-width:240px;image-rendering:pixelated;display:block"></canvas><p>Later room (actor markers)</p><canvas id="tradeHouseRoomLater" style="width:100%;max-width:240px;image-rendering:pixelated;display:block"></canvas></div>';
 async function draw(candidate,map,canvas,crop,actors){
  const v=sourceMapView(candidate,map),[x,y,w,h]=crop||[0,0,v.width,v.height];
  let tiles=[];for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++)tiles.push(blockMetatile(v.blocks[(y+iy)*v.width+x+ix]));
  const art=await sourceMapArtwork(candidate,map,tiles);
  canvas.width=w*16;canvas.height=h*16;const c=canvas.getContext('2d');
  tiles.forEach((id,i)=>c.putImageData(new ImageData(art.get(id),16,16),i%w*16,Math.floor(i/w)*16));
  if(actors){c.strokeStyle='#ffd54f';c.lineWidth=1;for(const e of v.events.filter(e=>e.list==='object_events'))c.strokeRect(e.x*16+1,e.y*16+1,14,14);}
 }
 $('#tradeHousePreview').onclick=async()=>{const b=$('#tradeHousePreview'),m=$('#tradeHousePreviewStatus');b.disabled=true;m.textContent='Reading native map graphics…';try{
  const candidate=applySourceTradeHouse(files,files,settings.engine,{sourceTradeHouse:{version:1}});
  await draw(candidate,'CeladonCity_Frlg',$('#tradeHouseEarly'),[30,24,24,9]);
  await draw(candidate,'CeladonCity_hns',$('#tradeHouseLater'),[30,24,24,9]);
  await draw(candidate,tradeHouseReport[0].newMap,$('#tradeHouseRoom'),null,true);
  await draw(candidate,tradeHouseReport[1].newMap,$('#tradeHouseRoomLater'),null,true);
  $('#tradeHouseMaps').hidden=false;m.textContent='Native source preview ready. Actual emulator validation is still required.';
 }catch(e){m.textContent=e.message;}finally{b.disabled=false;}};
 actions(button('tradeHouseQueue','Queue trade house','class="primary"')+(settings.sourceTradeHouse?button('tradeHouseRestore','Restore original location'):''));
 document.querySelector('#tradeHouseQueue').onclick=()=>{try{const q={version:1};applySourceTradeHouse(files,files,settings.engine,{sourceTradeHouse:q});api.change(()=>{settings.sourceTradeHouse=q;});api.refresh();status('Trade relocation queued. Export and reattach before editing the relocated gift room.');}catch(e){api.error(e)}};
 const restore=document.querySelector('#tradeHouseRestore');if(restore)restore.onclick=()=>{api.change(()=>delete settings.sourceTradeHouse);api.refresh();status('Original trade location restored.');};
}
