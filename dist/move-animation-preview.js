import{createIsolatedPlaytestCore,GBA_KEYS}from'./playtest-core.js';
import{emeraldMovePreviewROM}from'./move-animation-reuse.js';
import{emeraldMoveDemoRoute}from'./move-animation-demo-route.js';

const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
function signature(video){
 let hash=2166136261;
 for(let y=123;y<133;y++)for(let x=16;x<110;x++)for(let c=0;c<3;c++)
  hash=Math.imul(hash^video.pixels[(y*video.width+x)*4+c],16777619);
 return hash>>>0;
}
// Sample only the fixed Scratch/Growl menu text; no cursor or sprites.
export const hasEmeraldMoveDemoMenu=video=>video.width===240&&video.height===160&&signature(video)===151490637;
const cache=new WeakMap();
const totalPrepFrames=emeraldMoveDemoRoute.reduce((sum,[,hold,wait,repeats])=>sum+(hold+wait)*repeats,0);
const lastFrame={10:198,33:160,52:178,55:234,85:338};
const introFrames=103;

export async function prepareEmeraldMoveDemo(core,source,active=()=>true,report=()=>{}){
 const saved=cache.get(source);
 if(saved)return saved;
 core.load(source);
 let elapsed=0,deadline=performance.now()+14,lastReport=0;
 for(const [key,hold,wait,repeats] of emeraldMoveDemoRoute)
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
 if(!hasEmeraldMoveDemoMenu(core.video()))throw Error('The demo battle did not reach the move menu. Your game and saves are unchanged.');
 const state=core.snapshot();
 cache.set(source,state);
 return state;
}

export function bindNativeMovePreview({container,animation,shake,steps,interval,source,moveId,read,loadCore=createIsolatedPlaytestCore}){
 if(!container)return;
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
   const edit=read(),rom=await emeraldMovePreviewROM(source,moveId,edit);
   if(!active(r))return;
   const core=await loadCore();
   if(!active(r))return;
   r.core=core;
   const snapshot=await prepareEmeraldMoveDemo(core,source,()=>active(r),
    count=>{status.textContent='Preparing demo battle… '+Math.min(99,Math.floor(count*100/totalPrepFrames))+'%';});
   if(!active(r)||!snapshot)return;
   core.load(rom);
   core.restore(snapshot);
   if(!hasEmeraldMoveDemoMenu(core.video())){
    // mGBA stores emulated machine state, not a guaranteed current LCD frame.
    core.frame();
    if(!hasEmeraldMoveDemoMenu(core.video()))throw Error('The demo move menu could not be restored.');
   }
   const name=animation.selectedOptions[0].textContent.replace(/^Default \((.*)\)$/,'$1');
   status.textContent='Playing '+name+' in an Emerald demo battle.';
   // Skip the battle text before the move animates, not the native effect.
   for(let i=0;i<introFrames;i++)core.frame(i<3?GBA_KEYS.a:0);
   const end=lastFrame[edit.animationDonor??moveId];
   canvas.hidden=false;
   draw(core);
   let elapsed=introFrames,base=performance.now();
   const frame=now=>{
    if(!active(r)){finish(r,'Preview stopped.');return;}
    try{
     const target=Math.min(end,introFrames+Math.floor((now-base)*core.fps/1000)+1,elapsed+5);
     while(elapsed<target){core.frame();elapsed++;}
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
