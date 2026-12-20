import{createIsolatedPlaytestCore,GBA_KEYS}from'./playtest-core.js';
import{emeraldMovePreviewROM,fireRedMovePreviewROM,leafGreenMovePreviewROM,rubyMovePreviewROM,sapphireMovePreviewROM}from'./move-animation-reuse.js';
import{emeraldMoveDemoRoute,fireRedMoveDemoRoute,rubyMoveDemoRoute}from'./move-animation-demo-route.js';

const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
function signature(video){
 let hash=2166136261;
 for(let y=123;y<133;y++)for(let x=16;x<110;x++)for(let c=0;c<3;c++)
  hash=Math.imul(hash^video.pixels[(y*video.width+x)*4+c],16777619);
 return hash>>>0;
}
// Hash fixed move-menu text only, not the cursor or battle sprites.
export const hasEmeraldMoveDemoMenu=video=>video.width===240&&video.height===160&&signature(video)===151490637;
export const hasFireRedMoveDemoMenu=video=>video.width===240&&video.height===160&&signature(video)===2433623407;
export const hasRubyMoveDemoMenu=video=>video.width===240&&video.height===160&&signature(video)===1777131471;
const config=(game,route,menu,rom,intro,lastFrame,demoMove)=>({
 game,route,menu,rom,intro,lastFrame,demoMove,cache:new WeakMap(),
 total:route.reduce((sum,[,hold,wait,repeats])=>sum+(hold+wait)*repeats,0)
});
const emerald=config('Emerald',emeraldMoveDemoRoute,hasEmeraldMoveDemoMenu,emeraldMovePreviewROM,103,
 {10:198,33:160,52:178,55:234,85:338},'Scratch');
const fireRed=config('FireRed',fireRedMoveDemoRoute,hasFireRedMoveDemoMenu,fireRedMovePreviewROM,90,
 {10:198,33:188,52:226,55:248,85:390},'Tackle');

// The same input reaches LeafGreen’s demo slot, but Bulbasaur acts first.
const leafGreen=config('LeafGreen',fireRedMoveDemoRoute,hasFireRedMoveDemoMenu,leafGreenMovePreviewROM,510,
 {10:620,85:815},'Tackle');
const ruby=config('Ruby',rubyMoveDemoRoute,hasRubyMoveDemoMenu,rubyMovePreviewROM,74,
 {10:184,85:394},'Scratch');
// The Ruby route was also replayed independently on exact US Sapphire 1.0.
const sapphire=config('Sapphire',rubyMoveDemoRoute,hasRubyMoveDemoMenu,sapphireMovePreviewROM,74,
 {10:184,85:394},'Scratch');
const profiles=new Map([emerald,fireRed,leafGreen,ruby,sapphire].map(p=>[p.game,p]));

async function prepareMoveDemo(profile,core,source,active=()=>true,report=()=>{}){
 const {route,menu,cache}=profile;
 const saved=cache.get(source);
 if(saved)return saved;
 core.load(source);
 let elapsed=0,deadline=performance.now()+14,lastReport=0;
 for(const [key,hold,wait,repeats] of route)
  for(let n=0;n<repeats;n++)for(let i=0;i<hold+wait;i++){
   if(!active())return null;
   core.frame(i<hold?(GBA_KEYS[key]||0):0);
   elapsed++;
   if(performance.now()>=deadline){
    if(elapsed-lastReport>=900){lastReport=elapsed;report(elapsed);}
    await pause();
    deadline=performance.now()+14;
   }
  }
 if(!menu(core.video()))throw Error('The demo battle did not reach the move menu. Your game and saves are unchanged.');
 const state=core.snapshot();
 cache.set(source,state);
 return state;
}

export const prepareEmeraldMoveDemo=(...args)=>prepareMoveDemo(emerald,...args);
export const prepareFireRedMoveDemo=(...args)=>prepareMoveDemo(fireRed,...args);
export const prepareRubyMoveDemo=(...args)=>prepareMoveDemo(ruby,...args);
export const prepareSapphireMoveDemo=(...args)=>prepareMoveDemo(sapphire,...args);
export function bindNativeMovePreview({container,game='Emerald',animation,shake,steps,interval,source,moveId,read,selectionName,loadCore=createIsolatedPlaytestCore}){
 const profile=profiles.get(game);
 if(!container||!profile)return;
 const play=container.querySelector('button[data-preview-play]'),stop=container.querySelector('button[data-preview-stop]'),
  canvas=container.querySelector('canvas'),status=container.querySelector('[role="status"]'),dialog=container.closest('dialog');
 let run=null;
 const active=r=>run===r&&container.isConnected&&(!dialog||dialog.open)&&!document.hidden;
 const controls=()=>{play.disabled=!!run;stop.disabled=!run;};
 function finish(r,message){
  if(run!==r)return;
  run=null;
  r.core?.unload();
  controls();
  if(message)status.textContent=message;
 }
 function clear(message){
  if(run)finish(run);
  canvas.hidden=true;
  status.textContent=message;
 }
 const draw=core=>{
  const v=core.video(),ctx=canvas.getContext('2d'),image=ctx.createImageData(v.width,v.height);
  image.data.set(v.pixels);ctx.putImageData(image,0,0);
 };
 controls();
 stop.onclick=()=>clear('Preview stopped.');
 for(const el of [animation,shake,steps,interval])el?.addEventListener('change',()=>clear('Press Preview animation to see this selection.'));
 play.onclick=async()=>{
  if(run)return;
  const r={core:null};run=r;controls();
  canvas.hidden=true;
  status.textContent='Preparing an isolated demo battle…';
  try{
   const edit=read(),rom=await profile.rom(source,moveId,edit);
   if(!active(r))return;
   const core=await loadCore();
   if(!active(r))return;
   r.core=core;
   const snapshot=await prepareMoveDemo(profile,core,source,()=>active(r),
    count=>{status.textContent='Preparing demo battle… '+Math.min(99,Math.floor(count*100/profile.total))+'%';});
   if(!active(r)||!snapshot)return;
   core.load(rom);
   core.restore(snapshot);
   if(!profile.menu(core.video())){
    // mGBA stores emulated machine state, not a guaranteed current LCD frame.
    core.frame();
    if(!profile.menu(core.video()))throw Error('The demo move menu could not be restored.');
   }
   const name=selectionName??animation.selectedOptions[0].textContent.replace(/^Default \((.*)\)$/,'$1');
   status.textContent='Playing '+name+' in the '+profile.game+' demo battle ('+profile.demoMove+' slot).';
   // Skip the battle text before the move animates, not the native effect.
   const introFrames=profile.intro;
   let introDeadline=performance.now()+14;
   for(let i=0;i<introFrames;i++){
    core.frame(i<3?GBA_KEYS.a:0);
    if(performance.now()>=introDeadline){
     await pause();
     if(!active(r))return;
     introDeadline=performance.now()+14;
    }
   }
   const extra=edit.animationDonor==null&&moveId===10?
    Math.max(0,(edit.animationShakeSteps??6)*(edit.animationShakeInterval??2)-12):0;
   const end=profile.lastFrame[edit.animationDonor??moveId]+extra;
   canvas.hidden=false;
   draw(core);
   let elapsed=introFrames,base=performance.now();
   const frame=now=>{
    if(!active(r)){finish(r,'Preview stopped.');return;}
    try{
     const target=Math.min(end,introFrames+Math.floor((now-base)*core.fps/1000)+1,elapsed+5);
     while(elapsed<target){core.frame(elapsed<3?GBA_KEYS.a:0);elapsed++;}
     draw(core);
     if(elapsed===end){finish(r,'Preview finished. No edits were saved.');return;}
     requestAnimationFrame(frame);
    }catch(e){finish(r,e.message);}
   };
   requestAnimationFrame(frame);
  }catch(e){finish(r,e instanceof Error?e.message:'Preview unavailable.');}
  finally{if(!active(r))finish(r,'Preview stopped.');}
 };
}
