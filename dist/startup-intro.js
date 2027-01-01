// Optional device preference; never part of a project or cartridge.
const KEY = 'pokebacon-startup-intro';
const MUTE = 'pokebacon-startup-intro-muted';
const THEME = 'pokebacon-startup-intro-theme';
export const INTRO_STYLES = Object.freeze({
  off: 'Off',
  classic: 'Poké Ball',
  great: 'Great Ball',
  ultra: 'Ultra Ball',
});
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
let muted = get(MUTE) === '1';
let launchChecked = false;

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

// Resume inside the trusted gesture. Schedule samples only once the context
// is running, rather than starting a tiny oscillator on a suspended clock.
// A failing/slow device audio path never holds the workshop for more than 90ms.
function openWithSound(begin, isActive) {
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
        const samples = makeReleaseSamples(audio.sampleRate);
        const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
        buffer.getChannelData(0).set(samples);
        const voice = audio.createBufferSource();
        const level = audio.createGain();
        voice.buffer = buffer;
        level.gain.value = .9;
        voice.connect(level).connect(audio.destination);
        voice.onended = () => audio.close().catch(()=>{});
        voice.start();
      } catch { audio?.close().catch(()=>{}); }
    } else audio?.close().catch(()=>{});
    begin();
  };
  try {
    audio = new Ctx();
    timer = setTimeout(() => finish(false), 90);
    audio.resume().then(() => finish(audio.state === 'running'), () => finish(false));
  } catch { finish(false); }
}

function showIntro(style, preview = false) {
  if (style === 'off' || document.getElementById('studioStartupIntro')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'studioStartupIntro';
  dialog.className = 'studio-startup-intro';
  dialog.dataset.style = style;
  dialog.setAttribute('aria-labelledby', 'studioIntroTitle');
  dialog.innerHTML = `
    <section class="studio-intro-top" aria-label="Upper shell">
      <svg class="studio-intro-stripes" aria-hidden="true" viewBox="0 0 412 260" preserveAspectRatio="none">
        <defs><linearGradient id="introStripeGradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop class="intro-stripe-start" offset="0%"/><stop class="intro-stripe-end" offset="100%"/></linearGradient></defs>
        <path class="intro-stripe" d="M0 0H94L113 31V225L78 260H0ZM412 0H318L299 31V225L334 260H412Z"/>
        <path class="intro-stripe-edge" d="M0 11H80L99 39V223L71 248H0M412 11H332L313 39V223L341 248H412"/>
      </svg>
      <div class="intro-speaker" aria-hidden="true"></div>
      <header class="studio-intro-header">
        <h1 id="studioIntroTitle">POKÉBACON</h1>
        <span>STUDIO</span><i></i><small>POKÉMON ROM EDITOR</small>
      </header>
      <button type="button" class="studio-intro-open" aria-label="Open PokéBacon Studio" autofocus>
        <svg aria-hidden="true" viewBox="0 0 130 130" width="130" height="130">
          <circle class="intro-latch-rim" cx="65" cy="65" r="63"/>
          <circle class="intro-latch-steel" cx="65" cy="65" r="52"/>
          <circle class="intro-latch-face" cx="65" cy="65" r="43"/>
          <circle class="intro-latch-track" cx="65" cy="65" r="35"/>
          <circle class="intro-latch-light" cx="65" cy="65" r="29"/>
          <circle class="intro-latch-glint" cx="55" cy="51" r="8"/>
        </svg>
      </button>
    </section>
    <section class="studio-intro-bottom" aria-label="Lower shell">
      <div class="intro-prompt"><strong>TAP TO OPEN</strong><span>Your workshop is ready.</span></div>
      <p class="intro-offline">OFFLINE READY</p>
      <div class="intro-privacy">Projects stay on your device.</div>
      <button type="button" class="studio-intro-skip">${preview ? 'Close preview' : 'Skip intro'}</button>
      <div class="intro-vents" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    </section>`;
  const open = dialog.querySelector('.studio-intro-open');
  let pending = false, timer;
  const active = () => dialog.isConnected && dialog.open;
  const begin = () => {
    if (!active()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { dialog.close(); return; }
    dialog.classList.add('intro-opening');
    // Fallback only: animation end removes the modal once both halves clear.
    timer = setTimeout(() => { if(active()) dialog.close(); }, 780);
  };
  open.onclick = () => {
    if (pending) return;
    pending = true;
    if (!muted) openWithSound(begin,active);
    else begin();
  };
  dialog.querySelector('.studio-intro-bottom').addEventListener('animationend', event => {
    if (event.animationName === 'intro-shell-down' && active()) dialog.close();
  });
  dialog.querySelector('.studio-intro-skip').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { clearTimeout(timer); dialog.remove(); }, {once:true});
  try {
    document.body.append(dialog);
    dialog.showModal();
  } catch { dialog.remove(); }
}

export function mountIntroSettings(host) {
  if (!host || host.querySelector('.studio-intro-settings')) return;
  const settings = document.createElement('section');
  settings.className = 'studio-intro-settings';
  settings.innerHTML = `<h3>Startup intro</h3>
    <p>Plays once when you start Studio, not when you reopen a project.</p>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroEnabled"> Show startup intro</label>
    <label for="studioIntroStyle">Ball theme</label>
    <select id="studioIntroStyle">${Object.entries(INTRO_STYLES).filter(([id])=>id!=='off').map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroSound"> Play opening sound</label>
    <button type="button" id="studioIntroPreview">Preview intro</button>
    <p><a href="startup-intro-guide.html" target="_blank" rel="noopener">Startup intro guide</a></p>`;
  const select = settings.querySelector('select');
  const enabled = settings.querySelector('#studioIntroEnabled'), volume = settings.querySelector('#studioIntroSound');
  const preview = settings.querySelector('#studioIntroPreview');
  select.value = preferredTheme; enabled.checked = choice !== 'off'; volume.checked = !muted;
  enabled.onchange = () => {
    choice = enabled.checked ? preferredTheme : 'off';
    put(KEY, choice); put(THEME, preferredTheme);
  };
  select.onchange = () => {
    const next=normaliseIntroStyle(select.value);
    if (next === 'off') return;
    preferredTheme = next; put(THEME, preferredTheme);
    if (enabled.checked) { choice = preferredTheme; put(KEY, choice); }
  };
  volume.onchange = () => { muted = !volume.checked; put(MUTE, muted ? '1' : '0'); };
  preview.onclick = () => showIntro(preferredTheme, true);
  host.append(settings);
}

export function installStartupIntro() {
  const show = () => {
    if (launchChecked) return;
    launchChecked = true;
    // Same bundled UI on Android and the installed/browser web app. Audio
    // still requires a deliberate latch gesture; no autoplay or permission.
    showIntro(choice);
  };
  if (window.mapStudioStartupReady) show();
  else window.addEventListener('studio-workshop-ready', show, {once:true});
}
