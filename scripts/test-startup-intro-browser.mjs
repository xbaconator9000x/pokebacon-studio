import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
  const requested=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(requested==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
  const file=path.resolve(root,requested);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
});
let browser;
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,ignoreDefaultArgs:['--mute-audio'],args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const mobile={viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'};
  const android=await browser.newPage(mobile),errors=[];
  android.on('pageerror',e=>errors.push(e.message));
  const next=JSON.parse(fs.readFileSync("package.json","utf8")).version.split(".").map(Number);next[2]++;
  await android.addInitScript(newer=>{
    window.__introAudio=0;window.__introAudioData=[];window.__introAudioPeak=0;window.__introAudioRate=0;window.__introAudioStart=null;window.__introFirstFrame=null;window.__introCtx=null;window.__introTrace=[];
    const trace=(name,ctx,more={})=>{if(window.__introTrace.length<64)window.__introTrace.push({name,t:performance.now(),state:ctx?.state??null,audioTime:ctx?.currentTime??null,...more});};
    const Audio=window.AudioContext;
    // Record the actual rendered gain output in the audio rendering thread.
    // ScriptProcessor delivers mutable buffers on a busy UI thread and loses
    // the short leading transient on overloaded headless runners.
    const recorderSource=`
      class PCMReceipt extends AudioWorkletProcessor {
        constructor(){super();this.frames=new Float32Array(1024);this.count=0;this.first=0;}
        process(inputs,outputs){
          const data=inputs[0]?.[0],out=outputs[0]?.[0];
          if(out)out.fill(0); // the test tap is silent; only the normal path is audible
          if(!data)return true;
          for(let i=0;i<data.length;i++){
            if(!this.count)this.first=currentFrame+i;
            this.frames[this.count++]=data[i];
            if(this.count===this.frames.length){const block=this.frames;this.port.postMessage({frame:this.first,data:block},[block.buffer]);this.frames=new Float32Array(1024);this.count=0;}
          }
          return true;
        }
      }
      registerProcessor('pb-pcm-receipt',PCMReceipt);
    `;
    if(Audio)window.AudioContext=class extends Audio {
      constructor(){
        super();window.__introAudio++;window.__introAudioRate=this.sampleRate;window.__introCtx=this;
        trace('construct',this,{rate:this.sampleRate,active:navigator.userActivation?.isActive});
        this.addEventListener('statechange',()=>trace('statechange',this));
        const url=URL.createObjectURL(new Blob([recorderSource],{type:'text/javascript'}));
        this.receiptReady=this.audioWorklet.addModule(url).then(()=>{
          URL.revokeObjectURL(url);
          const tap=this.receiptTap=new AudioWorkletNode(this,'pb-pcm-receipt',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1});
          tap.port.onmessage=({data:{frame,data}})=>{
            if(window.__introFirstFrame===null){
              const first=data.findIndex(n=>Math.abs(n)>.0001);
              if(first>=0){window.__introFirstFrame=frame+first;window.__introAudioStart=performance.now();trace('rendered onset',this,{frame:window.__introFirstFrame});}
            }
            for(const n of data){window.__introAudioPeak=Math.max(window.__introAudioPeak,Math.abs(n));window.__introAudioData.push(n);}
          };
          tap.connect(this.destination);
          trace('capture ready',this);
        },e=>{URL.revokeObjectURL(url);trace('capture rejected',this,{message:String(e)});throw e;});
      }
      resume(){
        trace('resume call',this);
        return Promise.all([super.resume(),this.receiptReady]).then(()=>{trace('resume and capture ready',this);});
      }
      createGain(){
        const gain=super.createGain();
        if(!this.receiptTap)throw Error('Actual PCM tap not ready');
        gain.connect(this.receiptTap);
        trace('gain connected',this);
        return gain;
      }
      createBufferSource(){
        const voice=super.createBufferSource(),start=voice.start.bind(voice);
        voice.start=(...args)=>{trace('source.start',this,{frames:voice.buffer?.length});return start(...args);};
        voice.addEventListener('ended',()=>trace('source.ended',this));
        return voice;
      }
      close(){trace('close',this);return super.close();}
    };
    window.NativeBridge={
      getSystemTheme:()=> 'dark',
      checkForUpdatesSilently:()=>setTimeout(()=>window.dispatchEvent(new CustomEvent('native-update-result',{detail:{
        version:newer,page:'https://github.com/xbaconator9000x/pokebacon-studio/releases/tag/v'+newer
      }})),50),
    };
  },next.join('.'));
  const ready=page=>page.waitForFunction(()=>window.mapStudioStartupReady&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
  const startup=android.locator('#studioStartupIntro'),appearance=android.locator('#workspaceAppearance');
  const style=android.locator('#studioIntroStyle'),preview=android.locator('#studioIntroPreview'),sound=android.locator('#studioIntroSound'),enabled=android.locator('#studioIntroEnabled');
  const notice=android.locator('#startupUpdateNotice');
  const open=()=>startup.getByRole('button',{name:'Open PokéBacon Studio'});
  const hidden=()=>startup.waitFor({state:'detached'});
  const boot=async()=>{await android.reload({waitUntil:'commit'});await ready(android);};
  await android.goto(url,{waitUntil:'commit'});await ready(android);await startup.waitFor();assert.equal(await startup.getAttribute('data-style'),'classic');assert.equal(await android.evaluate(()=>__introAudio),0);await startup.getByRole('button',{name:'Skip intro'}).click();await hidden();
  await notice.waitFor();await notice.getByRole('button',{name:'Dismiss update notice'}).click();
  await appearance.click();assert.equal(await style.inputValue(),'classic');assert.equal(await enabled.isChecked(),true);assert.equal(await sound.isChecked(),true);assert.equal(await preview.isDisabled(),false);
  assert.deepEqual(await style.locator('option').allTextContents(),['Poké Ball','Great Ball','Ultra Ball','Master Ball','Premier Ball','Luxury Ball','Dusk Ball','Quick Ball','Moon Ball','Beast Ball','Heavy Ball','Timer Ball','Repeat Ball','Net Ball','Dive Ball','Heal Ball','Love Ball','Friend Ball','Dream Ball','Groudon','Snorlax · Yawn','Random each launch']);
  for(const variant of ['classic','great','ultra']){
    await style.selectOption(variant);await preview.click();await startup.waitFor();
    assert.equal(await startup.getAttribute('data-style'),variant);assert.equal(await android.evaluate(()=>__introAudio),0);
    assert.equal(await startup.getByText('FIELD EDITION',{exact:true}).count(),0);
    const pulse=await startup.evaluate(async e=>{
      const a=e.getAnimations({subtree:true}).filter(a=>/intro-latch-(pulse|ring)/.test(a.animationName));
      if(a.length!==2)throw Error('Missing red pulse and ring animations');
      for(const anim of a)anim.pause();
      await Promise.all(a.map(anim=>anim.ready));
      const fill=()=>getComputedStyle(e.querySelector('.intro-latch-light')).fill;
      const ring=()=>getComputedStyle(e.querySelector('.intro-latch-track')).stroke;
      for(const anim of a)anim.currentTime=0;
      const rest=fill();
      for(const anim of a)anim.currentTime=1200;
      const peak=fill();const stroke=ring();
      return {rest,peak,stroke};
    });
    assert.equal(pulse.rest,'rgb(238, 242, 243)');
    assert.equal(pulse.peak,'rgb(237, 38, 58)');
    assert.equal(pulse.stroke,'rgb(191, 31, 53)');

    if(process.env.MAP_STUDIO_SCREENSHOTS){
      fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS,{recursive:true});
      await android.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS,'startup-intro-preview-'+variant+'.png')});
    }
    await android.keyboard.press('Escape');await hidden();
  }
  // Every 60Hz frame of the true CSS motion, check seam separation and latch
  // co-travel. Pause only for deterministic screenshots; actual click is used.
  await style.selectOption('ultra');await sound.uncheck();await boot();await startup.waitFor();
  const buttonBox=await open().boundingBox();
  const skipBox=await startup.getByRole('button',{name:'Skip intro'}).boundingBox();
  assert.equal(await startup.evaluate(e=>getComputedStyle(e,'::backdrop').backdropFilter),'none');
  if(process.env.MAP_STUDIO_PULSE_SCREENSHOTS){
    fs.mkdirSync(process.env.MAP_STUDIO_PULSE_SCREENSHOTS,{recursive:true});
    await startup.evaluate(async e=>{
      window.__introPulseAnimations=e.getAnimations({subtree:true}).filter(a=>/intro-latch-(pulse|ring)/.test(a.animationName));
      for(const a of __introPulseAnimations)a.pause();
      await Promise.all(__introPulseAnimations.map(a=>a.ready));
    });
    for(let frame=0;frame<=36;frame++){
      await startup.evaluate((e,t)=>{for(const a of __introPulseAnimations)a.currentTime=t;},frame*1000/15);
      await android.screenshot({path:path.join(process.env.MAP_STUDIO_PULSE_SCREENSHOTS,`pulse-${String(frame).padStart(2,'0')}.png`)});
    }
    // Leave the latch at its saturated red peak before the tap.
    await startup.evaluate(()=>{for(const a of __introPulseAnimations)a.currentTime=1200;});
  }

  assert.ok(buttonBox.width>=48&&buttonBox.height>=48&&skipBox.height>=48);
  if(process.env.MAP_STUDIO_MOTION_SCREENSHOTS)fs.mkdirSync(process.env.MAP_STUDIO_MOTION_SCREENSHOTS,{recursive:true});
  // A paused timeline is deliberately not progressing in real time. Extend
  // only the shell fallback during this inspection, even on slower CI.
  // Restore the real timeout before exercising the ordinary open gesture.
  await android.evaluate(()=>{const orig=window.setTimeout;window.__introNativeTimeout=orig;window.setTimeout=(fn,ms,...args)=>orig(fn,ms===780?30000:ms,...args);});
  await startup.evaluate(e=>new Promise(resolve=>{
    const observer=new MutationObserver(async()=>{
      if(!e.classList.contains('intro-opening'))return;
      observer.disconnect();
      const animations=e.getAnimations({subtree:true}).filter(a=>a.animationName?.startsWith('intro-shell-'));
      if(animations.length!==2)throw Error('Expected both moving shell animations, got '+animations.length);
      for(const a of animations)a.pause();
      await Promise.all(animations.map(a=>a.ready));
      window.__introFrameAnimations=animations;
      resolve();
    });
    observer.observe(e,{attributes:true,attributeFilter:['class']});
    e.querySelector('.studio-intro-open').click();
  }));
  const frames=[];
  for(let frame=0;frame<=37;frame++){
    const ms=Math.min(619,frame*1000/60);
    const state=await startup.evaluate((e,t)=>{
      for(const a of __introFrameAnimations)a.currentTime=t;
      const top=e.querySelector('.studio-intro-top').getBoundingClientRect(),bottom=e.querySelector('.studio-intro-bottom').getBoundingClientRect(),latch=e.querySelector('.studio-intro-open').getBoundingClientRect();
      return {ms:t,top:top.bottom,bottom:bottom.top,latch:latch.top-top.top,width:e.clientWidth,viewport:innerWidth};
    },ms);
    if(frames.length){assert.ok(state.top<=frames.at(-1).top+1,JSON.stringify([frames.at(-1),state]));assert.ok(state.bottom>=frames.at(-1).bottom-1);assert.ok(Math.abs(state.latch-frames[0].latch)<1);}
    assert.ok(state.top<=state.bottom+1&&state.width===state.viewport);
    frames.push(state);
    if(process.env.MAP_STUDIO_MOTION_SCREENSHOTS)await android.screenshot({path:path.join(process.env.MAP_STUDIO_MOTION_SCREENSHOTS,`frame-${String(frame).padStart(2,'0')}.png`)});
  }
  // Resume ordinary timeout semantics before exercising real motion.
  console.log('PASS audited shell geometry at',frames.length,'60Hz frames');
  await android.keyboard.press('Escape');await hidden();
  await android.evaluate(()=>{window.setTimeout=window.__introNativeTimeout;});
  await boot();await startup.waitFor();assert.equal(await startup.getAttribute('data-style'),'ultra');
  await open().press('Enter');await hidden();assert.equal(await android.evaluate(()=>__introAudio),0);
  await boot();await startup.waitFor();await startup.getByRole("button",{name:"Skip intro"}).click();await hidden();assert.equal(await android.evaluate(()=>__introAudio),0);
  await notice.waitFor();await notice.getByRole('button',{name:'Dismiss update notice'}).click();
  await appearance.click();assert.equal(await sound.isChecked(),false);await sound.check();await style.selectOption('great');
  await boot();await startup.waitFor();
  assert.equal(await startup.getAttribute('data-style'),'great');
  await startup.evaluate(e=>{const observer=new MutationObserver(()=>{
    if(e.classList.contains('intro-opening')){window.__introVisualStart=performance.now();window.__introVisualAudioTime=window.__introCtx?.currentTime??null;observer.disconnect();}
  });observer.observe(e,{attributes:true,attributeFilter:['class']});});
  await open().click();await hidden();assert.equal(await android.evaluate(()=>__introAudio),1);
  try {
    await android.waitForFunction(()=>__introAudioPeak>.1&&__introAudioData.length>=__introAudioRate*.29);
  } finally {
    console.log('ACTUAL AUDIO LIFECYCLE '+JSON.stringify(await android.evaluate(()=>({trace:__introTrace,rate:__introAudioRate,frames:__introAudioData.length,peak:__introAudioPeak,firstFrame:__introFirstFrame,visualAudioTime:__introVisualAudioTime,arrivalTime:__introAudioStart,visualTime:__introVisualStart}))));
  }
  const audio=await android.evaluate(()=>({
    samples:__introAudioData,peak:__introAudioPeak,rate:__introAudioRate,
    // Compare actual render-thread PCM onset to the audio clock sampled
    // at the CSS animation's DOM start; message delivery latency is not sound latency.
    timing:__introFirstFrame!==null&&__introVisualAudioTime!==null?(__introFirstFrame/__introAudioRate-__introVisualAudioTime)*1000:NaN,
  }));
  assert.ok(audio.samples.filter(x=>Math.abs(x)>.001).length>audio.rate*.12,'Recorded actual output PCM');
  assert.ok(audio.peak>.1&&audio.peak<1);
  assert.ok(Math.abs(audio.timing)<120,'Audio begins as the moving shell begins: '+audio.timing+'ms');
  console.log('Actual rendered audio PCM peak',audio.peak,'frames',audio.samples.length,'rate',audio.rate,'audio/visual onset difference ms',audio.timing);
  if(process.env.MAP_STUDIO_SCREENSHOTS) {
    const out=Buffer.alloc(44+audio.samples.length*2); out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);
    out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(audio.rate,24);out.writeUInt32LE(audio.rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(audio.samples.length*2,40);
    audio.samples.forEach((n,i)=>out.writeInt16LE(Math.round(Math.max(-1,Math.min(1,n))*32767),44+i*2));
    fs.writeFileSync(path.join(process.env.MAP_STUDIO_SCREENSHOTS,'startup-audio-receipt.wav'),out);
  }
  await appearance.click();await sound.uncheck();
  await android.setViewportSize({width:915,height:412});await android.emulateMedia({reducedMotion:'reduce'});
  await boot();await startup.waitFor();assert.ok(await startup.evaluate(e=>e.scrollWidth-e.clientWidth<=2&&e.getBoundingClientRect().bottom<=innerHeight));
  await open().click();await hidden();assert.equal(await android.evaluate(()=>__introAudio),0);
  await appearance.click();await enabled.uncheck();await boot();assert.equal(await startup.count(),0);
  await appearance.click();assert.equal(await enabled.isChecked(),false);assert.equal(await style.inputValue(),'great');assert.equal(await sound.isChecked(),false);
  await preview.click();await startup.waitFor();await startup.getByRole('button',{name:'Close preview'}).click();await hidden();assert.equal(await enabled.isChecked(),false);
  const legacy=await browser.newPage(mobile);
  await legacy.addInitScript(()=>{localStorage.setItem('pokebacon-startup-intro','dusk');window.NativeBridge={getSystemTheme:()=> 'dark'};});
  await legacy.goto(url,{waitUntil:'commit'});await ready(legacy);await legacy.locator('#studioStartupIntro[data-style=ultra]').waitFor();
  await legacy.getByRole('button',{name:'Skip intro'}).click();await legacy.close();
  const optedOut=await browser.newPage(mobile);
  await optedOut.addInitScript(()=>{localStorage.setItem('pokebacon-startup-intro','off');localStorage.setItem('pokebacon-startup-intro-muted','1');window.NativeBridge={getSystemTheme:()=> 'dark'};});
  await optedOut.goto(url,{waitUntil:'commit'});await ready(optedOut);assert.equal(await optedOut.locator('#studioStartupIntro').count(),0);
  await optedOut.locator('#workspaceAppearance').click();assert.equal(await optedOut.locator('#studioIntroEnabled').isChecked(),false);assert.equal(await optedOut.locator('#studioIntroSound').isChecked(),false);await optedOut.close();
  const web=await browser.newPage(mobile);
  await web.addInitScript(()=>{window.__webAudio=0;const Audio=window.AudioContext;if(Audio)window.AudioContext=class extends Audio {constructor(){super();window.__webAudio++;}};});
  await web.goto(url,{waitUntil:'commit'});await ready(web);await web.locator('#studioStartupIntro[data-style=classic]').waitFor();
  assert.equal(await web.evaluate(()=>__webAudio),0);
  await web.getByRole('button',{name:'Open PokéBacon Studio'}).click();await web.locator('#studioStartupIntro').waitFor({state:'detached'});assert.equal(await web.evaluate(()=>__webAudio),1);
  await web.locator('#workspaceAppearance').click();await web.context().setOffline(true);await web.locator('#studioIntroPreview').click();await web.locator('#studioStartupIntro').waitFor();
  await web.getByRole('button',{name:'Close preview'}).click();assert.deepEqual(errors,[]);
  const unsupported=await browser.newPage(mobile);
  await unsupported.addInitScript(()=>{const orig=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){if(this.id==='studioStartupIntro')throw Error('Unsupported introductory modal');return orig.call(this);};});
  await unsupported.goto(url,{waitUntil:'commit'});await ready(unsupported);assert.equal(await unsupported.locator('#studioStartupIntro').count(),0);
  // Hold the actual catalog response to inspect the first rendered HTML before
  // ordinary boot readiness. Sampling every frame must never expose the editor.
  const early=await browser.newPage(mobile);
  await early.addInitScript(()=>{localStorage.setItem('pokebacon-startup-intro','dusk');
    window.__nativePlays=0;window.__webFallbacks=0;const Audio=window.AudioContext;if(Audio)window.AudioContext=class extends Audio{constructor(){super();window.__webFallbacks++;}};
    window.NativeBridge={getSystemTheme:()=> 'dark',playStartupIntroSound:()=>{window.__nativePlays++;return true;}};
  });
  let unblock;const blocked=new Promise(r=>unblock=r);
  await early.route('**/assets/catalog.json',async route=>{await blocked;await route.continue();});
  await early.goto(url,{waitUntil:'domcontentloaded'});await early.locator('#studioStartupBoot').waitFor({state:'visible'});
  assert.equal(await early.locator('html').getAttribute('data-startup-boot'),'ultra');
  assert.equal(await early.locator('#app').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  await early.evaluate(()=>new Promise((resolve,reject)=>{let n=0;const check=()=>{if(getComputedStyle(document.querySelector('#app')).visibility!=='hidden'||getComputedStyle(document.querySelector('#studioStartupBoot')).display==='none')return reject(Error('Editor exposed during early loading'));if(++n===40)return resolve();requestAnimationFrame(check);};requestAnimationFrame(check);}));
  assert.equal(await early.evaluate(()=>__nativePlays),0,'no native audio before intentional gesture');
  unblock();await ready(early);await early.locator('#studioStartupIntro[data-style=ultra]').waitFor();
  assert.equal(await early.locator('#studioStartupBoot').count(),0,'prepaint shell removed after modal handoff');
  assert.equal(await early.locator('html').getAttribute('data-startup-boot'),null);
  await early.getByRole('button',{name:'Open PokéBacon Studio'}).click();await early.locator('#studioStartupIntro').waitFor({state:'detached'});
  assert.deepEqual(await early.evaluate(()=>[__nativePlays,__webFallbacks]),[1,0],'native latch uses one bridge effect without WebAudio duplicate');
  await early.locator('#workspaceAppearance').click();await early.locator('#studioIntroSound').uncheck();await early.locator('#studioIntroPreview').click();await early.getByRole('button',{name:'Open PokéBacon Studio'}).click();await early.locator('#studioStartupIntro').waitFor({state:'detached'});assert.deepEqual(await early.evaluate(()=>[__nativePlays,__webFallbacks]),[1,0]);
  await early.close();
  const disabled=await browser.newPage(mobile);await disabled.addInitScript(()=>localStorage.setItem('pokebacon-startup-intro','off'));
  let releaseDisabled;const blockedDisabled=new Promise(r=>releaseDisabled=r);
  await disabled.route('**/assets/catalog.json',async route=>{await blockedDisabled;await route.continue();});
  await disabled.goto(url,{waitUntil:'domcontentloaded'});assert.equal(await disabled.locator('html').getAttribute('data-startup-boot'),null);
  assert.equal(await disabled.locator('#studioStartupBoot').isVisible(),false);
  assert.equal(await disabled.locator('#app').evaluate(e=>getComputedStyle(e).visibility),'visible');
  releaseDisabled();await ready(disabled);assert.equal(await disabled.locator('#studioStartupIntro').count(),0);await disabled.close();
  const failing=await browser.newPage(mobile);await failing.route('**/assets/catalog.json',route=>route.abort());
  await failing.goto(url);await failing.locator('#retryBoot').waitFor({state:'visible'});assert.equal(await failing.locator('html').getAttribute('data-startup-boot'),null);await failing.close();
  console.log('PASS first-paint guard during delayed boot, legacy Ultra handoff, native bridge gesture only, explicit opt-out and boot error recovery');
  console.log('PASS actual mobile Chromium: default-on clean Android/web launches, separate disable/mute and theme recall; three previews; Escape/keyboard/skip; prior off preserved, reduced motion, landscape and unsupported modal fail-open; tap-only audio; unaffected update notice and offline web preview.');
}finally{await browser?.close();server.close();}
