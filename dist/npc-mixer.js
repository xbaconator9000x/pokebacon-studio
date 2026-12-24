import {makeSpriteGroup, quantColour, studioData, spriteViewPalette, validateSpriteStudio} from './sprite-workbench.js';
import {bundledSpriteLibrary,localSpriteGames} from './sprite-library.js';

const fail=()=>{throw Error('Choose the NPC workshop library.json or a compatible indexed sprite.')};
function source(row, key, label){
 const {width:w,height:h}=row, pa=row.palette||row.colours;
 if(![16,32].includes(w)||![16,32].includes(h)||pa?.length!==16)fail();
 const frames=(row.frames?.length?row.frames:[row.pixels||row.indices]).slice(0,9).map(raw=>{
  const a=typeof raw==='string'?Uint8Array.from(atob(raw),c=>c.charCodeAt(0)):raw;
  if(a?.length!==w*h||a.some(n=>n>15))fail();
  const f=new Uint8Array(1024);
  a.forEach((n,i)=>f[(32-h+Math.floor(i/w))*32+(32-w)/2+i%w]=n);
  return btoa(String.fromCharCode(...f));
 });
 // The original Studio pack groups three poses per direction.
 return {key,name:label+' · '+row.name,pa:pa.map(quantColour),cut:row.starter?19:h===16?24:21,
  frames:row.starter?[0,3,6,1,2,4,5,7,8].map(i=>frames[i]):frames,still:frames.length<4};
}
export function workshopBank(rows,extra){
 const out=Object.create(null),layers=Object.create(null);
 rows.forEach(([r,label],i)=>{try{const k='local'+i;out[k]=source(r,k,label)}catch{/* unsupported field dimensions */}});
 if(extra){
  const read=a=>{
   if(!a||!Array.isArray(a.pa)||a.pa.length!==16||!Array.isArray(a.frames)||!a.frames.length||a.frames.length>32)fail();
   for(const f of a.frames)if(typeof f!=='string'||f.length>1370||!/^([\x00-\x0f]){1024}$/.test(atob(f)))fail();
   return {pa:a.pa.map(quantColour),frames:a.frames};
  };
  for(const [k,a] of Object.entries(extra.out)){
   if(!/^(?:[A-Z]+\d+|Gold|Kris)$/.test(k)||!Number.isInteger(a.cut)||a.cut<0||a.cut>31)fail();
   out[k]={...read(a),key:k,cut:a.cut,still:!!a.still,name:String(a.name).slice(0,70)};
  }
  for(const [k,a] of Object.entries(extra.layers)){
   if(!/^(base|(hair|top_front|top_rear|bottom)\/[\w-]+)$/.test(k))fail();
   layers[k]=read(a);
  }
  if(!layers.base||!layers['bottom/survivalist'])fail();
  for(const k of Object.keys(layers))if(k.startsWith('bottom/')&&(!layers[k.replace('bottom','top_front')]||!layers[k.replace('bottom','top_rear')]))fail();
 }
 return {out,layers};
}
export function mixer(LIB){
const {out:bank,layers}=LIB, titles={FR:'FireRed',EM:'Emerald',HS:'Heart & Soul',SH:'Shattered'}
const pretty=x=>x.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())
const choices=k=>Object.keys(layers).filter(x=>x.startsWith(k+'/')).map(x=>x.split('/')[1])
for(let h of choices('hair'))bank['h/'+h]={key:'h/'+h,game:'SH',name:pretty(h),cut:22,only:'head'}
for(let c of choices('bottom'))bank['b/'+c]={key:'b/'+c,game:'SH',name:pretty(c),cut:22,only:'body'}
const directions=['South','North','West','East'],order=[[0,3,4],[1,5,6],[2,7,8],[2,7,8]]
const initial=()=>({head:'h/tousled',body:'b/survivalist',pants:'survivalist',name:'Rowan',dye:{},x:0,y:0,hc:0,bc:0,fit:true,step:true,fix:{}})
function frame(a,i){
 if(!a.cache)a.cache=a.frames.map(x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)))
 return a.cache[i]||a.cache[i<3?i:(i-3)>>1]||a.cache[0]
}
function parts(a,role,s){
 if(a.game!='SH')return [[role,a]]
 return role=='head'?[['skin',layers.base],['hair',layers['hair/'+a.key.slice(2)]]]:[['coat',layers['top_rear/'+a.key.slice(2)]],['skin',layers.base],['pants',layers['bottom/'+s.pants]],['shirt',layers['top_front/'+a.key.slice(2)]]]
}
function layer(a,i,role,s){
 let grid=Array(1024).fill(null),list=parts(a,role,s)
 for(let [key,b] of list){
 let f=frame(b,i)
 for(let j=0;j<1024;j++)if(f[j])grid[j]=key+':'+f[j]
 }
 return grid
}
function palettes(s){
 let o={}
 for(let role of ['head','body'])for(let [k,b] of parts(bank[s[role]],role,s))b.pa.forEach((c,i)=>{if(i)o[k+':'+i]=s.dye[k+':'+i]||c})
 return o
}
function spriteTop(g){return Math.floor(g.findIndex(Boolean)/32)}
function neck(a,g,i,role,s){
 let shift=a.game==='SH'?+(i>=3):Math.max(-2,Math.min(2,spriteTop(g)-spriteTop(layer(a,0,role,s))))
 return Math.min(29,Math.max(14,a.cut+shift+(role==='head'?s.hc:s.bc)))
}
function compose(s,i){
 let h=bank[s.head],b=bank[s.body],H=layer(h,i,'head',s),B=layer(b,i,'body',s),u=neck(h,H,i,'head',s),v=neck(b,B,i,'body',s),g=B.slice(),same=h===b||h.game==='SH'&&b.game==='SH'
 let fallback=b.still&&s.step&&i>=3
 if(fallback){
 let d=(i-3)>>1,leg=i%2,src=layer(b,d,'body',s),end=Math.floor((1023-src.slice().reverse().findIndex(Boolean))/32)
 B=Array(1024).fill(null)
 src.forEach((c,j)=>{if(!c)return;let x=j%32,y=j>>5,foot=y>=end-2,forward=(x<16)==!!leg
 let dx=foot&&d===2?(x<16?-1:1):0,dy=foot?(forward?0:-1):y<end-4?1:0
 if(x+dx>=0&&x+dx<32&&y+dy<32)B[j+32*dy+dx]=c})
 v=Math.min(29,v+1)
 }
 let dy=v-u+s.y,dx=s.x
 if(s.fit&&!same){
 let mid=(a,y)=>{let l=32,r=0;for(let x=10;x<=21;x++)if(a[32*y+x]){l=Math.min(l,x);r=x}return r?Math.round((l+r)/2):16}
 dx+=Math.max(-2,Math.min(2,mid(B,v+1)-mid(H,u-1)))
 }
 g.fill(null)
 for(let j=0;j<1024;j++)if(B[j]&&((j>>5)>v||(!same&&(j>>5)===v&&Math.abs(j%32-15.5)>4.5&&B[j+32])))g[j]=B[j]
 if(s.fit&&(!same||s.x||s.y||s.bc||s.hc)){
 let line=H.slice(u*32,u*32+32),edge=line.findIndex(Boolean),right=line.findLastIndex(Boolean)
 for(let x=12;x<=19;x++){
 let hx=x-dx;if(hx<edge||hx>right)continue
 let k=(v+1)*32+x,c=g[k]||g[k+32]||g[k+64]
 if(!c)continue
 for(let y=Math.max(0,v+1+Math.min(0,s.y));y<=v+1;y++)if(!g[y*32+x])g[y*32+x]=c
 }
 }
 H.forEach((c,j)=>{if(!c)return;let x=j%32+dx,y=(j>>5)+dy
 if(!same&&(j>>5)==u&&Math.abs(j%32-15.5)>4.5&&!H[j-32])return; if(((j>>5)<=u||c.startsWith('hair:'))&&x>=0&&x<32&&y>=0&&y<32)g[y*32+x]=c})
 if(b.game==='SH'){
 let t=frame(layers['top_front/'+b.key.slice(2)],i),bot=frame(layers['bottom/'+s.pants],i)
 for(let j=0;j<1024;j++)if(t[j]&&(j>>5)>=v-1&&!g[j]?.startsWith('hair:'))g[j]='shirt:'+t[j]
 }
 for(let [key,val] of Object.entries(s.fix[i]||{}))g[+key]=val
 return g
}
function render(s){
 let p=palettes(s),grids=Array.from({length:9},(_,i)=>compose(s,i)),used=new Set(grids.flat().filter(Boolean))
 return {p,grids,used,colors:grids.map(g=>g.map(k=>p[k]||null))}
}
 const state=initial();
 state.head=state.body=Object.keys(bank)[0];
 return {state,bank,render,choices};
}
const distance=(a,b)=>[1,3,5].reduce((n,i)=>n+(parseInt(a.slice(i,i+2),16)-parseInt(b.slice(i,i+2),16))**2,0);
export function indexedNPC(rendered,name){
 const colours=[...new Set(rendered.colors.flat().filter(Boolean).map(quantColour))];
 if(!colours.length)throw Error('The selected frames are empty.');
 // Preserve extremes first, then keep the most distinct remaining shades.
 const keep=[colours[0]];
 while(keep.length<Math.min(15,colours.length)){
  const score=c=>Math.min(...keep.map(k=>distance(k,c)));
  keep.push(colours.reduce((a,b)=>score(a)>=score(b)?a:b));
 }
 const lookup=new Map(colours.map(c=>[c,1+keep.indexOf(keep.reduce((a,b)=>distance(a,c)<=distance(b,c)?a:b))]));
 const palette=['#000000',...keep,...Array(15-keep.length).fill('#000000')];
 const group=makeSpriteGroup(name,{human:true,palette});
 delete group.creature;
 const narrow=rendered.colors.every(f=>f.every((c,i)=>!c||i%32>=8&&i%32<24));
 group.views={overworld:{width:narrow?16:32,height:32,frames:rendered.colors.map(f=>f.filter((_,i)=>!narrow||i%32>=8&&i%32<24).map(c=>c?lookup.get(quantColour(c)):0))}};
 return {group,count:colours.length};
}
export function commitNPC(api,group,onPick){
 const p=api.project(),groups=p.spriteStudio?.groups||[];
 if(groups.length>=128)throw Error('Project sprite limit reached.');
 validateSpriteStudio({spriteStudio:{version:1,groups:[group],palettes:[],drafts:{}}});
 api.change(()=>studioData(p).groups.push(group));
 onPick({native:null,spriteGroupId:group.id,view:'overworld'});
}
let privateBank;
export async function createNPC(api,{templates=[],onPick,onBack}){
 const p=api.project(),lib=await bundledSpriteLibrary(),games=await localSpriteGames().catch(()=>[]);
 if(api.project()!==p)return;
 const rows=[...lib.people.map(r=>[r,'Studio']),...templates.map(r=>[r,'ROM']),...games.flatMap(g=>g.people.map(r=>[r,g.name])),
 ...(p.spriteStudio?.groups||[]).filter(g=>g.views.overworld).map(g=>[{...g.views.overworld,name:g.name,palette:spriteViewPalette(g,'overworld')},'Project'])];
 const start=extra=>mixer(workshopBank(rows,extra));
 let model=start(privateBank),s=model.state,art;
 api.modal('Create an NPC',`<div id="npcMix" style="display:grid;gap:10px">
 <label>Name<input id="mixName" maxlength="60" value="New NPC"></label>
 <div style="display:flex;justify-content:center;background:#839e8b;border-radius:12px"><canvas id="mixPreview" width="128" height="32" style="width:100%;max-width:480px;image-rendering:pixelated"></canvas></div>
 <div class="smart-actions"><button type="button" id="mixWalk">Pause walk</button><button type="button" id="mixUse">Use this NPC</button></div>
 <label>Head<select id="mixHead"></select></label><label>Body<select id="mixBody"></select></label>
 <label id="mixLegs">Shattered trousers<select id="mixPants"></select></label>
 <details><summary>Adjust neck and alignment</summary><div id="mixFit"></div></details>
 <div id="mixDyes"></div><div id="mixInfo" role="status"></div>
 <div class="smart-actions"><button id="mixPNG" type="button">PNG sheet</button><button id="mixJSON" type="button">Group JSON</button>
 <button id="mixImport" type="button">Load private parts</button><input hidden id="mixFile" type="file" accept=".json,application/json"><button id="mixBack" type="button">Back</button></div>
 <small>Load library.json for Shattered and extra outfits. Parts stay in this session. Saved characters stay in the project.</small></div>`);
 const el=id=>document.getElementById('mix'+id),info=el('Info'),preview=el('Preview');
 let playing=true,tick=0;
 function paint(ctx,i,x,flip=false){
  const {frames,width:w}=art.group.views.overworld;
  frames[i].forEach((n,j)=>{if(n){ctx.fillStyle=art.group.normal[n];ctx.fillRect(x+(flip?w-1-j%w:j%w),Math.floor(j/w),1,1)}});
 }
 function draw(){
  const ctx=preview.getContext('2d'),step=playing?[0,1,0,2][tick%4]:0;
  ctx.clearRect(0,0,128,32);
  [0,1,2,2].forEach((d,j)=>paint(ctx,step?2+2*d+step:d,32*j+(32-art.group.views.overworld.width)/2,j===3));
 }
 function update(rebuild=true){
  const r=model.render(s);art=indexedNPC(r,el('Name').value.trim()||'New NPC');draw();
  info.textContent=art.count>15?art.count+' colours reduced to 15 plus transparency. Preview shows the result.':art.count+' colours · 9 frames';
  el('Legs').hidden=model.bank[s.body].game!=='SH';
  if(!rebuild)return;
  const box=el('Dyes');box.replaceChildren();
  for(const part of new Set([...r.used].map(k=>k.split(':')[0]))){
   const section=document.createElement('div');section.className='smart-actions';section.textContent=part;
   for(const k of r.used)if(k.startsWith(part+':')){
    const c=document.createElement('input');c.type='color';c.value=r.p[k];c.setAttribute('aria-label',k);c.style.cssText='width:42px;height:42px;padding:2px';
    c.oninput=()=>{s.dye[k]=c.value;update(false)};section.append(c);
   }
   box.append(section);
  }
 }
 function populate(){
  for(const role of ['Head','Body','Pants']){
   const key=role.toLowerCase(),menu=el(role);menu.replaceChildren();
   if(role==='Pants'){for(const k of model.choices('bottom'))menu.add(new Option(k,k))}
   else for(const a of Object.values(model.bank))if(!a.only||a.only===key)menu.add(new Option((a.game==='SH'?'Shattered · ':'')+a.name,a.key));
   menu.value=s[key];menu.onchange=()=>{s[key]=menu.value;for(const k of Object.keys(s.dye))if((role==='Head'?['head','hair']:role==='Body'?['body','shirt','coat']:['pants']).includes(k.split(':')[0]))delete s.dye[k];update()};
  }
  el('Fit').replaceChildren();
  for(const [key,title] of [['x','Horizontal'],['y','Vertical'],['hc','Head cut'],['bc','Body cut']]){
   const label=document.createElement('label'),slider=document.createElement('input');
   slider.type='range';slider.min=-4;slider.max=4;slider.value=s[key];slider.oninput=()=>{s[key]=+slider.value;update()};
   label.append(title,slider);el('Fit').append(label);
  }
  update();
 }
 populate();
 const timer=setInterval(()=>{if(!preview.isConnected||!preview.closest('dialog')?.open){clearInterval(timer);return}if(playing){tick++;draw()}},180);
 el('Walk').onclick=()=>{playing=!playing;el('Walk').textContent=playing?'Pause walk':'Play walk';draw()};
 el('Back').onclick=onBack;
 el('Import').onclick=()=>el('File').click();
 el('File').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>12000000)fail();const data=JSON.parse(await f.text());model=start(data);privateBank=data;s=model.state;populate();info.textContent='Parts loaded. Open Head or Body to choose.'}
  catch(err){info.textContent=err.message}finally{e.target.value=''}
 };
 for(const action of ['Use','JSON','PNG'])el(action).onclick=async()=>{
  try{
   if(api.project()!==p)throw Error('Reopen this project first.');
   const g=art.group;g.name=el('Name').value.trim()||'New NPC';
   if(action==='Use')return commitNPC(api,g,onPick);
   const file=g.name.replace(/[^a-z0-9_-]+/gi,'-');
   if(action==='JSON')return await api.save(new Blob([JSON.stringify(g)],{type:'application/json'}),file+'.json');
   const c=document.createElement('canvas'),w=g.views.overworld.width;c.width=9*w;c.height=32;
   for(let i=0;i<9;i++)paint(c.getContext('2d'),i,w*i);
   await api.save(await new Promise(resolve=>c.toBlob(resolve)),file+'.png');
  }catch(err){info.textContent=err.message}
 };
}
