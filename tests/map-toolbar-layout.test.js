import test from 'node:test';import assert from 'node:assert/strict';
import {normaliseToolbarLayout,fitToolbar,fitToolbarPopup,toolbarFreeRects,railActivation,toolbarLayoutPreferences,saveToolbarLayout,DEFAULT_TOOLBAR_LAYOUT,resizedToolbarPreference,toolbarCanvasInsets} from '../dist/toolbar-ui.js';
const bounds={left:8,top:8,right:404,bottom:792};
const box=(left,top,right,bottom)=>({left,top,right,bottom});
const intersect=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const rect=r=>box(r.x,r.y,r.x+r.width,r.y+r.height);
test('first activation selects only; repeated selected menu toggles without replacing current subtool',()=>{
 assert.deepEqual(railActivation({id:'stamp',selected:'brush',last:'brush',hasMenu:true,open:false}),{select:true,open:false,last:'stamp'});
 assert.deepEqual(railActivation({id:'brush',selected:'brush',last:null,hasMenu:true,open:false}),{select:false,open:false,last:'brush'});
 assert.deepEqual(railActivation({id:'brush',selected:'brush',last:'brush',hasMenu:true,open:false}),{select:false,open:true,last:'brush'});
 assert.deepEqual(railActivation({id:'brush',selected:'brush',last:'brush',hasMenu:true,open:true}),{select:false,open:false,last:'brush'});
 assert.equal(railActivation({id:'move',selected:'move',last:'move',hasMenu:false,open:true}).select,true);
});
test('left rail avoids bottom sheet, Ground picker, zoom and top controls rather than hiding them',()=>{
 const blocks=[box(0,0,420,56),box(0,390,420,800),box(8,342,88,378),box(280,342,404,378)];
 const rail=fitToolbar(bounds,blocks,DEFAULT_TOOLBAR_LAYOUT);assert(rail);assert.equal(rail.orientation,'vertical');
 for(const b of blocks)assert(!intersect(rect(rail),b));assert(rail.y>=62);assert(rail.y+rail.height<=336);assert(rail.length<DEFAULT_TOOLBAR_LAYOUT.length);
});
test('all dock edges, float, rotation and oversized length are clamped without altering desired position preferences',()=>{
 const blocks=[box(0,0,450,56),box(0,685,450,820),box(8,640,120,680)];
 for(const edge of ['left','right','top','bottom','float'])for(const orientation of ['vertical','horizontal']){
  const pref={edge,orientation,length:900,x:99,y:-20},r=fitToolbar(bounds,blocks,pref);assert(r,edge);
  for(const b of blocks)assert(!intersect(rect(r),b),edge);assert(r.x>=bounds.left&&r.y>=bounds.top&&r.x+r.width<=bounds.right&&r.y+r.height<=bounds.bottom);
 }
 assert.equal(normaliseToolbarLayout({edge:'bad',orientation:'bad',length:1,x:NaN,y:99}).length,100);
 assert.deepEqual(normaliseToolbarLayout(null),DEFAULT_TOOLBAR_LAYOUT);
 const old=toolbarLayoutPreferences();saveToolbarLayout({edge:'right',orientation:'horizontal',length:888,x:.8,y:.7});fitToolbar(bounds,blocks,toolbarLayoutPreferences());assert.equal(toolbarLayoutPreferences().length,888);saveToolbarLayout(old);
});
test('narrow landscape safe alternative orientation restores preferred when room returns; fully blocked area hides',()=>{
 const short=box(0,0,280,84),r=fitToolbar(short,[],{edge:'left',orientation:'vertical',length:300});assert.equal(r.orientation,'horizontal');assert.equal(r.width,280);
 assert.equal(fitToolbar(bounds,[box(0,0,500,900)],DEFAULT_TOOLBAR_LAYOUT),null);
 assert.equal(fitToolbar(bounds,[],DEFAULT_TOOLBAR_LAYOUT).orientation,'vertical');
});
test('submenu is placed in measured free area without covering rail, panel or picker',()=>{
 const rail=box(8,58,70,318),obstacles=[rail,box(0,360,412,800),box(8,322,94,357),box(0,0,412,50)];
 const p=fitToolbarPopup(bounds,obstacles,rail,{width:240,height:280});assert(p);for(const b of obstacles)assert(!intersect(rect(p),b));assert(p.x+p.width<=bounds.right&&p.y+p.height<=bounds.bottom);
 const free=toolbarFreeRects(bounds,obstacles);for(const r of free)for(const b of obstacles)assert(!intersect(r,b));
});

test('resize from actual fitted length and preserve preferences, including reversed docking',()=>{
 const p={edge:'right',orientation:'horizontal',length:700,x:.4,y:.2};
 assert.equal(resizedToolbarPreference(p,{orientation:'horizontal',length:200},-40,0).length,240);
 assert.equal(resizedToolbarPreference({...p,edge:'top'},{orientation:'horizontal',length:200},40,0).length,240);
 assert.equal(resizedToolbarPreference({...p,edge:'bottom'},{orientation:'vertical',length:260},0,-80).length,340);
 assert.equal(p.length,700);
});
test('fit accounts for rotated/docked edge without reserving an entire map for floating rail',()=>{
 const v=box(0,0,400,800),base={left:0,right:0,top:50,bottom:200};
 assert.equal(toolbarCanvasInsets(v,box(8,60,70,400),'left',base).left,70);
 assert.equal(toolbarCanvasInsets(v,box(332,60,394,400),'right',base).right,68);
 assert.equal(toolbarCanvasInsets(v,box(8,56,250,118),'top',base).top,118);
 assert.equal(toolbarCanvasInsets(v,box(8,530,250,592),'bottom',base).bottom,270);
 assert.deepEqual(toolbarCanvasInsets(v,box(150,150,212,450),'float',base),base);
});
