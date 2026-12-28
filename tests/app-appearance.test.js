import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const js=fs.readFileSync('dist/app-appearance.js','utf8'),css=fs.readFileSync('dist/shell.css','utf8');
function boot({stored=null,dark=false,native=null,storageBroken=false}={}){
 const meta={},root={dataset:{}},events={},mediaListeners={},calls=[],media={matches:dark,addEventListener:(k,f)=>mediaListeners[k]=f};
 const storage={getItem(){if(storageBroken)throw Error('storage');return stored;},setItem(k,v){if(storageBroken)throw Error('storage');stored=v;}};
 const window={localStorage:storage,matchMedia:()=>media,dispatchEvent:e=>calls.push(e.detail),addEventListener:(k,f)=>events[k]=f};
 if(native)window.NativeBridge={getSystemTheme:()=>native,setAppTheme:v=>calls.push('native:'+v)};
 vm.runInNewContext(js,{window,document:{documentElement:root,querySelector:()=>meta},CustomEvent:class{constructor(n,v){this.detail=v.detail;}}});
 return {api:window.PBAppAppearance,root,meta,media,events,mediaListeners,calls,stored:()=>stored,native:v=>{native=v}};
}
test('System default follows live device theme; explicit choices persist and ignore OS changes',()=>{
 let x=boot({dark:true});assert.equal(x.api.choice,'system');assert.equal(x.root.dataset.pbTheme,'dark');assert.equal(x.meta.content,'#17181c');
 x.api.setChoice('light');assert.equal(x.root.dataset.pbTheme,'light');assert.equal(x.stored(),'light');x.media.matches=true;x.mediaListeners.change();assert.equal(x.api.resolved,'light');
 x=boot({stored:x.stored(),dark:true});assert.equal(x.api.resolved,'light');x.api.setChoice('system');assert.equal(x.api.resolved,'dark');x.media.matches=false;x.mediaListeners.change();assert.equal(x.api.resolved,'light');
 assert.throws(()=>x.api.setChoice('invalid'),/Choose System/);
});
test('Android native system value takes priority over WebView CSS; explicit setting still works',()=>{
 const x=boot({dark:false,native:'dark'});assert.equal(x.api.resolved,'dark');assert.ok(x.calls.includes('native:dark'));x.native('light');x.api.refresh();assert.equal(x.api.resolved,'light');x.api.setChoice('dark');x.native('light');x.api.refresh();assert.equal(x.api.resolved,'dark');
});
test('Invalid or unavailable localStorage falls back without preventing the editor from opening',()=>{
 for(const x of [boot({stored:'invalid',dark:false}),boot({storageBroken:true,dark:true})]){assert.equal(x.api.choice,'system');x.api.setChoice('light');assert.equal(x.api.resolved,'light');}
});
const lum=hex=>{const x=hex.replace('#','');const s=[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return s[0]*.2126+s[1]*.7152+s[2]*.0722;};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
test('Light palette meets WCAG AA contrast for normal text, muted labels, primary and warning controls',()=>{
 const body=css.match(/:root\[data-pb-theme="light"\]\{([^}]+)\}/)[1];
 const cols=Object.fromEntries([...body.matchAll(/--([\w-]+):(#(?:[\da-f]{6}|[\da-f]{3}));?/gi)].map(([_,k,v])=>[k,v.length===4?'#'+[...v.slice(1)].map(c=>c+c).join(''):v]));
 for(const [a,b] of [['ink','surface'],['ink','bg'],['muted','surface'],['muted','surface-2'],['accent-ink','accent'],['accent','surface'],['danger','danger-bg'],['warn','warn-bg'],['info','surface']])assert.ok(contrast(cols[a],cols[b])>=4.5, a+'/'+b+' '+contrast(cols[a],cols[b]));
 const html=fs.readFileSync('dist/index.html','utf8'),sw=fs.readFileSync('dist/sw.js','utf8');
 assert.ok(html.indexOf('app-appearance.js')<html.indexOf('style.css'));assert.ok(sw.includes("'./app-appearance.js'"));
});
