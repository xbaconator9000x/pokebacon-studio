// Optional device preference; never part of a project or cartridge.
const KEY = 'pokebacon-startup-intro';
const MUTE = 'pokebacon-startup-intro-muted';
const THEME = 'pokebacon-startup-intro-theme';
const ACCENT = 'pokebacon-startup-intro-accent';
export const INTRO_STYLES = Object.freeze({
  off: 'Off',
  classic: 'Poké Ball',
  great: 'Great Ball',
  ultra: 'Ultra Ball',
  master: 'Master Ball',
  premier: 'Premier Ball',
  luxury: 'Luxury Ball',
  'dusk-ball': 'Dusk Ball',
  quick: 'Quick Ball',
  moon: 'Moon Ball',
  beast: 'Beast Ball',
  heavy: 'Heavy Ball',
  timer: 'Timer Ball',
  repeat: 'Repeat Ball',
  net: 'Net Ball',
  dive: 'Dive Ball',
  heal: 'Heal Ball',
  love: 'Love Ball',
  friend: 'Friend Ball',
  dream: 'Dream Ball',
  groudon: 'Groudon',
  snorlax: 'Snorlax · Yawn',
  random: 'Random each launch',
});
const FIXED_STYLES=Object.freeze(Object.keys(INTRO_STYLES).filter(id=>id!=='off'&&id!=='random'));
export function pickRandomIntroStyle(last,random=Math.random){const pool=FIXED_STYLES.filter(style=>style!==last);return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];}
const aliases = Object.freeze({emerald:'great', dusk:'ultra'});
export function normaliseIntroStyle(value) {
  return Object.hasOwn(INTRO_STYLES, value) ? value : (Object.hasOwn(aliases, value) ? aliases[value] : 'off');
}
const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
const put = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
// Only an absent preference means the new-device default. Explicit old
// 'off' and malformed stored values remain disabled, not silently reset.
const savedChoice = get(KEY);
let choice = savedChoice === null ? 'classic' : normaliseIntroStyle(savedChoice);
let preferredTheme = choice === 'off' ? normaliseIntroStyle(get(THEME)) : choice;
if (preferredTheme === 'off') preferredTheme = 'classic';
let muted = get(MUTE) === '1', matchAccent=get(ACCENT)==='1';
let launchedTheme=globalThis.window?.PBStartupBoot?.style||null;
function applyAccent(){
 const root=globalThis.document?.documentElement;if(!root)return;
 if(!matchAccent){delete root.dataset.pbAccent;return;}
 const theme=preferredTheme==='random'?(launchedTheme||get('pokebacon-startup-intro-last-random')||'classic'):preferredTheme;
 root.dataset.pbAccent=FIXED_STYLES.includes(theme)?theme:'classic';
}
let launchChecked = false, lastPreview=null;
const introMarkup = globalThis.document?.getElementById('studioStartupBoot')?.innerHTML || '';
function releaseBoot(){window.PBStartupBoot?.finish();document.getElementById('studioStartupBoot')?.remove();}

// Original, non-musical synthetic release effect: a mechanical pop and a
// short expanding air burst. No game recording or external sample is used.
export function makeReleaseSamples(rate) {
  const samples = new Float32Array(Math.ceil(rate * .38));
  let noise = 0x53c7e2a9, smooth = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    noise ^= noise << 13; noise ^= noise >>> 17; noise ^= noise << 5;
    const white = (noise >>> 0) / 2147483648 - 1;
    smooth += (white - smooth) * .12;
    const click = (white - smooth) * .26 * Math.exp(-t * 95);
    const airTime = Math.max(0, t-.018);
    const air = (white * .13 + smooth * .48) * Math.min(1, airTime/.014) * Math.exp(-airTime * 11);
    phase += 2 * Math.PI * (160 + 1000 * Math.exp(-t * 20)) / rate;
    const thump = Math.sin(phase) * .17 * Math.min(1, t/.003) * Math.exp(-t*36);
    samples[i] = (click + air + thump) * Math.min(1, (samples.length-i)/(rate*.035));
  }
  return samples;
}

// Original non-musical yawn: a sleepy intake of air, a rising/falling
// breathy low rasp, then a soft exhale. No Pokémon recording is reused.
export const SNORLAX_YAWN_FRAMES=46080;
export function makeYawnSamples(rate){
 const out=new Float32Array(Math.ceil(rate*.96));let seed=0x21ab84ef,low=0,phase=0;
 for(let i=0;i<out.length;i++){
  const t=i/rate,p=t/.96;seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const white=(seed>>>0)/2147483648-1;low+=(white-low)*.085;
  const breath=(white*.11+low*.47)*Math.sin(Math.PI*Math.min(1,p))**1.4;
  const vowel=Math.max(0,Math.min(1,(t-.095)/.11,(.86-t)/.19));
  const f=82+35*Math.sin(Math.PI*Math.min(1,Math.max(0,(t-.095)/.73)))+4*Math.sin(2*Math.PI*4.8*t);
  phase+=2*Math.PI*f/rate;
  const rough=(Math.sin(phase)*.20+Math.sin(phase*2)*.10+Math.sin(phase*3)*.07+Math.sin(phase*5)*.04)*(1+low*.95);
  const pop=(white-low)*.12*Math.exp(-Math.max(0,t-.04)*80)*(t<.04?Math.min(1,t/.015):1);
  const tail=Math.min(1,(out.length-i)/(rate*.065));out[i]=(breath+rough*vowel+pop)*tail;
 }
 return out;
}

// Resume inside the trusted gesture. Schedule samples only once the context
// is running, rather than starting a tiny oscillator on a suspended clock.
// A failing/slow device audio path never holds the workshop for more than 220ms. This also gives a cold web audio context time to initialise; Android still uses its immediate native bridge.
// The source project's Groudon sound effect, converted without changing pitch or
// duration. Preload the small offline asset; no external audio service.
export const GROUDON_CRY_FRAMES=83817;
export function decodeGroudonCry(bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==GROUDON_CRY_FRAMES*2)return null;
  const view=new DataView(bytes),out=new Float32Array(GROUDON_CRY_FRAMES);
  for(let i=0;i<out.length;i++)out[i]=view.getInt16(i*2,true)/32768;
  return out;
}
let groudonSamples=null;
if(globalThis.document&&typeof fetch==='function')Promise.resolve().then(()=>fetch('./assets/startup-groudon.pcm')).then(r=>r.ok?r.arrayBuffer():null).then(b=>{groudonSamples=decodeGroudonCry(b);}).catch(()=>{});
function openWithSound(begin, isActive, style) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { begin(); return; }
  let audio, settled = false, timer;
  const finish = sound => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    if (!isActive()) { audio?.close().catch(()=>{}); return; }
    if (sound) {
      try {
        const samples = style==='groudon'?groudonSamples:style==='snorlax'?makeYawnSamples(audio.sampleRate):makeReleaseSamples(audio.sampleRate);
        if(!samples)throw Error('Opening sound unavailable');
        const buffer = audio.createBuffer(1, samples.length, style==='groudon'?48000:audio.sampleRate);
        buffer.getChannelData(0).set(samples);
        const voice = audio.createBufferSource();
        const level = audio.createGain();
        voice.buffer = buffer;
        level.gain.value = style==='groudon'?1:.9;
        voice.connect(level).connect(audio.destination);
        voice.onended = () => audio.close().catch(()=>{});
        voice.start();
      } catch { audio?.close().catch(()=>{}); }
    } else audio?.close().catch(()=>{});
    begin();
  };
  try {
    audio = new Ctx();
    timer = setTimeout(() => finish(false), 220);
    audio.resume().then(() => finish(audio.state === 'running'), () => finish(false));
  } catch { finish(false); }
}

function showIntro(style, preview = false) {
  if (style === 'off' || document.getElementById('studioStartupIntro')) return;
  if(style==='random'){
    if(preview){style=pickRandomIntroStyle(lastPreview);lastPreview=style;}
    else style=window.PBStartupBoot?.style||pickRandomIntroStyle(get('pokebacon-startup-intro-last-random'));
  }
  const dialog = document.createElement('dialog');
  dialog.id = 'studioStartupIntro';
  dialog.className = 'studio-startup-intro';
  dialog.dataset.style = style;
  if(!preview){launchedTheme=style;applyAccent();}
  dialog.setAttribute('aria-labelledby', 'studioIntroTitle');
  dialog.tabIndex=-1;
  dialog.innerHTML = introMarkup;
  dialog.querySelector('.studio-intro-skip').textContent=preview?'Close preview':'Skip intro';
  const open = dialog.querySelector('.studio-intro-open');
  if(style==='snorlax'){open.setAttribute('aria-label','Wake Snorlax and open PokéBacon Studio');dialog.querySelector('.intro-prompt strong').textContent='TAP TO YAWN';dialog.querySelector('.intro-prompt span').textContent='Snorlax is ready to open the workshop.';if(!muted)try{window.NativeBridge?.prepareStartupSnorlaxSound?.();}catch{}}
  let pending = false, timer;
  const active = () => dialog.isConnected && dialog.open;
  const begin = () => {
    if (!active()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { dialog.close(); return; }
    dialog.classList.add('intro-opening');
    // Fallback only: animation end removes the modal once both halves clear.
    timer = setTimeout(() => { if(active()) dialog.close(); }, style==='snorlax'?1080:780);
  };
  open.onclick = event => {
    if (pending) return;
    pending = true;
    if (muted) {begin();return;}
    // The Android wrapper uses its media stream directly: WebView resume
    // latency can exceed the gesture timing window on a real phone.
    if(event.isTrusted){
      try {const played=style==='groudon'?window.NativeBridge?.playStartupGroudonSound?.():style==='snorlax'?window.NativeBridge?.playStartupSnorlaxSound?.():window.NativeBridge?.playStartupIntroSound?.();if(played){begin();return;}} catch {}
    }
    openWithSound(begin,active,style);
  };
  dialog.querySelector('.studio-intro-bottom').addEventListener('animationend', event => {
    if (['intro-shell-down','groudon-lower','snorlax-lower'].includes(event.animationName) && active()) dialog.close();
  });
  dialog.querySelector('.studio-intro-skip').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { clearTimeout(timer); dialog.remove(); }, {once:true});
  try {
    document.body.append(dialog);
    dialog.showModal();
    dialog.focus({preventScroll:true});
  } catch { dialog.remove(); }
}

export function mountIntroSettings(host) {
  if (!host || host.querySelector('.studio-intro-settings')) return;
  const settings = document.createElement('section');
  settings.className = 'studio-intro-settings';
  settings.innerHTML = `<h3>Startup intro</h3>
    <p>Plays once when you start Studio, not when you reopen a project.</p>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroEnabled"> Show startup intro</label>
    <label for="studioIntroStyle">Launcher theme</label>
    <select id="studioIntroStyle">${Object.entries(INTRO_STYLES).filter(([id])=>id!=='off').map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroSound"> Play opening sound</label>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroAccent"> Match editor colours to theme</label>
    <button type="button" id="studioIntroPreview">Preview intro</button>
    <p><a href="startup-intro-guide.html" target="_blank" rel="noopener">Startup intro guide</a></p>`;
  const select = settings.querySelector('select');
  const enabled = settings.querySelector('#studioIntroEnabled'), volume = settings.querySelector('#studioIntroSound');
  const preview = settings.querySelector('#studioIntroPreview'),accent=settings.querySelector('#studioIntroAccent');
  select.value = preferredTheme; enabled.checked = choice !== 'off'; volume.checked = !muted; accent.checked=matchAccent;
  enabled.onchange = () => {
    choice = enabled.checked ? preferredTheme : 'off';
    put(KEY, choice); put(THEME, preferredTheme);
  };
  select.onchange = () => {
    const next=normaliseIntroStyle(select.value);
    if (next === 'off') return;
    preferredTheme = next; put(THEME, preferredTheme); applyAccent();
    if (enabled.checked) { choice = preferredTheme; put(KEY, choice); }
  };
  volume.onchange = () => { muted = !volume.checked; put(MUTE, muted ? '1' : '0'); };
  accent.onchange=()=>{matchAccent=accent.checked;put(ACCENT,matchAccent?'1':'0');applyAccent();};
  preview.onclick = () => showIntro(preferredTheme, true);
  host.append(settings);
}

export function installStartupIntro() {
  const show = () => {
    if (launchChecked) return;
    launchChecked = true;
    // Same bundled UI on Android and the installed/browser web app. Audio
    // still requires a deliberate latch gesture; no autoplay or permission.
    try {showIntro(choice);} finally {releaseBoot();}
  };
  if (window.mapStudioStartupReady) show();
  else window.addEventListener('studio-workshop-ready', show, {once:true});
  window.addEventListener('studio-workshop-failed', releaseBoot,{once:true});
}
