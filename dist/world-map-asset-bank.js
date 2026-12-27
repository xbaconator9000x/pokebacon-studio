import {readRegionMap,regionProfile,regionPixels} from './region-map.js';
import {decompressLZ} from './rom.js';
import {spriteId} from './sprite-workbench.js';
import {STOCK_FIRE_RED_SHA} from './verified-frlg.js';
const EMERALD='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
// Metadata only. These offsets and SHA-256s were verified against the exact
// source ROM and source artwork. The graphics are read from the user's ROM.
const FR=[
 ['Small scrolling cursor',0x3ef4e0,0x3ef25c,16,32,16,16,true,'6e97e77b593ee1989220ccf6d430b600eea5bf54c4fd28cc6507386543ff51e6','11908e633faa13dcf0bc449464823dc5fe1f761dd738a920847a874a8d9b8c5b'],
 ['Player position · Red',0x3ef524,0x3ef27c,16,16,16,16,true,'0b8cef3bbd40ac86022e77fb83f74a6a48c27acf5a6769b372ee4aef448617a3','568cc502aa48990bb7ddb19e29385c1179f16dff0ca81edb0e06a01764741c79'],
 ['Player position · Leaf',0x3ef59c,0x3ef29c,16,16,16,16,true,'4e057b23ecb5d1449e601be3668b397f09a98782593f0e06d453946d9949446f','568cc502aa48990bb7ddb19e29385c1179f16dff0ca81edb0e06a01764741c79']
];
const EE=[
 ['Small scrolling cursor',0x59f60c,0x59f5ec,16,32,16,16,true,'6e97e77b593ee1989220ccf6d430b600eea5bf54c4fd28cc6507386543ff51e6','11908e633faa13dcf0bc449464823dc5fe1f761dd738a920847a874a8d9b8c5b'],
 ['Large scrolling cursor',0x59f650,0x59f5ec,32,96,32,32,true,'2fe6e1b20a79c9bf8502eae08061715bbf95c549336319eeaa4b5bead31b168f','11908e633faa13dcf0bc449464823dc5fe1f761dd738a920847a874a8d9b8c5b'],
 ['Player position · Brendan',0x5a084c,0x5a082c,16,16,16,16,false,'4a736cbb7ea76634ecb08757143d95fa7a894ff5ae59263494c87bac527484d3','46a48ce199a070c77b11d872d48c2025a23e16beee9f3fda4441491e637e6d37'],
 ['Player position · May',0x5a08ec,0x5a08cc,16,16,16,16,false,'6b484683e50e2fdc8653e3ed96f19c48c155fbfe840fbd112c0c96c56ce699c5','cc3a0428e196db601c66e1f62831caba6eb9eca15759af7403d638e18bdbc2c9'],
 ['Fly-target marker sheet',0x5a1d68,0x5a1d48,16,56,16,8,true,'ac2815fb17e2815d82148466e55380d053532008cd0bd079445781ac5a61472e','c44e0b6b334a9d75574f26ee02735ea79e7bb02fbe2e136c8886b23fd8fea774']
];
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
function decodeIndexed(raw,palette,w,h){const rgba=new Uint8ClampedArray(w*h*4),v=new DataView(palette.buffer,palette.byteOffset,palette.byteLength);let offset=0;for(let ty=0;ty<h;ty+=8)for(let tx=0;tx<w;tx+=8)for(let y=0;y<8;y++)for(let x=0;x<8;x+=2){const b=raw[offset++];for(let i=0;i<2;i++){const index=i?b>>4:b&15;if(!index)continue;const n=v.getUint16(index*2,true),at=((ty+y)*w+tx+x+i)*4;rgba.set([Math.round((n&31)*255/31),Math.round((n>>5&31)*255/31),Math.round((n>>10&31)*255/31),255],at);}}return rgba;}
export async function readNativeWorldSprites(reader,hash){
 regionProfile(hash);const profile=hash===STOCK_FIRE_RED_SHA?FR:hash===EMERALD?EE:null;
 if(!profile)throw Error('Native cursor and player-icon extraction needs a reviewed stock ROM.');
 const out=[];for(const [name,at,pal,width,height,frameWidth,frameHeight,compressed,graphicsHash,paletteHash] of profile){
  const raw=compressed?decompressLZ(reader.bytes,at,width*height/2):reader.bytes.slice(at,at+width*height/2);
  const palette=reader.bytes.slice(pal,pal+32);
  if(raw.length!==width*height/2||palette.length!==32||await sha(raw)!==graphicsHash||await sha(palette)!==paletteHash)throw Error('Native map icon bytes failed verification: '+name+'.');
  out.push({name,width,height,frameWidth,frameHeight,frames:(width/frameWidth)*(height/frameHeight),rgba:decodeIndexed(raw,palette,width,height),sourceId:hash,address:at,paletteAddress:pal,graphicsHash,paletteHash});
 }return out;
}
export function nativeWorldTile(native,tile,palette=0){const bytes=native.bpp===8?64:32,count=native.tiles.length/bytes,banks=native.paletteBanks||5;if(!Number.isInteger(tile)||tile<0||tile>=count||!Number.isInteger(palette)||palette<0||palette>=banks)throw Error('Choose a valid native tile and palette.');const spec={...native,width:1,height:1},rgba=regionPixels(spec,[tile|(native.bpp===8?0:palette<<12)]);return{name:'Town Map tile '+tile+' · palette '+palette,width:8,height:8,frameWidth:8,frameHeight:8,frames:1,rgba};}
// Representative cells visually checked against the exact native Kanto and
// Hoenn pages. These are complete native tiles, including background pixels.
const SAMPLES={
 [STOCK_FIRE_RED_SHA]:[
 ['Town / city marker · red',8,15,1,1,[0x1001]],
 ['Land route · horizontal',13,10,1,1,[0x0079]],
 ['Water route · horizontal',14,18,1,1,[0x0004]]
 ],
 [EMERALD]:[
 ['Town marker · red',13,2,1,1,[0x14]],
 ['Town marker · blue',4,2,1,1,[0x0d]],
 ['City marker · horizontal',9,8,2,1,[0x4b,0x4c]],
 ['Land route · horizontal',3,2,1,1,[0x0c]],
 ['Water route · horizontal',14,12,1,1,[0x4d]]
 ]
};
export function nativeWorldSamples(native,hash){
 const entries=SAMPLES[hash];if(!entries)throw Error('Curated markers require a reviewed stock map.');
 const width=native.width||30,page=native.pages[0];return entries.map(([name,x,y,cols,rows,words])=>{
 const cells=Array.from({length:cols*rows},(_,i)=>page[(y+Math.floor(i/cols))*width+x+i%cols]);if(cells.some((n,i)=>n!==words[i]))throw Error('Native source marker cell changed: '+name+'.');
 return{name,width:cols*8,height:rows*8,frameWidth:cols*8,frameHeight:rows*8,frames:1,rgba:regionPixels({...native,width:cols,height:rows},cells),sourceId:hash,tileWords:[...words],sourceCell:{page:0,x,y}};
 });
}
export const genericWorldAssets=['Town marker','City marker','Route marker','Cave marker','Location marker','Editor cursor','Player position'];
function genericCanvas(name){const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.lineWidth=2;x.strokeStyle='#5b4a3a';x.fillStyle='#e6a055';if(name==='Editor cursor'){x.strokeStyle='#f8f8f8';x.strokeRect(2,2,12,12);x.strokeStyle='#354867';x.strokeRect(3,3,10,10);}else if(name==='Player position'){x.fillStyle='#f8f8f8';x.beginPath();x.moveTo(8,2);x.lineTo(13,11);x.lineTo(8,9);x.lineTo(3,11);x.closePath();x.fill();x.stroke();}else if(name==='Cave marker'){x.fillStyle='#aaa28c';x.beginPath();x.moveTo(8,3);x.lineTo(14,13);x.lineTo(2,13);x.closePath();x.fill();x.stroke();}else if(name==='Route marker'){x.fillStyle='#f5d77b';x.beginPath();x.arc(8,8,4,0,Math.PI*2);x.fill();x.stroke();}else{x.fillRect(name==='City marker'?2:4,name==='City marker'?2:4,name==='City marker'?12:8,name==='City marker'?12:8);x.strokeRect(name==='City marker'?2:4,name==='City marker'?2:4,name==='City marker'?12:8,name==='City marker'?12:8);}return c;}
function spriteCanvas(sprite,frame=null){const c=document.createElement('canvas'),s=document.createElement('canvas');s.width=sprite.width;s.height=sprite.height;s.getContext('2d').putImageData(new ImageData(sprite.rgba,sprite.width,sprite.height),0,0);if(frame===null)return s;const cols=sprite.width/sprite.frameWidth;c.width=sprite.frameWidth;c.height=sprite.frameHeight;c.getContext('2d').drawImage(s,(frame%cols)*c.width,Math.floor(frame/cols)*c.height,c.width,c.height,0,0,c.width,c.height);return c;}
export async function worldMapAssetBank(api){
 const $=q=>document.querySelector(q),e=api.esc,session=api.session();let native=null,sprites=[],samples=[],nativeNotice='Attach a verified stock FireRed or Emerald ROM to browse its private native sprites and tile atlas.';
 if(session)try{regionProfile(session.id);native=readRegionMap(session.reader,session.id);sprites=await readNativeWorldSprites(session.reader,session.id);samples=nativeWorldSamples(native,session.id);nativeNotice='Artwork extracted locally from '+native.profile.label+'. Your ROM is unchanged. Project/PNG exports containing these assets are for your private use.';}catch(err){native=null;sprites=[];samples=[];nativeNotice=err.message;}
 let lastCanvas=null,lastName='',sprite=null;const handle=fn=>async(...a)=>{try{await fn(...a);}catch(err){api.error(err);}};
 api.modal('World Map asset bank',`<p>Original generic marker artwork is available without a ROM. Native stock sprites/tiles are extracted privately from your own opened game, never bundled with this editor.</p><label>Original marker<select id="wmGenericAsset">${genericWorldAssets.map(n=>`<option>${n}</option>`).join('')}</select></label><button id="wmUseGeneric" type="button">Preview original marker</button><p class="small">${e(nativeNotice)}</p>${native?`<label>Native sprite<select id="wmBankSprite">${sprites.map((n,i)=>`<option value="${i}">${e(n.name)}</option>`).join('')}</select></label><label>Frame<select id="wmBankFrame"><option value="all">Full sheet</option></select></label><button id="wmPreviewSprite" type="button">Preview native icon</button><h3>Curated native markers &amp; routes</h3><p class="small">Verified cells from the actual stock map. Includes the original terrain/background pixel colours.</p><div style="display:flex;gap:6px;flex-wrap:wrap">${samples.map((a,i)=>`<button type="button" data-wm-sample="${i}" style="min-width:108px;flex:1"><canvas data-wm-sample-canvas="${i}" width="${a.width}" height="${a.height}" style="width:${a.width*3}px;image-rendering:pixelated;display:block;margin:auto"></canvas>${e(a.name)}</button>`).join('')}</div><h3>Native Town Map tiles</h3><label>Palette<select id="wmBankPalette">${Array.from({length:native.paletteBanks||5},(_,i)=>`<option value="${i}">${i}</option>`).join('')}</select></label><p>Choose actual tile artwork for towns, routes, caves and terrain. This atlas does not guess each tile's role.</p><div style="max-height:170px;overflow:auto"><canvas id="wmBankAtlas" style="width:256px;max-width:100%;image-rendering:pixelated"></canvas></div><label>Native tile<input id="wmBankTile" type="number" min="0" max="${native.tiles.length/(native.bpp===8?64:32)-1}" value="0"></label><button id="wmPreviewTile" type="button">Preview native tile</button>`:''}
 <h3 id="wmBankPreviewName">Preview</h3><canvas id="wmBankPreview" style="width:96px;height:auto;image-rendering:pixelated;background:#8994a3"></canvas><label>Asset name<input id="wmBankName" maxlength="80"></label><button id="wmBankSave" type="button">Save to project artwork library</button><button id="wmBankBack" type="button">Back to World Map</button>`,null,'Done');
 function preview(c,name){lastCanvas=c;lastName=name;const dst=$('#wmBankPreview');dst.width=c.width;dst.height=c.height;dst.getContext('2d').drawImage(c,0,0);$('#wmBankPreviewName').textContent=name;$('#wmBankName').value=name;}
 function generic(){const name=$('#wmGenericAsset').value;preview(genericCanvas(name),name);sprite=null;}$('#wmUseGeneric').onclick=generic;generic();
 if(native){
  for(const el of document.querySelectorAll('[data-wm-sample-canvas]')){const a=samples[+el.dataset.wmSampleCanvas];el.getContext('2d').putImageData(new ImageData(a.rgba,a.width,a.height),0,0);}for(const b of document.querySelectorAll('[data-wm-sample]'))b.onclick=()=>{const a=samples[+b.dataset.wmSample];preview(spriteCanvas(a),'Private '+a.name);sprite=null;};
  const count=native.tiles.length/(native.bpp===8?64:32),atlas=$('#wmBankAtlas');
  const drawAtlas=()=>{atlas.width=128;atlas.height=Math.ceil(count/16)*8;const ctx=atlas.getContext('2d'),bank=+$('#wmBankPalette').value;for(let i=0;i<count;i++){const t=nativeWorldTile(native,i,bank);ctx.putImageData(new ImageData(t.rgba,8,8),i%16*8,Math.floor(i/16)*8);}};drawAtlas();$('#wmBankPalette').onchange=drawAtlas;
  function tile(){const t=nativeWorldTile(native,+$('#wmBankTile').value,+$('#wmBankPalette').value);preview(spriteCanvas(t),'Private '+t.name);sprite=null;}
  $('#wmPreviewTile').onclick=handle(tile);atlas.onclick=handle(ev=>{const r=atlas.getBoundingClientRect(),x=Math.floor((ev.clientX-r.left)*atlas.width/r.width/8),y=Math.floor((ev.clientY-r.top)*atlas.height/r.height/8),i=y*16+x;if(i<count){$('#wmBankTile').value=i;tile();}});
  function frames(){sprite=sprites[+$('#wmBankSprite').value];$('#wmBankFrame').innerHTML='<option value="all">Full sheet</option>'+Array.from({length:sprite.frames},(_,i)=>`<option value="${i}">Frame ${i+1}</option>`).join('');}
  $('#wmBankSprite').onchange=frames;frames();$('#wmPreviewSprite').onclick=handle(()=>{sprite=sprites[+$('#wmBankSprite').value];const f=$('#wmBankFrame').value;preview(spriteCanvas(sprite,f==='all'?null:+f),'Private '+sprite.name+(f==='all'?' · sheet':' · frame '+(+f+1)));});
 }
 $('#wmBankSave').onclick=handle(()=>{const name=$('#wmBankName').value.trim();if(!name||name.length>80||!lastCanvas)throw Error('Choose a preview and valid name.');const a={id:spriteId(),name,width:lastCanvas.width,height:lastCanvas.height,tileSize:8,data:lastCanvas.toDataURL('image/png'),category:'World Map artwork'};api.change(()=>api.project().assets.push(a));api.toast('Saved '+name+' to project artwork. Select it in a geography marker or page.');});
 $('#wmBankBack').onclick=api.back;
}
