"""Actual mobile project menu, mocked GitHub responses; no APK download."""
import os, threading, http.server, functools, json
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(os.environ.get('PB_DIST',str(Path(__file__).resolve().parents[1]/'dist')))
overlay=Path(__file__).resolve().parents[1]/'dist'
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        key=path.split('?')[0].lstrip('/')
        if key in ('version-ui.js','update-check.js','sw.js'): return str(overlay/key)
        return super().translate_path(path)
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
root='https://github.com/xbaconator9000x/pokebacon-studio/releases'
installed=json.loads((overlay.parent/'package.json').read_text())['version']
parts=installed.split('.')
installed_tag='v'+installed
newer_tag='v'+'.'.join([parts[0],parts[1],str(int(parts[2])+1)])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ['PB_CHROMIUM'],args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':412,'height':915},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block')
    errors=[]; calls=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    url='https://api.github.com/repos/xbaconator9000x/pokebacon-studio/releases/latest'
    def payload(tag):
        return dict(published_at=('2026-12-28T05:00:00Z' if tag==installed_tag else '2026-12-29T05:00:00Z'),tag_name=tag,draft=False,prerelease=False,html_url=root+'/tag/'+tag,body='Test release notes <img src=x onerror=alert(1)>',assets=[dict(name='PokeBacon_Studio_'+tag+'.apk',state='uploaded',size=23000000,browser_download_url=root+'/download/'+tag+'/PokeBacon_Studio_'+tag+'.apk')])
    state={'tag':newer_tag,'offline':False}
    def handler(route):
        calls.append(route.request.url)
        if state['offline']: route.abort()
        else: route.fulfill(json=payload(installed_tag if '/tags/' in route.request.url else state['tag']),headers={'Access-Control-Allow-Origin':'*'})
    page.route(url,handler)
    page.route(url.rsplit('/',1)[0]+'/tags/'+installed_tag,handler)
    page.goto(f'http://127.0.0.1:{server.server_port}')
    page.locator('#workspaceProjects').wait_for(timeout=60000)
    # Home shell may already be displayed; use its actual project-menu control.
    page.locator('#workspaceProjects').click()
    button=page.get_by_role('button',name='Check for updates',exact=True)
    button.wait_for(timeout=60000)
    assert not calls
    button.click()
    page.get_by_text('Version '+newer_tag[1:]+' is available.',exact=True).wait_for()
    assert 'Installed version: '+installed+' · Release date: 2026-12-28' in page.locator('#updateCheckResult').inner_text()
    assert 'Latest release date: 2026-12-29' in page.locator('#updateCheckResult').inner_text()
    assert '21.9 MiB' in page.locator('#updateCheckResult').inner_text()
    assert page.get_by_role('link',name='Open official GitHub release').get_attribute('href')==root+'/tag/'+newer_tag
    page.get_by_text('Release notes',exact=True).click()
    assert page.locator('#updateCheckResult img').count()==0
    assert 'onerror' in page.locator('#updateCheckResult').inner_text()
    page.screenshot(path='/tmp/pb-r74-mobile.png')
    state['tag']=installed_tag;button.click()
    page.get_by_text('You are up to date (version '+installed+').',exact=True).wait_for()
    state['offline']=True;button.click()
    page.get_by_text('Could not check for updates. Check your connection and try again.',exact=True).wait_for()
    assert len(calls)==4,calls
    assert not errors,errors
    print('PASS: 412x915 actual Project menu, opt-in check, newer/stable, safe notes, correct official release URL, no update, offline; no requests before tap and no page errors')
    browser.close()
