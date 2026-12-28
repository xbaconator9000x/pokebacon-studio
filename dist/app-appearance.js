// Per-device editor appearance; never a project setting or ROM modification.
// Runs before the stylesheets to avoid an opposite-theme flash on startup.
(() => {
  const key='pokebacon-app-appearance';
  const choices=new Set(['system','light','dark']);
  const media=window.matchMedia?.('(prefers-color-scheme: dark)');
  const read=()=>{try{const v=window.localStorage.getItem(key);return choices.has(v)?v:'system';}catch{return 'system';}};
  let choice=read(),resolved='dark';
  const system=()=>{
    // Android WebView's CSS preference can reflect its host Activity theme,
    // not the OS setting. Prefer the explicit native configuration value.
    try{const v=window.NativeBridge?.getSystemTheme?.();if(v==='light'||v==='dark')return v;}catch{}
    return media?.matches?'dark':'light';
  };
  const apply=()=>{
    resolved=choice==='system'?system():choice;
    const root=document.documentElement;
    root.dataset.pbTheme=resolved;root.dataset.pbThemeChoice=choice;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=resolved==='dark'?'#17181c':'#f4f5f7';
    try{const result=window.NativeBridge?.setAppTheme?.(resolved);result?.catch?.(()=>{});}catch{}
    window.dispatchEvent(new CustomEvent('pb-appearance-change',{detail:{choice,resolved}}));
    return resolved;
  };
  const setChoice=value=>{
    if(!choices.has(value))throw Error('Choose System default, Light or Dark.');
    choice=value;
    try{window.localStorage.setItem(key,value);}catch{}
    return apply();
  };
  window.PBAppAppearance={get choice(){return choice;},get resolved(){return resolved;},setChoice,refresh:apply};
  media?.addEventListener?.('change',apply);
  // Older WebViews have addListener instead of addEventListener.
  if(media&&!media.addEventListener)media.addListener?.(apply);
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null){choice=read();apply();}});
  window.addEventListener('pageshow',apply);
  apply();
})();
