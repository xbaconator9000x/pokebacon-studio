"""Synthetic browser integration: exact index/CSS + real app tool-rail functions
and module. Uses placeholder map and no ROM, artwork, user data or network.
Run: python scripts/test-map-toolbar-mobile.py --studio . --output /tmp/toolbar-proof
"""
import argparse, contextlib, http.server, json, os, re, threading, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

def fixture(studio, dest):
    dist=studio/'dist'
    html=(dist/'index.html').read_text()
    html=re.sub(r'<script\b[^>]*>.*?</script>', '', html, flags=re.S|re.I)
    html=html.replace(' inert aria-busy="true"','')
    html=html.replace('</body>','<script type="module" src="fixture.mjs"></script></body>')
    # Copy exact CSS and the actual toolbar module; the host app handler is
    # extracted verbatim below, only unrelated map engine calls are stubbed.
    for f in dist.glob('*.css'):shutil.copy2(f,dest/f.name)
    shutil.copy2(dist/'toolbar-ui.js',dest/'toolbar-ui.js')
    (dest/'index.html').write_text(html)
    src=(dist/'app.js').read_text()
    info=src[src.index('const toolInfo = {'):src.index('const m = () =>',src.index('const toolInfo = {'))]
    begin=src.index('let subtoolsOpen=false');end=src.index("renderToolButtons();\n$$('[data-panel]')",begin)+len('renderToolButtons();')
    body=src[begin:end]
    stubs=r"""
import {toolbarOrder,toolbarEditor,installToolbarGestures,installToolbarLayout,railActivation,SUBTOOLS} from './toolbar-ui.js';
const $=s=>document.querySelector(s),$$=(s,p=document)=>[...p.querySelectorAll(s)];
const canvas=$('#canvas'),pointers=new Map(),phone=()=>matchMedia('(max-width:700px), (max-height:540px) and (max-width:1000px)').matches;
const BRUSH_TOOLS=new Set(['terrain','texture','tree','wall','wallbox','room','ledge']);
const icon=id=>'<svg><use href="#i-'+id+'"/></svg>';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;');
let view='map',activeTool='brush',activeLayer='ground',activePanel='tiles',toolSignature='',paintCount=0;
const toolbox={state:{},defaultBrush:()=>setTool('terrain')},eventsUI={open(){}},sceneUI={open(){}},authorTools={open(){}},world={open(){},startPlay(){}},fieldTools={open(){}},mapCrop={begin(){}},mapLinks={begin(){}},builder={state:{treeIds:['synthetic']},trees:()=>[]};
function activateTool(id){setTool(id==='brushes'?'terrain':id);}
function setTool(id){activeTool=id;renderToolButtons();}
function setView(v){view=v;renderToolButtons();}
function setPanel(id,open){activePanel=id;$('#panel').classList.toggle('closed',!open);$('#panel').dataset.current=id;requestAnimationFrame(()=>railLayout?.refresh());}
function fit(){}function openWorkspace(){}function cancelGesture(){pointers.clear();}function installViewportMenus(){}
function modal(title,body,submit,button='Save'){let d=$('#dialog');d.innerHTML='<form method="dialog"><h3>'+title+'</h3><div>'+body+'</div><button type="submit">'+button+'</button></form>';d.querySelector('form').onsubmit=e=>{e.preventDefault();submit?.();d.close();};if(!d.open)d.showModal();}
$('#loading').hidden=true;$('#projectTitle').textContent='Synthetic map';$('#saveState').textContent='Saved';$('#mapTitle').textContent='Practice map';$('#panelContent').innerHTML='<label>Ground tiles<select><option>Practice tiles</option></select></label><p>Map inspector / Ground</p>';$('#panel').classList.add('sheet-half');
new ResizeObserver(()=>$('.workbench').style.setProperty('--sheet-h',$('#panel').offsetHeight+'px')).observe($('#panel'));
const ctx=canvas.getContext('2d');canvas.width=480;canvas.height=420;ctx.fillStyle='#829b69';ctx.fillRect(0,0,480,420);ctx.strokeStyle='#728657';for(let i=0;i<480;i+=16){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,420);ctx.stroke();}for(let i=0;i<420;i+=16){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(480,i);ctx.stroke();}
canvas.addEventListener('pointerdown',()=>paintCount++);
"""
    after=r"""
window.fixture={get paintCount(){return paintCount;},get activeTool(){return activeTool;},get selected(){return railSelected;},setTool,closeSubtools,setPanel:(open,kind='half')=>{$('#panel').classList.toggle('sheet-full',kind==='full');$('#panel').classList.toggle('sheet-half',kind!=='full');setPanel('tiles',open);},get optionsOpen(){return !$('#toolSubtools').hidden;},refresh:()=>railLayout.refresh()};
"""
    (dest/'fixture.mjs').write_text(stubs+info+body+after)

def box(page,sel):
    return page.locator(sel).bounding_box()
def disjoint(a,b):
    return a['x']+a['width']<=b['x']+.6 or b['x']+b['width']<=a['x']+.6 or a['y']+a['height']<=b['y']+.6 or b['y']+b['height']<=a['y']+.6
def settle(page):page.wait_for_timeout(100)
def assert_clear(page):
    rail=page.locator('.toolrow')
    if rail.evaluate("(el)=>el.dataset.railUnavailable==='true'||getComputedStyle(el).display==='none'"):return
    a=rail.bounding_box()
    for sel in ['#panel','.mapbar','.contextbar','.zoom-controls','#playDock','#panelReveal']:
        loc=page.locator(sel)
        if loc.is_visible():
            b=loc.bounding_box()
            if b:assert disjoint(a,b),(sel,a,b)
    vp=page.evaluate("({w:visualViewport.width,h:visualViewport.height,x:visualViewport.offsetLeft,y:visualViewport.offsetTop})")
    assert a['x']>=vp['x'] and a['y']>=vp['y'] and a['x']+a['width']<=vp['x']+vp['w']+.5 and a['y']+a['height']<=vp['y']+vp['h']+.5,a

def touch(cdp,x,y,kind):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--studio',type=Path,default=Path.cwd());ap.add_argument('--output',type=Path,required=True);ap.add_argument('--chromium',default='/usr/bin/chromium');args=ap.parse_args()
    out=args.output.resolve();out.mkdir(parents=True,exist_ok=True);site=out/'fixture';site.mkdir(exist_ok=True);fixture(args.studio.resolve(),site)
    handler=lambda *a,**kw:http.server.SimpleHTTPRequestHandler(*a, directory=str(site),**kw)
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
        with sync_playwright() as w:
            browser=w.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True)
            ctx=browser.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=1);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url);page.wait_for_function('window.fixture');settle(page);assert_clear(page)
            page.screenshot(path=str(out/'toolbar-portrait-4.83.2-draft.png'))
            stamp=page.locator('[data-tool="stamp"]');stamp.tap();assert page.evaluate('fixture.activeTool')=='stamp' and not page.evaluate('fixture.optionsOpen')
            stamp.tap();assert page.evaluate('fixture.optionsOpen');page.locator('.subtools-dismiss').tap();assert not page.evaluate('fixture.optionsOpen')
            brush=page.locator('[data-tool="brush"]');b=brush.bounding_box();cdp=ctx.new_cdp_session(page);touch(cdp,b['x']+b['width']/2,b['y']+b['height']/2,'touchStart');page.wait_for_timeout(540);assert page.evaluate('fixture.optionsOpen');touch(cdp,0,0,'touchEnd');settle(page);assert page.evaluate('fixture.optionsOpen')
            pop=page.locator('#toolSubtools');assert disjoint(pop.bounding_box(),box(page,'#panel')) and disjoint(pop.bounding_box(),box(page,'.contextbar'))
            assert page.evaluate("[...document.querySelectorAll('#tools button span')].every(s=>s.scrollWidth<=s.clientWidth+1)")
            page.screenshot(path=str(out/'toolbar-longpress-4.83.2-draft.png'))
            # First map touch only dismisses an open submenu; next touch is normal painting.
            x=370;y=300
            page.touchscreen.tap(x,y);assert not page.evaluate('fixture.optionsOpen') and page.evaluate('fixture.paintCount')==0
            page.touchscreen.tap(x,y);assert page.evaluate('fixture.paintCount')==1
            # Moving before hold cancels; no submenu or map paint.
            b=brush.bounding_box();touch(cdp,b['x']+b['width']/2,b['y']+b['height']/2,'touchStart');touch(cdp,b['x']+b['width']/2,b['y']+b['height']/2-70,'touchMove');page.wait_for_timeout(550);touch(cdp,0,0,'touchEnd');assert not page.evaluate('fixture.optionsOpen') and page.evaluate('fixture.paintCount')==1
            # Handle settings rotate/dock, length, reload persistence.
            page.locator('#toolbarHandle').tap();page.locator('#toolbarOrientation').select_option('horizontal');page.locator('#toolbarEdge').select_option('top');page.locator('#toolbarLength').fill('520');page.locator('#dialog button[type=submit]').tap();settle(page);assert page.locator('.toolrow').get_attribute('data-orientation')=='horizontal';assert_clear(page)
            page.reload();page.wait_for_function('window.fixture');settle(page);assert page.locator('.toolrow').get_attribute('data-orientation')=='horizontal';assert_clear(page);assert page.evaluate("[...document.querySelectorAll('#tools button span')].every(s=>s.scrollWidth<=s.clientWidth+1)");page.screenshot(path=str(out/'toolbar-rotated-docked-4.83.2-draft.png'))
            pref=page.evaluate("JSON.parse(localStorage.getItem('pokebacon-toolbar-layout-v1'))");assert pref['edge']=='top' and pref['length']==520
            # Resize via end grip; the exact chosen length persists.
            grip=box(page,'#toolbarResize');gx=grip['x']+grip['width']/2;gy=grip['y']+grip['height']/2
            old_len=page.evaluate("JSON.parse(localStorage.getItem('pokebacon-toolbar-layout-v1')).length")
            cdp=ctx.new_cdp_session(page);touch(cdp,gx,gy,'touchStart');touch(cdp,gx-40,gy,'touchMove');touch(cdp,0,0,'touchEnd');settle(page);assert page.evaluate("JSON.parse(localStorage.getItem('pokebacon-toolbar-layout-v1')).length")<old_len;assert_clear(page)
            # Drag handle sets float, persists and doesn't paint.
            b=box(page,'#toolbarHandle');x=b['x']+b['width']/2;y=b['y']+b['height']/2;touch(cdp,x,y,'touchStart');touch(cdp,x+30,y+70,'touchMove');touch(cdp,0,0,'touchEnd');settle(page);assert page.evaluate("JSON.parse(localStorage.getItem('pokebacon-toolbar-layout-v1')).edge")=='float';assert page.evaluate('fixture.paintCount')==0;assert_clear(page)
            # Portrait with reduced visual height (keyboard analogue), half/full sheet, landscape and restoration.
            for size in [{'width':412,'height':420},{'width':915,'height':412},{'width':412,'height':915}]:
                page.set_viewport_size(size);settle(page);assert_clear(page)
            page.evaluate("fixture.setPanel(true,'full')");settle(page);assert_clear(page);page.evaluate("fixture.setPanel(false)");settle(page);assert_clear(page)
            page.screenshot(path=str(out/'toolbar-rotated-4.83.2-draft.png'));assert not errors,errors;ctx.close()
            desktop=browser.new_context(viewport={'width':1280,'height':800},device_scale_factor=1);q=desktop.new_page();q.goto(url);q.wait_for_function('window.fixture');settle(q);assert_clear(q)
            q.locator('[data-tool=stamp]').hover();q.wait_for_timeout(750);assert not q.evaluate('fixture.optionsOpen')
            q.locator('[data-tool=stamp]').click();assert not q.evaluate('fixture.optionsOpen')
            q.mouse.move(400,220);q.locator('[data-tool=stamp]').hover();q.wait_for_timeout(750);assert q.evaluate('fixture.optionsOpen')
            q.keyboard.press('Escape');assert not q.evaluate('fixture.optionsOpen')
            q.locator('[data-tool=stamp]').focus();q.keyboard.press('ArrowDown');assert q.evaluate('fixture.optionsOpen') and q.evaluate("document.activeElement.hasAttribute('data-subtool')")
            q.keyboard.press('Escape');assert q.evaluate("document.activeElement.dataset.tool")== 'stamp'
            q.screenshot(path=str(out/'toolbar-desktop-4.83.2-draft.png'));browser.close()
        server.shutdown()
    print('PASS: actual rail integration in synthetic exact markup: phone tap/repeat/hold/cancel/dismiss/no paint; settings rotation/drag/reload/viewport/sheet clamps; desktop hover/keyboard.')

if __name__=='__main__':main()
