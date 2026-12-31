// Only official stable releases are eligible. Never accept a download URL from arbitrary input.
const ROOT='https://github.com/xbaconator9000x/pokebacon-studio/releases';
const API_ROOT='https://api.github.com/repos/xbaconator9000x/pokebacon-studio/releases';
const API=API_ROOT+'/latest';
export const releaseIndex=ROOT;
export function versionParts(value){
  if(typeof value!=='string')return null;
  const m=/^v?(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.exec(value);
  return m&&m[0]===value?m.slice(1).map(Number):null;
}
export function compareVersions(a,b){
  const x=versionParts(a),y=versionParts(b);
  if(!x||!y)throw Error('Unrecognised release version');
  for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);
  return 0;
}
export function releaseDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value))return null;
  const d=new Date(value);return Number.isFinite(d.getTime())&&d.toISOString().replace('.000Z','Z')===value?value.slice(0,10):null;
}
export function selectRelease(data,installed){
  if(!data||data.draft!==false||data.prerelease!==false||!versionParts(data.tag_name))throw Error('No verified stable release metadata');
  const version=versionParts(data.tag_name).join('.');
  const page=ROOT+'/tag/'+data.tag_name;
  if(data.html_url!==page)throw Error('Unexpected release owner or page');
  const name='PokeBacon_Studio_v'+version+'.apk',url=ROOT+'/download/'+data.tag_name+'/'+name;
  const matches=Array.isArray(data.assets)?data.assets.filter(a=>a?.name===name):[];
  const a=matches.length===1?matches[0]:null;
  const asset=a&&a.browser_download_url===url&&a.state==='uploaded'&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=1024**3?{name,url,size:a.size}:null;
  return {version,publishedDate:releaseDate(data.published_at), newer:compareVersions(version,installed)>0,page,asset,notes:typeof data.body==='string'?data.body.slice(0,24000):''};
}
export async function fetchLatest(installed,{fetcher=fetch,signal}={}){
  const response=await fetcher(API,{headers:{Accept:'application/vnd.github+json'},cache:'no-store',redirect:'error',signal});
  if(!response.ok)throw Error('GitHub is unavailable ('+response.status+')');
  return selectRelease(await response.json(),installed);
}
export async function fetchInstalledDate(installed,latest,{fetcher=fetch,signal}={}){
  if(compareVersions(latest.version,installed)===0)return latest.publishedDate;
  const version=versionParts(installed)?.join('.');
  if(!version)return null;
  try{
    const response=await fetcher(API_ROOT+'/tags/v'+version,{headers:{Accept:'application/vnd.github+json'},cache:'no-store',redirect:'error',signal});
    if(!response.ok)return null;
    const result=selectRelease(await response.json(),installed);
    return result.version===version?result.publishedDate:null;
  }catch{return null;}
}
function make(tag,text){const el=document.createElement(tag);if(text)el.textContent=text;return el;}
export function attachUpdateButton(installed){
  const host=document.querySelector('#installApp')?.parentElement;
  if(!host||host.querySelector('#checkForUpdates'))return;
  const button=make('button','Check for updates');button.type='button';button.id='checkForUpdates';host.append(button);
  button.onclick=()=>{
    if(typeof window.NativeBridge?.checkForUpdates==='function'){window.NativeBridge.checkForUpdates();return;}
    const box=make('section');box.id='updateCheckResult';box.setAttribute('aria-live','polite');
    document.querySelector('#updateCheckResult')?.remove();host.after(box);
    const status=make('p','Checking GitHub…');const current=make('p','Installed version: '+installed+' · Release date: checking…');box.append(current,status);button.disabled=true;
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
    const addLink=(url,label)=>{const a=make('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);};
    fetchLatest(installed,{signal:controller.signal}).then(async result=>{
      const date=await fetchInstalledDate(installed,result,{signal:controller.signal});
      if(!box.isConnected)return;
      current.textContent='Installed version: '+installed+' · Release date: '+(date||'unavailable');
      status.textContent=result.newer?'Version '+result.version+' is available.':'You are up to date (version '+installed+').';
      if(result.newer){
        box.append(make('p','Latest release date: '+(result.publishedDate||'unavailable')));
        if(result.asset)box.append(make('p','Android APK: '+(result.asset.size/1048576).toFixed(1)+' MiB'));
        if(result.notes){const notes=make('details'),summary=make('summary','Release notes'),body=make('p',result.notes);body.style.whiteSpace='pre-wrap';body.style.overflowWrap='anywhere';notes.append(summary,body);box.append(notes);}
        box.append(make('p','The website updates separately. Refresh the web editor when the new website version is available. The Android APK is not installed by this browser.'));
        addLink(result.page,'Open official GitHub release');
      }
    }).catch(()=>{if(box.isConnected){current.textContent='Installed version: '+installed+' · Release date: unavailable';status.textContent='Could not check for updates. Check your connection and try again.';addLink(ROOT,'Open official releases');}}).finally(()=>{clearTimeout(timer);button.disabled=false;});
  };
}

// One background check per document launch. Nothing is written to projects or
// storage; dismissing applies to this launch, not to a future cold start.
let startupStarted=false;
function startupRelease(detail,installed){
  if(!detail||!versionParts(detail.version)||versionParts(detail.version).join('.')!==detail.version||
      compareVersions(detail.version,installed)<=0||![ROOT+'/tag/v'+detail.version,ROOT+'/tag/'+detail.version].includes(detail.page))return null;
  return detail;
}
function renderStartupNotice(result){
  let timer;
  const stop=()=>{clearTimeout(timer);window.removeEventListener('studio-workshop-ready',show);};
  const show=()=>{
    const app=document.querySelector('#app'),home=document.querySelector('#home');
    // The normal first screen is a dialog. Prefer its existing content so the
    // notice is visible and accessible without opening a second dialog.
    if(!window.mapStudioStartupReady||!app)return false;
    const box=make('aside');box.id='startupUpdateNotice';box.className='startup-update-notice';
    box.setAttribute('aria-label','Studio update available');
    const status=make('span','Studio '+result.version+' is available.');status.setAttribute('role','status');
    const link=make('a','View update');link.href=result.page;link.target='_blank';link.rel='noopener noreferrer';
    if(typeof window.NativeBridge?.checkForUpdates==='function')link.onclick=event=>{
      event.preventDefault();window.NativeBridge.checkForUpdates();
    };
    const close=make('button','×');close.type='button';close.setAttribute('aria-label','Dismiss update notice');
    close.onclick=()=>box.remove();
    box.append(status,link,close);
    if(home)home.querySelector('.home-project').prepend(box);
    else app.querySelector('.topbar')?.after(box);
    stop();return true;
  };
  if(show())return;
  window.addEventListener('studio-workshop-ready',show,{once:true});
  timer=setTimeout(stop,15000);
}
export function startStartupUpdateCheck(installed){
  if(startupStarted)return;
  startupStarted=true;
  const native=window.NativeBridge;
  if(typeof native?.checkForUpdatesSilently==='function'){
    // The Android asset origin deliberately cannot make arbitrary web requests.
    // Native code fetches the same official stable metadata on a worker thread.
    let timer;
    const receive=event=>{
      clearTimeout(timer);
      const result=startupRelease(event.detail,installed);
      if(result)renderStartupNotice(result);
    };
    window.addEventListener('native-update-result',receive,{once:true});
    timer=setTimeout(()=>window.removeEventListener('native-update-result',receive),40000);
    try{native.checkForUpdatesSilently();}catch{clearTimeout(timer);window.removeEventListener('native-update-result',receive);}
    return;
  }
  // An older Android host has no safe silent bridge. HTTPS installations use
  // only the public GitHub metadata endpoint, and offline/local HTTP stays quiet.
  if(native||location.protocol!=='https:'||navigator.onLine===false)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  fetchLatest(installed,{signal:controller.signal}).then(result=>{
    if(result.newer)renderStartupNotice(result);
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
}
