#!/usr/bin/env bash
# Run in a disposable checkout on a clean API 35 emulator only.
set -euo pipefail
work=$(mktemp -d)
cp -r android dist "$work/"
cd "$work"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
sed -i '/web.setWebChromeClient(new WebChromeClient() {/a\            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage m){android.util.Log.i("MixerQA",m.message());return true;}' android/src/dev/pokebacon/studio/MainActivity.java
cat >>dist/app.js <<'JS'

;(async()=>{
 const wait=async(fn,description)=>{
  for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,100))}
  throw Error(description+' '+document.querySelector('#dialogError')?.textContent)
 }
 await wait(()=>project&&eventsUI&&db&&$('#loading').hidden,'boot')
 await new Promise(r=>setTimeout(r,1500))
 console.log("MIXER_STATE "+JSON.stringify([project.id,localStorage.getItem("pokebacon-active-project"),(await dbAll()).map(p=>p.id),project.maps.map(m=>m.markers.map(n=>n.npc?.name))]))
 const find=()=>m().markers.find(n=>n.npc?.name==='Mixer Android QA')
 if(find()){
  const image=await ensureImage(find().npc.assetId)
  if(!image||image.height!==32)throw Error('missing preview')
  const group=project.spriteStudio.groups.find(g=>g.id===find().npc.spriteGroupId)
  if(group.views.overworld.frames.length!==9||find().x!==2||find().y!==3)throw Error('reopen mismatch')
  console.log('MIXER_REOPEN_OK')
  return
 }
 await eventsUI.edit(null,2,3)
 $('#eventAppearance').click()
 $('#newMixedNPC').click()
 await wait(()=>$('#mixBody'),'mixer')
 $('#mixName').value='Mixer Android QA'
 $('#mixBody').selectedIndex=3
 $('#mixBody').dispatchEvent(new Event('change'))
 const dye=$('#mixDyes input')
 dye.value='#33bb55';dye.dispatchEvent(new Event('input'))
 $('#mixUse').click()
 await wait(()=>$('#eventAppearance'),'pick')
 $('#submitDialog').click()
 await wait(find,'event')
 await persist()
 const saved=await dbGet(project.id)
 validateProject(structuredClone(saved),catalog)
 if(!saved.maps.some(map=>map.markers.some(n=>n.npc?.name==='Mixer Android QA')))throw Error('disk')
 console.log('MIXER_SAVED_OK')
})().catch(e=>console.error('MIXER_ERROR '+e.message+' '+e.stack))
JS
python3 android/build.py --unsigned
keytool -genkeypair -keystore temp.p12 -keyalg RSA -alias test -storepass testing -keypass testing -dname CN=Test
apksigner sign --ks temp.p12 --ks-pass pass:testing --out qa.apk android/build/*_unsigned.apk
adb install qa.apk
for marker in MIXER_SAVED_OK MIXER_REOPEN_OK; do
 adb logcat -c
 adb shell am start -W -n dev.shattered.mapstudio.next/dev.pokebacon.studio.MainActivity
 for i in {1..45}; do
  adb logcat -d -s MixerQA:I | grep -E "$marker|MIXER_ERROR" && break
  sleep 1
 done
 adb logcat -d -s MixerQA:I AndroidRuntime:E
 adb logcat -d -s MixerQA:I | grep "$marker"
 adb shell input keyevent KEYCODE_HOME
 sleep 7
 adb shell am force-stop dev.shattered.mapstudio.next
done
