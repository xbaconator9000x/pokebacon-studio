#!/usr/bin/env python3
"""Actual mobile Rules overlay regression. Uses only synthetic artwork; no private fixtures. The served app appends a read-only probe only for the test."""
import argparse,json,os,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
cli=argparse.ArgumentParser();cli.add_argument('--dist',type=Path,default=Path('dist'));cli.add_argument('--screens',type=Path);cli.add_argument('--chromium',default=os.getenv('MAP_STUDIO_CHROMIUM','/usr/bin/chromium'));args=cli.parse_args()
probe="""\nwindow.__coverageProbe=(points)=>{const map=m(),q=createMovementQuery(map),state=world.state,cover=typeof movementCoverForMap==='function'?movementCoverForMap(map,state.play?.openGates):null;const rows=points.map(([x,y])=>{const r=q(x,y),water=r.mode==='water'||r.behavior===16||waterAt(map,x,y),covered=cover&&!r.collision?cover(x,y,r):false;const visual=movementVisual(r,cover?{water,foregroundCovered:covered}:{water});return {x,y,color:visual.color,name:visual.name,covered,outline:!!cover&&!r.collision&&r.mode==='behind'&&!covered,rule:{mode:r.mode,collision:r.collision,elevation:r.elevation,behavior:r.behavior,behind:r.behind,layerType:r.layerType,nativeForeground:r.nativeForeground,renderLocked:r.renderLocked}};});return {rows,map:{movement:map.movement,layers:map.layers,rom:map.rom?.originalBlocks},cam:{...cam},overlay:state.overlay,opacity:state.overlayOpacity};};\n"""
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/app.js':
   body=(Path(self.directory,'app.js').read_text()+probe).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  else:super().do_GET()
def run(p,dist,name,points):
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(dist.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
 try:
  b=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless=True)
  c=b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort());page=c.new_page();page.set_default_timeout(60000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url);page.wait_for_function("document.querySelector('#loading').hidden && !!document.querySelector('#home')")
  title='Overlay alpha practice';fixture=page.evaluate("""async()=>{const {newProject}=await import('/model.js'),{setMovement}=await import('/world-model.js');const p=newProject('Overlay alpha practice'),m=p.maps[0],cv=document.createElement('canvas');cv.width=32;cv.height=16;const g=cv.getContext('2d');g.fillStyle='#e4bb55';g.fillRect(20,4,6,7);p.assets.push({id:'alpha-practice',name:'Synthetic alpha test',width:32,height:16,tileSize:16,data:cv.toDataURL('image/png'),category:'Imported'});m.background='#9ac782';m.width=12;m.height=8;for(const k of Object.keys(m.layers))m.layers[k]=Array(96).fill(null);m.objects=[];m.markers=[];const paint=(x,y,sx,role)=>m.layers.details[y*m.width+x]={a:'alpha-practice',sx,sy:0,size:16,renderRole:role,renderNativePriority:0};paint(4,4,0,'foreground');paint(5,4,16,'foreground');paint(6,4,16,'behind');paint(7,4,0,'foreground');setMovement(m,7,4,{mode:'behind',collision:0,elevation:3,behavior:0,overrideObjects:true});setMovement(m,8,4,{mode:'walk',collision:0,elevation:3,behavior:22,overrideObjects:true});setMovement(m,9,4,{mode:'block',collision:1,elevation:3,behavior:0,overrideObjects:true});return JSON.stringify(p)}""");page.locator('#projectInput').set_input_files({'name':'synthetic.pokebacon.json','mimeType':'application/json','buffer':fixture.encode()})
  page.wait_for_function("title=>document.querySelector('#projectTitle').textContent===title",arg=title);page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-busy')==='false'");initial=page.evaluate('pts=>window.__coverageProbe(pts)',points)
  page.locator('#moreMapTools').click();page.locator('[data-map-action="rules"]').click();page.locator('#toolboxRulesOverlay').check();page.locator('#movementOpacity').focus();page.locator('#movementOpacity').press('End');
  if page.locator('#closePanel').is_visible():page.locator('#closePanel').click()
  elif page.locator('#panelCollapse').is_visible():page.locator('#panelCollapse').click()
  if page.locator('#fitButton').is_visible():page.locator('#fitButton').click()
  page.wait_for_timeout(300)
  after=page.evaluate('pts=>window.__coverageProbe(pts)',points);assert after['overlay'] and after['opacity']==.9,after['opacity'];assert initial['map']==after['map'];assert [r['rule'] for r in initial['rows']]==[r['rule'] for r in after['rows']]
  # Actual overlay pixels at the centre, away from the explicit-intent outline.
  pixels=page.evaluate("""pts=>{const canvas=document.querySelector('#canvas'),ctx=canvas.getContext('2d'),scale=canvas.width/canvas.clientWidth,probe=window.__coverageProbe([]);return pts.map(([x,y])=>{const px=Math.floor((probe.cam.x+(x+.5)*16*probe.cam.scale)*scale),py=Math.floor((probe.cam.y+(y+.5)*16*probe.cam.scale)*scale),p=ctx.getImageData(px,py,1,1).data;return {x,y,hex:'#'+[...p].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('')};});}""",points)
  if args.screens:
   args.screens.mkdir(exist_ok=True,parents=True);page.wait_for_timeout(3500);page.screenshot(path=str(args.screens/(name+'-solid.png')))
  expected=['#23945f','#9858d4','#23945f','#23945f','#00a5b5','#d14d59'];assert [r['color']for r in after['rows']]==expected;assert after['rows'][3]['outline'];assert not after['rows'][0]['outline'];assert all(max(abs(int(pixel['hex'][i:i+2],16)-int(expect[i:i+2],16)) for i in (1,3,5))<=27 for pixel,expect in zip(pixels[:4],expected[:4])),pixels
  assert not errors,errors;b.close();return {'rows':after['rows'],'pixels':pixels,'map':after['map']}
 finally:server.shutdown()
points=[[4,4],[5,4],[6,4],[7,4],[8,4],[9,4]]
with sync_playwright() as p:
 current=run(p,args.dist,'current',points);print('CURRENT',json.dumps({'rows':current['rows'],'pixels':current['pixels']}));print('PASS actual mobile overlay with unchanged semantic map/priority/collision/elevation/behaviour')
