// Runs synchronously in the head, before any editor HTML can paint.
(()=> {
  const root=document.documentElement;
  let style='classic';
  try {
    const stored=localStorage.getItem('pokebacon-startup-intro');
    if(stored!==null)style=({emerald:'great',dusk:'ultra'})[stored] || stored;
  } catch {}
  const themes=['classic','great','ultra','master','premier','luxury','dusk-ball','quick','moon','beast','heavy','timer','repeat','net','dive','heal','love','friend','dream','groudon','snorlax'];
  if(style==='random'){
    let last=null;
    try{last=localStorage.getItem('pokebacon-startup-intro-last-random');}catch{}
    const pool=themes.filter(theme=>theme!==last);
    style=pool[Math.floor(Math.random()*pool.length)];
    try{localStorage.setItem('pokebacon-startup-intro-last-random',style);}catch{}
  }
  // Accent and appearance are independent. Disabling the intro does not
  // turn off a deliberately chosen editor accent.
  try {
    if(localStorage.getItem('pokebacon-startup-intro-accent')==='1'){
      let accent=style;
      if(!themes.includes(accent)){
        const saved=localStorage.getItem('pokebacon-startup-intro-theme');
        accent=saved==='random'?localStorage.getItem('pokebacon-startup-intro-last-random')||'classic':({emerald:'great',dusk:'ultra'})[saved]||saved;
      }
      if(themes.includes(accent)) root.dataset.pbAccent=accent;
    }
  }catch{}
  if(!themes.includes(style))return;
  // Old explicit off or invalid choices retain the existing opt-out.
  root.dataset.startupBoot=style;
  let timer;
  const finish=()=>{clearTimeout(timer);delete root.dataset.startupBoot;};
  window.PBStartupBoot={finish,style};
  // Failure recovery only. Normal startup relinquishes the prepaint shell
  // synchronously after the modal opens, not on a timing assumption.
  timer=setTimeout(finish,30000);
  window.addEventListener('studio-workshop-failed',finish,{once:true});
})();
