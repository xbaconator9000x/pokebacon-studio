"""Actual native cold-launch and ordinary APK update tests on an isolated Android emulator."""
import math, array, importlib.util, json, os, pathlib, re, subprocess, time, xml.etree.ElementTree as ET
spec=importlib.util.spec_from_file_location('capture',pathlib.Path(__file__).with_name('capture-android.py'))
cap=importlib.util.module_from_spec(spec);spec.loader.exec_module(cap)
root=cap.root;out=cap.out;adb=cap.adb;nodes=cap.nodes;control=cap.control;tap=cap.tap;click=cap.click
manifest=ET.parse(root/'android/AndroidManifest.xml').getroot();package=manifest.attrib['package']
activity=manifest.find('application/activity').attrib['{http://schemas.android.com/apk/res/android}name']
if activity.startswith('.'):activity=package+activity
candidate=root/'dist'/('PokeBacon_Studio_v'+manifest.attrib['{http://schemas.android.com/apk/res/android}versionName']+'.apk')
baseline=pathlib.Path(os.environ['PB_STARTUP_BASELINE_APK'])
TAG='PBStartupSound'
def launch():
    adb('shell','am','force-stop',package)
    adb('shell','am','start','-W','-n',package+'/'+activity)
def logs(tag=TAG):return adb('logcat','-d','-s',tag+':I').decode(errors='replace')
def wait_playback_receipt(tag,frames,timeout=12):
    # Android playback callbacks use the emulator's monotonic clock; a fixed
    # host sleep can expire before that callback on a heavily loaded runner.
    # Poll for the actual exact receipt; never accept gesture dispatch alone.
    deadline=time.monotonic()+timeout
    pattern=r'playbackHeadFrames=(\d+) expected='+str(frames)+r'\b'
    while True:
        receipt=logs(tag);match=re.search(pattern,receipt)
        if match or time.monotonic()>=deadline:return receipt,match
        time.sleep(.35)
def wait_intro(label='Open PokéBacon Studio'):
    for _ in range(30):
        rows=nodes();p=control(rows,label)
        if p:return p
        # The native first-install migration notice is expected; it is a
        # separate system dialog, not the editor. Never bypass the actual latch.
        action=cap.startup_action(rows)
        if action:
            if not control(rows,'Skip intro'):click(action);continue
        time.sleep(.5)
    raise AssertionError('Interactive startup latch did not become ready')
def wait_home():
    for _ in range(25):
        rows=nodes()
        if control(rows,'Open GBA ROM'):return rows
        if control(rows,'Start editing'):click(control(rows,'Start editing'));continue
        time.sleep(.5)
    raise AssertionError('Home did not open')
def close_dialog():adb('shell','input','keyevent','4');time.sleep(1)
def scroll_once():
    w,h=map(int,re.findall(r'(\d+)x(\d+)',adb('shell','wm','size').decode())[-1])
    adb('shell','input','swipe',str(w//2),str(int(h*.73)),str(w//2),str(int(h*.32)),'450');time.sleep(.45)
def scroll_tap(label):
    # The native WebView only exposes visible accessibility nodes; ordinary
    # menus/settings extend beyond the viewport. Scroll as a normal user would.
    for _ in range(12):
        point=control(nodes(),label)
        if point:click(point);return
        scroll_once()
    raise AssertionError('Visible control not found after scrolling: '+label)
def ordinary_settings():
    cap.wait_for_editor();tap('Project menu');scroll_tap('Appearance')
def node_point(n):
    x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds','')))
    return (x1+x2)//2,(y1+y2)//2
def checkbox(label,expected=None):
    for _ in range(8):
        for n in nodes():
            if n.get('class','').endswith('CheckBox') and any(label.casefold() in n.get(k,'').casefold() for k in ('text','content-desc')):
                x,y=node_point(n)
                # Native WebView's UIAutomator dump reports checked=false even
                # when the actual HTML control is visibly checked. Inspect its
                # rendered fill directly; both light and dark checked fills are green.
                png=adb('exec-out','screencap','-p')
                crop=subprocess.check_output(['ffmpeg','-v','error','-i','pipe:0','-vf',f'crop=30:30:{x-15}:{y-15}','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],input=png)
                green=sum(1 for i in range(0,len(crop),3) if crop[i+1]>=65 and crop[i+1]-crop[i]>=10 and crop[i+1]-crop[i+2]>=22)
                checked=green>(len(crop)//3)*.22
                if expected is not None:assert checked==expected,(label,checked,green)
                return checked
        scroll_once()
    raise AssertionError('Missing checkbox '+label)
def open_ball_selector():
    for _ in range(8):
        matching=[n for n in nodes() if n.get('text') in ('Ball theme','Launcher theme') and n.get('class')=='android.view.View']
        if len(matching)>=2:click(node_point(matching[-1]));return
        scroll_once()
    raise AssertionError('Missing native Ball theme selector')
def rename_project():
    tap('Project menu');tap('Rename project')
    item=next(n for n in nodes() if n.get('class','').endswith('EditText'))
    x1,y1,x2,y2=map(int,re.findall(r'\d+',item.get('bounds','')))
    click(((x1+x2)//2,(y1+y2)//2))
    adb('shell','input','keyevent','123')
    adb('shell','input','keyevent',*(['67']*60))
    adb('shell','input','text','PBStartupUpgrade')
    # Dismiss only the keyboard, leaving dialog open.
    adb('shell','input','keyevent','4');time.sleep(.7)
    tap('Save');time.sleep(2)
def settings_baseline(off=False):
    cap.wait_for_editor();rename_project();tap('Project menu');assert any('PBStartupUpgrade' in n.get('text','') for n in nodes()),'Baseline project rename did not save';scroll_tap('Appearance')
    if off:
        if checkbox('Show startup intro'):scroll_tap('Show startup intro')
    else:
        open_ball_selector();tap('Ultra Ball')
    if checkbox('Play opening sound'):scroll_tap('Play opening sound')
    close_dialog();time.sleep(1)
def verify_project():
    rows=wait_home()
    assert any('PBStartupUpgrade' in n.get('text','') for n in rows),'Existing saved project name lost after replacement APK'
def verify_no_sound():
    assert all('gesture playback started' not in logs(tag) for tag in (TAG,'PBStartupGroudon','PBStartupSnorlax')),'Muted/off/skip launch unexpectedly started native sound'
def baseline_install():
    adb('install','-r',str(baseline));launch()
def candidate_install(record=False):
    adb('install','-r',str(candidate));adb('logcat','-c')
    rec=start_record('startup-upgrade') if record else None
    launch();return rec
def start_record(name):
    remote='/sdcard/'+name+'.mp4';adb('shell','rm','-f',remote)
    p=subprocess.Popen(['adb','shell','screenrecord','--size','540x1200','--bit-rate','4500000','--time-limit','60',remote],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    time.sleep(.65);return p,remote
def stop_record(record,name):
    p,remote=record
    try:adb('shell','pkill','-2','screenrecord')
    except subprocess.CalledProcessError:pass
    try:p.wait(timeout=15)
    except subprocess.TimeoutExpired:p.terminate();p.wait(timeout=5)
    dest=out/(name+'.mp4');adb('pull',remote,str(dest));assert dest.stat().st_size>10000
    return dest
def rgb_frames(path):
    # All stored video frames are inspected; downscale solely for a robust
    # distinctive map-toolbar colour count in the exact same screen region.
    proc=subprocess.Popen(['ffmpeg','-v','error','-i',str(path),'-vf','scale=270:600','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
    size=270*600*3
    try:
        while True:
            b=proc.stdout.read(size)
            if not b:break
            assert len(b)==size
            yield b
    finally:
        proc.stdout.close();assert proc.wait(timeout=20)==0
def lime_ratio(frame):
    # Map toolbar contains a substantial green accent in the top-right
    # Export button; the clamshell palettes and Android splash do not.
    count=total=0
    for y in range(15,65):
        for x in range(155,253):
            i=(y*270+x)*3;r,g,b=frame[i:i+3];total+=1
            if g>=65 and g-r>=12 and g-b>=25:count+=1
    return count/total
def shell_ratio(frame,theme='classic'):
    # Positive confirmation of the classic red upper panel and white lower
    # panel (excluding system bars and the centre latch).
    red=white=total=0
    for y in range(80,260,4):
        for x in range(20,250,4):
            i=(y*270+x)*3;r,g,b=frame[i:i+3];total+=1
            if theme=='classic' and r>105 and r-g>35 and r-b>20:red+=1
            if theme=='ultra' and max(r,g,b)<115 and abs(r-g)<34 and abs(g-b)<34:red+=1
            i=((y+290)*270+x)*3;r,g,b=frame[i:i+3]
            if min(r,g,b)>155 and max(r,g,b)-min(r,g,b)<45:white+=1
    return red/total,white/total
def analyse_video(video,positive,theme="classic"):
    scores=[lime_ratio(f) for f in rgb_frames(video)]
    shell=[shell_ratio(f,theme) for f in rgb_frames(video)]
    good=next(rgb_frames(positive));reference=lime_ratio(good)
    assert reference>.035,('Map positive control has no recognised export colour',reference)
    assert len(scores)>=4 and any(r>.3 and w>.3 for r,w in shell),('Cold-launch clip missed clamshell',len(scores),max((r for r,w in shell),default=0),max((w for r,w in shell),default=0),max((min(r,w) for r,w in shell),default=0))
    assert max(scores)<reference*.65,('Editor coloured toolbar appeared before latch',max(scores),reference)
    print('PASS native cold-launch frames',len(scores),'max pre-latch toolbar',max(scores),'map positive',reference,flush=True)
    return dict(frames=len(scores),pre_latch_max=max(scores),map_positive=reference)
def media_capture_start():
    try:
        f=(out/'startup-native-host.pcm').open('wb')
        p=subprocess.Popen(['parec','--device=pbqa.monitor','--format=s16le','--rate=48000','--channels=1','--raw'],stdout=f,stderr=subprocess.DEVNULL)
        return p,f
    except OSError:return None
def media_capture_end(item):
    if item is None:return dict(captured=False)
    p,f=item;p.terminate()
    try:p.wait(timeout=10)
    except subprocess.TimeoutExpired:p.kill();p.wait()
    f.close();data=(out/'startup-native-host.pcm').read_bytes()
    samples=array.array('h');samples.frombytes(data[:len(data)//2*2]);peak=max(map(abs,samples),default=0)
    expected=array.array('h');expected.frombytes((root/'dist/assets/startup-release.pcm').read_bytes())
    # Compare the complete RMS envelope at 2ms resolution; a tap/system
    # notification is not considered proof of the original SFX by peak alone.
    def envelope(values):
        return [math.sqrt(sum(q*q for q in values[i:i+96])/96) for i in range(0,len(values)-95,96)]
    a=envelope(expected);b=envelope(samples);norm=math.sqrt(sum(x*x for x in a));best=0.
    for i in range(max(0,len(b)-len(a)+1)):
        part=b[i:i+len(a)];den=norm*math.sqrt(sum(x*x for x in part))
        if den:best=max(best,sum(x*y for x,y in zip(a,part))/den)
    print('Host audio monitor peak',peak,'frames',len(samples),'envelope correlation',best,flush=True)
    return dict(captured=peak>10 and best>=.85,peak=peak,frames=len(samples),envelopeCorrelation=best)
def main():
    out.mkdir(parents=True,exist_ok=True);adb('shell','wm','dismiss-keyguard');adb('shell','input','keyevent','82')
    # First verify actual candidate cold launch/audio before longer update fixtures.
    adb('install','-r',str(candidate))
    # Clear only this test emulator's application, not any user data.
    adb('shell','pm','clear',package);adb('logcat','-c')
    try:adb('shell','cmd','media_session','volume','--stream','3','--set','10')
    except subprocess.CalledProcessError:pass
    record=start_record('startup-cold')
    launch();p=wait_intro();time.sleep(2);video=stop_record(record,'startup-cold');cap.capture('regression-fresh-latch');verify_no_sound()
    host=media_capture_start();time.sleep(.35);click(p);time.sleep(1.5);audio=media_capture_end(host)
    receipt,match=wait_playback_receipt(TAG,18240);(out/'startup-native-audio-log.txt').write_text(receipt)
    assert receipt.count('gesture playback started')==1,receipt
    assert match and int(match.group(1))>=18240,receipt
    print('PASS native Android AudioTrack playback-head frames',match.group(1),flush=True)
    cap.wait_for_editor();cap.capture('regression-map-positive');metrics=analyse_video(video,out/'regression-map-positive.png')
    receipt=dict(frameAudit=metrics,audioHeadFrames=int(match.group(1)),hostAudio=audio)
    (out/'startup-regression-receipt.json').write_text(json.dumps(receipt,indent=2))
    print('PASS fresh native first-frame/no-map-flash and actual media playback',flush=True)
    # Select the new theme via the actual native settings, not an injected
    # localStorage shortcut. Check the distinct PCM playback head.
    ordinary_settings();open_ball_selector();scroll_tap('Groudon');close_dialog()
    adb('logcat','-c');launch();p=wait_intro();cap.capture('regression-groudon-latch');verify_no_sound()
    click(p);growl,match=wait_playback_receipt('PBStartupGroudon',83817)
    (out/'startup-native-groudon-log.txt').write_text(growl)
    assert growl.count('gesture playback started')==1,growl
    assert match and int(match.group(1))>=83817,growl
    assert 'gesture playback started' not in logs(),'Ball audio played instead of Groudon'
    receipt['groudonAudioHeadFrames']=int(match.group(1));cap.wait_for_editor()
    print('PASS native Groudon AudioTrack frames',match.group(1),flush=True)
    # Select Snorlax using the actual native settings. The distinct native yawn
    # must only play after its accessible mouth latch, never on startup or skip.
    ordinary_settings();open_ball_selector();scroll_tap('Snorlax');close_dialog()
    adb('logcat','-c');launch();p=wait_intro('Wake Snorlax and open PokéBacon Studio');cap.capture('regression-snorlax-latch');verify_no_sound()
    click(p);yawn,match=wait_playback_receipt('PBStartupSnorlax',46080)
    (out/'startup-native-snorlax-log.txt').write_text(yawn)
    assert yawn.count('gesture playback started')==1,yawn
    assert match and int(match.group(1))>=46080,yawn
    assert 'gesture playback started' not in logs() and 'gesture playback started' not in logs('PBStartupGroudon'),'Other launcher audio played instead of Snorlax'
    receipt['snorlaxAudioHeadFrames']=int(match.group(1));cap.wait_for_editor()
    print('PASS native Snorlax Yawn AudioTrack frames',match.group(1),flush=True)
    adb('uninstall',package)
    # First exercise actual ordinary APK replacement, retaining IndexedDB and localStorage.
    baseline_install();settings_baseline();rec=candidate_install(record=True);p=wait_intro();time.sleep(2);upgrade_video=stop_record(rec,'startup-upgrade');cap.capture('regression-upgraded-ultra');click(p)
    verify_project();verify_no_sound();ordinary_settings()
    checkbox('Show startup intro',True);assert any(any(k in n.get('text','') for k in ('Ball theme Ultra Ball','Launcher theme Ultra Ball')) for n in nodes()),'Legacy chosen theme not retained';checkbox('Play opening sound',False);close_dialog()
    print('PASS baseline 4.90.0 → candidate APK update, project/Ultra/mute retained',flush=True)
    # Explicit opt-out is a separate baseline fixture, not a forced new default.
    adb('uninstall',package);baseline_install();settings_baseline(off=True);candidate_install();verify_project()
    assert control(nodes(),'Open PokéBacon Studio') is None;verify_no_sound();ordinary_settings();checkbox('Show startup intro',False);checkbox('Play opening sound',False);close_dialog()
    print('PASS explicit prior opt-out retained through APK update',flush=True)

    receipt.update(upgradedFrameAudit=analyse_video(upgrade_video,out/'regression-map-positive.png','ultra'),ordinaryUpgrade=True,explicitOffUpgrade=True)
    (out/'startup-regression-receipt.json').write_text(json.dumps(receipt,indent=2))
    print('PASS ordinary APK upgrade and cold-launch frame/audio regression',flush=True)
if __name__=='__main__':
    try:main()
    except Exception:
        out.mkdir(parents=True,exist_ok=True)
        try:cap.capture('startup-regression-failure');(out/'startup-regression-failure-logcat.txt').write_bytes(adb('logcat','-d','-t','4000'))
        except Exception:pass
        raise
