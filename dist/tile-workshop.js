import {DEFAULT_PALETTE,makeSpriteGroup,studioData,spriteViewPalette,spriteId,validateSpriteStudio} from './sprite-workbench.js';

export function tileGroups(project){return (project.spriteStudio?.groups||[]).filter(g=>g.views?.tile&&g.kind==='tile');}
export function makeTileWorkshopGroup(project,{name,kind,width,height,frames,palette=DEFAULT_PALETTE}){
  name=String(name||'').trim();
  if(!name||name.length>80)throw Error('Choose a name of 1–80 characters.');
  if(!['tile','prop','tileset'].includes(kind))throw Error('Choose a tile workshop type.');
  if(![width,height].every(v=>Number.isInteger(v)&&v>=8&&v<=128&&v%8===0))throw Error('Choose dimensions in multiples of eight, from 8–128.');
  if(!Number.isInteger(frames)||frames<1||frames>64||kind==='tile'&&(width!==height||![8,16].includes(width)))throw Error('Choose a supported tile size and 1–64 frames.');
  const g=makeSpriteGroup(name,{tile:[width,height,frames],palette});
  // No separately persisted workshop schema: existing sprite groups remain editable.
  validateSpriteStudio({spriteStudio:{version:1,groups:[...(project.spriteStudio?.groups||[]),g],palettes:[],drafts:{}}});
  return g;
}
export function tileArtwork(group){const v=group?.views?.tile;if(!v)throw Error('Choose a tile or prop sprite group.');return {width:v.width,height:v.height,frames:v.frames.length,painted:v.frames.filter(f=>f.some(Boolean)).length,palette:spriteViewPalette(group,'tile')};}
export function tileSheet(group,{mode='sheet',frame=0,mapTileSize=16}={}){
  const {width:w,height:h,palette}=tileArtwork(group),v=group.views.tile;
  if(![8,16,32].includes(mapTileSize)||w%mapTileSize||h%mapTileSize)throw Error('Artwork must align to the current map grid. Use PNG export for smaller hardware tiles.');
  if(!['sheet','frame'].includes(mode)||!Number.isInteger(frame)||frame<0||frame>=v.frames.length)throw Error('Choose a valid frame or tile sheet.');
  const frames=mode==='frame'?[v.frames[frame]]:v.frames;
  if(frames.some(p=>!p.some(Boolean)))throw Error('Draw or import each selected frame before adding it to the map library.');
  const cols=mode==='frame'?1:Math.min(4,frames.length),rows=Math.ceil(frames.length/cols),width=w*cols,height=h*rows,rgba=new Uint8ClampedArray(width*height*4);
  frames.forEach((p,i)=>p.forEach((n,k)=>{if(!n)return;const x=i%cols*w+k%w,y=Math.floor(i/cols)*h+Math.floor(k/w),offset=(y*width+x)*4,c=palette[n];rgba[offset]=parseInt(c.slice(1,3),16);rgba[offset+1]=parseInt(c.slice(3,5),16);rgba[offset+2]=parseInt(c.slice(5,7),16);rgba[offset+3]=255;}));
  return {width,height,rgba,cols,rows,tileSize:mapTileSize,frameWidth:w,frameHeight:h};
}
export function tileWorkshop(api){
  let selected=null;
  const $=q=>document.querySelector(q),guard=fn=>async()=>{try{await fn();}catch(e){api.error(e);}};
  function open(id=selected){
    const project=api.project(),groups=tileGroups(project),g=groups.find(x=>x.id===id);selected=g?.id||null;
    const info=g?tileArtwork(g):null,grid=api.mapTileSize();
    api.modal('Tile Workshop',`<p>Build reusable tiles, props or tile sheets with the same indexed-pixel Sprite Workshop you already use.</p>
    <h3>1. Choose artwork</h3><div class="menu-group"><button type="button" id="tileWorkshopNew">Create tile, prop or tileset</button></div>
    <label>Existing tile artwork<select id="tileWorkshopGroup"><option value="">Choose sprite group…</option>${groups.map(x=>`<option value="${api.esc(x.id)}" ${x===g?'selected':''}>${api.esc(x.name)}</option>`).join('')}</select></label>
    ${g?`<h3>2. Draw, import and preview</h3><p>${info.width}×${info.height} px · ${info.painted}/${info.frames} frames have artwork · 16 indexed palette entries (0 transparent).</p><div style="display:flex;gap:3px;flex-wrap:wrap">${info.palette.map(c=>`<span title="${api.esc(c)}" style="width:16px;height:16px;background:${api.esc(c)};border:1px solid #777"></span>`).join('')}</div><button type="button" id="tileWorkshopDraw">Open artwork in Sprite Workshop</button><p class="small">Draw or import PNGs, adjust palette, test seamless repeat and preview frame animation there. Export PNG sheets or group JSON there.</p>
    <h3>3. Add artwork to the map library</h3><label>Use<select id="tileWorkshopMode"><option value="frame">One static frame</option><option value="sheet">All frames as a tile sheet (not animation)</option></select></label><label>Frame<select id="tileWorkshopFrame">${Array.from({length:info.frames},(_,i)=>`<option value="${i}">Frame ${i+1}</option>`).join('')}</select></label><label>Map layer<select id="tileWorkshopLayer"><option value="ground">Ground</option><option value="details">Details</option><option value="objects">Objects</option><option value="overhead">Overhead</option></select></label><button type="button" id="tileWorkshopAdd">Add to map library and pick brush</button><p class="small">Current map grid: ${grid}px. Static map-library artwork is an editable project asset, not a native tile installation. Source art stays unchanged.</p>`:''}
    <h3>4. Map and native setup</h3><p>Use the map editor after adding artwork to set its layer, collision and priority. Native animated tiles and source metatiles have separate ROM-specific tools; preview animation is not a native installation.</p><button type="button" id="tileWorkshopSource">Open Source workspace (Porymap / native metatiles)</button>${api.nativeAvailable()?'<button type="button" id="tileWorkshopNative">Open native Animated tiles tool</button>':''}`,null,'Done');
    $('#tileWorkshopNew').onclick=createDialog;
    $('#tileWorkshopGroup').onchange=e=>open(e.target.value);
    if(g){
      $('#tileWorkshopDraw').onclick=guard(()=>api.sprites().open({kind:'custom',id:g.id,side:'tile',shiny:false}));
      $('#tileWorkshopMode').onchange=e=>$('#tileWorkshopFrame').disabled=e.target.value==='sheet';
      $('#tileWorkshopAdd').onclick=guard(async()=>{
        const mode=$('#tileWorkshopMode').value,frame=+$('#tileWorkshopFrame').value,layer=$('#tileWorkshopLayer').value;
        const sheet=tileSheet(g,{mode,frame,mapTileSize:grid}),canvas=document.createElement('canvas');canvas.width=sheet.width;canvas.height=sheet.height;
        const ctx=canvas.getContext('2d');ctx.putImageData(new ImageData(sheet.rgba,sheet.width,sheet.height),0,0);
        const name=g.name+(mode==='sheet'?' (tile sheet)':` (frame ${frame+1})`),id=spriteId();
        const a={id,name,width:sheet.width,height:sheet.height,tileSize:grid,data:canvas.toDataURL('image/png'),category:'Imported'};
        api.change(()=>project.assets.push(a));await api.ensureImage(id);api.close();api.selectTile({assetId:id,sx:0,sy:0,cols:mode==='frame'?sheet.frameWidth/grid:1,rows:mode==='frame'?sheet.frameHeight/grid:1,tileSize:grid},name,layer);
      });
    }
    $('#tileWorkshopSource').onclick=guard(api.source);
    if(api.nativeAvailable())$('#tileWorkshopNative').onclick=guard(api.nativeAnimation);
  }
  function createDialog(){
    const project=api.project(),palettes=project.spriteStudio?.palettes||[];
    api.modal('New tile artwork',`<label>Name<input id="tileWorkshopName" maxlength="80" required></label><label>Artwork type<select id="tileWorkshopKind"><option value="tile">Tile (8×8 or 16×16)</option><option value="prop">Prop (custom dimensions)</option><option value="tileset">Tileset (individual frames)</option></select></label><label>Width (px)<input id="tileWorkshopWidth" type="number" min="8" max="128" step="8" value="16" required></label><label>Height (px)<input id="tileWorkshopHeight" type="number" min="8" max="128" step="8" value="16" required></label><label>Frames<input id="tileWorkshopFrames" type="number" min="1" max="64" value="1" required></label><label>Palette<select id="tileWorkshopPalette"><option value="">Standard GBA palette</option>${palettes.map((p,i)=>`<option value="${i}">${api.esc(p.name)}</option>`).join('')}</select></label><p class="small">Index 0 is transparent. Use multiple frames for alternative tiles or animation preview; native animation is separate.</p>`,()=>{
      const pi=$('#tileWorkshopPalette').value,g=makeTileWorkshopGroup(project,{name:$('#tileWorkshopName').value,kind:$('#tileWorkshopKind').value,width:+$('#tileWorkshopWidth').value,height:+$('#tileWorkshopHeight').value,frames:+$('#tileWorkshopFrames').value,palette:pi===''?DEFAULT_PALETTE:palettes[+pi].normal});
      api.change(()=>studioData(project).groups.push(g));open(g.id);return false;
    },'Create artwork');
  }
  return {open};
}
