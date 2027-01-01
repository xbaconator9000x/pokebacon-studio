// Optional device preference; never part of a project or cartridge.
const KEY = 'pokebacon-startup-intro';
const MUTE = 'pokebacon-startup-intro-muted';
export const INTRO_STYLES = Object.freeze({
  off: 'Off',
  classic: 'Classic Red',
  emerald: 'Emerald Grid',
  dusk: 'Twilight',
});
const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
const put = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
let choice = get(KEY);
if (!Object.hasOwn(INTRO_STYLES, choice)) choice = 'off';
let muted = get(MUTE) === '1';
let launchChecked = false;

// Original synthesized latch-and-sweep. Runs only from the Open button gesture;
// no external files, game audio, looping, autoplay or permission prompt.
function playLatch(style) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const audio = new Ctx();
    const voice = audio.createOscillator(), level = audio.createGain();
    const t = audio.currentTime;
    voice.type = 'square';
    voice.frequency.setValueAtTime(156, t);
    voice.frequency.setValueAtTime(310, t + .028);
    voice.frequency.exponentialRampToValueAtTime(style === 'dusk' ? 505 : 730, t + .106);
    voice.frequency.exponentialRampToValueAtTime(166, t + .19);
    level.gain.setValueAtTime(.001, t);
    level.gain.linearRampToValueAtTime(.05, t + .009);
    level.gain.exponentialRampToValueAtTime(.001, t + .195);
    voice.connect(level).connect(audio.destination);
    voice.onended = () => audio.close().catch(() => {});
    audio.resume().catch(() => audio.close().catch(() => {}));
    voice.start(t); voice.stop(t + .2);
  } catch {} // Audio is an optional effect, never a blocker.
}

function showIntro(style, preview = false) {
  if (style === 'off' || document.getElementById('studioStartupIntro')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'studioStartupIntro';
  dialog.className = 'studio-startup-intro';
  dialog.dataset.style = style;
  dialog.setAttribute('aria-labelledby', 'studioIntroTitle');
  dialog.innerHTML = `
    <section class="studio-intro-card">
      <div class="studio-intro-header"><span>POKÉBACON</span><span>STUDIO</span></div>
      <button type="button" class="studio-intro-open" aria-label="Open PokéBacon Studio" autofocus>
        <svg aria-hidden="true" viewBox="0 0 80 94" width="128" height="150" shape-rendering="crispEdges">
          <ellipse class="intro-shadow" cx="40" cy="82" rx="26" ry="5"/>
          <path class="intro-spark" d="M7 17h3v6h6v3h-6v6H7v-6H1v-3h6Zm61 31h3v4h4v3h-4v4h-3v-4h-4v-3h4Z"/>
          <path class="intro-lower" d="M12 41h56v11h-4v9h-6v6H48v4H32v-4H22v-6h-6v-9h-4Z"/>
          <path class="intro-lower-shadow" d="M16 53h7v8h10v5h14v-5h10v-8h7v8h-6v6H48v4H32v-4H22v-6h-6Z"/>
          <g class="intro-lid"><path class="intro-top" d="M12 41v-9h4v-9h6v-6h10v-4h16v4h10v6h6v9h4v9Z"/>
          <path class="intro-glint" d="M24 23h10v-4h11v4H34v4H24v7h-5v-7h5Z"/>
          <path class="intro-band" d="M12 38h56v7H12Z"/></g>
          <path class="intro-outline" d="M12 41v-9h4v-9h6v-6h10v-4h16v4h10v6h6v9h4v20h-4v9h-6v6H48v4H32v-4H22v-6h-6v-9h-4Z"/>
          <path class="intro-catch" d="M34 34h12v4h4v10h-4v4H34v-4h-4V38h4Z"/>
          <path class="intro-button" d="M37 38h6v3h3v4h-3v3h-6v-3h-3v-4h3Z"/>
        </svg>
        <span id="studioIntroTitle">${preview ? 'Preview · ' + INTRO_STYLES[style] : 'Open Studio'}</span>
      </button>
      <button type="button" class="studio-intro-skip">${preview ? 'Close preview' : 'Skip intro'}</button>
    </section>`;
  dialog.querySelector('.studio-intro-open').onclick = () => {
    if (dialog.classList.contains('intro-opening')) return;
    if (!muted) playLatch(style);
    dialog.classList.add('intro-opening');
    setTimeout(() => { if (dialog.open) dialog.close(); }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
  };
  dialog.querySelector('.studio-intro-skip').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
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
    <p>Optional on Android. Plays once on each cold launch, not when you reopen a project.</p>
    <label for="studioIntroStyle">Intro style</label>
    <select id="studioIntroStyle">${Object.entries(INTRO_STYLES).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
    <label class="studio-intro-sound"><input type="checkbox" id="studioIntroSound"> Play opening sound</label>
    <button type="button" id="studioIntroPreview">Preview intro</button>
    <p><a href="startup-intro-guide.html" target="_blank" rel="noopener">Startup intro guide</a></p>`;
  const select = settings.querySelector('select'), volume = settings.querySelector('input');
  const preview = settings.querySelector('#studioIntroPreview');
  select.value = choice; volume.checked = !muted; preview.disabled = choice === 'off';
  select.onchange = () => {
    choice = Object.hasOwn(INTRO_STYLES, select.value) ? select.value : 'off';
    put(KEY, choice); preview.disabled = choice === 'off';
  };
  volume.onchange = () => { muted = !volume.checked; put(MUTE, muted ? '1' : '0'); };
  preview.onclick = () => showIntro(choice, true);
  host.append(settings);
}

export function installStartupIntro() {
  const show = () => {
    if (launchChecked) return;
    launchChecked = true;
    // getSystemTheme is the existing Android-only native bridge capability.
    if (typeof window.NativeBridge?.getSystemTheme === 'function') showIntro(choice);
  };
  if (window.mapStudioStartupReady) show();
  else window.addEventListener('studio-workshop-ready', show, {once:true});
}
