// Runs synchronously in the head, before any editor HTML can paint.
(()=> {
  const root=document.documentElement;
  let style='classic';
  try {
    const stored=localStorage.getItem('pokebacon-startup-intro');
    if(stored!==null)style=({emerald:'great',dusk:'ultra'})[stored] || stored;
  } catch {}
  if(!['classic','great','ultra'].includes(style))return;
  // Old explicit off or invalid choices retain the existing opt-out.
  root.dataset.startupBoot=style;
  let timer;
  const finish=()=>{clearTimeout(timer);delete root.dataset.startupBoot;};
  window.PBStartupBoot={finish};
  // Failure recovery only. Normal startup relinquishes the prepaint shell
  // synchronously after the modal opens, not on a timing assumption.
  timer=setTimeout(finish,30000);
  window.addEventListener('studio-workshop-failed',finish,{once:true});
})();
