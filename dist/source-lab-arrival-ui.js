import {sourceLabArrivalProfile,labArrivalPlan,validateLabArrivalDraft,labArrivalExportBlocker} from './source-lab-arrival.js';
export function sourceLabArrivalUI(api,{files,settings,content,actions,button,status}){
 const esc=api.esc,profile=sourceLabArrivalProfile(files,settings.engine);
 if(!profile){content.innerHTML='<p class="callout">No reviewed early lab source. Original starter scene retained.</p>';actions('');return;}
 let selected=settings.sourceLabArrivalDraft?.visibleBall||profile.find(r=>r.x===9)?.id||profile[0].id,editing=!!settings.sourceLabArrivalDraft;
 const label=r=>'Table position '+r.x;
 function draw(){
  const rows=labArrivalPlan(files,settings.engine,editing?{sourceLabArrivalDraft:{version:1,visibleBall:selected}}:{});
  content.innerHTML='<p>Stage a one-ball table for the early Kanto lab. The three existing object IDs, flags and scripts stay intact so none of the native starter or rival logic is lost.</p>'+
   '<h3>Lab table preview</h3><small>Schematic preview of the native table positions; not a running game screen.</small>'+
   '<div class="field-row">'+rows.map(r=>'<button type="button" data-lab-ball="'+esc(r.id)+'" aria-pressed="'+String(editing&&r.id===selected)+'"><span aria-hidden="true">'+(r.visible?'●':'○')+'</span> '+esc(label(r))+'<br><small>'+(r.visible?'Visible':'Staged hidden')+'</small></button>').join('')+'</div>'+
   '<p class="callout">The current lab story still chooses one of three Pokémon and sends the rival to another physical ball. A single-ball appearance cannot be exported safely until the new gift and rival routes are authored. This draft changes no native source files.</p>'+
   '<p class="hint-line">'+(settings.sourceLabArrivalDraft?'Arrival design saved in the editable project.':'Original three-ball scene is still active.')+'</p>';
  for(const el of content.querySelectorAll('[data-lab-ball]'))el.onclick=()=>{selected=el.dataset.labBall;editing=true;draw();};
 }
 actions(button('sourceLabStage','Save one-ball arrival design','class="primary"')+button('sourceLabRestore','Restore original arrival'));
 document.querySelector('#sourceLabStage').onclick=()=>{try{
  const draft={version:1,visibleBall:selected};validateLabArrivalDraft({sourceLabArrivalDraft:draft});
  api.change(()=>settings.sourceLabArrivalDraft=draft);editing=true;api.refresh();draw();status(labArrivalExportBlocker(settings));
 }catch(e){api.error(e);}};
 document.querySelector('#sourceLabRestore').onclick=()=>{api.change(()=>delete settings.sourceLabArrivalDraft);editing=false;api.refresh();draw();status('Original lab arrival retained. Other source changes unaffected.');};
 draw();
}
