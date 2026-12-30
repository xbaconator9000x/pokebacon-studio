import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seamPlacement,directNeighbours,neighbourAt,neighbourCamera,joinedBounds,MAX_LINK_NEIGHBOURS} from '../dist/linked-map-preview.js';
const a={id:'a',name:'A',width:10,height:8},b={id:'b',name:'B',width:6,height:4};
const opts={spatialSeam:l=>!!l.seam,settings:l=>l.seam};
const l=(direction,offset=0,from={mapId:'a',x:1,y:0},to={mapId:'b',x:1,y:3},other={})=>({from,to,seam:{direction,offset},twoWay:true,...other});
test('all four exact cardinal offsets, negative offsets, unequal dimensions and no overlap',()=>{
 assert.deepEqual(seamPlacement(a,b,'north',2),{x:2,y:-4,width:6,height:4,start:2,end:8});
 assert.deepEqual(seamPlacement(a,b,'south',-2),{x:-2,y:8,width:6,height:4,start:0,end:4});
 assert.deepEqual(seamPlacement(a,b,'east',3),{x:10,y:3,width:6,height:4,start:3,end:7});
 assert.deepEqual(seamPlacement(a,b,'west',-1),{x:-6,y:-1,width:6,height:4,start:0,end:3});
 assert.equal(seamPlacement(a,b,'west',8),null);assert.equal(seamPlacement(a,b,'north',.5),null);
});
test('authored north seam inverse aligns with opposite map and preserves project',()=>{
 const link=l('north',2,{mapId:'a',x:3,y:0},{mapId:'b',x:1,y:3}),p={maps:[a,b],links:[link]},old=structuredClone(p);
 const [n]=directNeighbours(p,a,opts),[r]=directNeighbours(p,b,opts);
 assert.equal(n.x,2);assert.equal(n.y,-4);assert.equal(r.x,-2);assert.equal(r.y,4);
 assert.equal(neighbourAt([n],3,-1).mapId,'b');assert.equal(neighbourAt([n],3,0),null);
 assert.deepEqual(neighbourCamera({x:21,y:30,scale:2},n),{x:85,y:-98,scale:2});
 assert.deepEqual(joinedBounds(a,[n]),{x:0,y:-64,w:160,h:192});assert.deepEqual(p,old);
});
test('reject warp, runtime portal, inconsistent endpoint and one-way reverse',()=>{
 const valid=l('north',0),bad=l('north',2),p={maps:[a,b],links:[{...valid,seam:null,kind:'warp'},{...valid,runtime:{type:'portal'}},bad,{...valid,twoWay:false}]};
 assert.equal(directNeighbours(p,a,opts).length,1);assert.equal(directNeighbours(p,b,opts).length,0);
});
test('native direct exact metadata, not imported placeholders, disabled edges and source resize guard',()=>{
 const edge={direction:4,kind:'east',offset:1,target:'1.2'},m={...a,rom:{sourceId:'s',key:'1.1',originalWidth:10,originalHeight:8,connections:[edge,{...edge,direction:5,kind:'dive',target:'1.3'}]}},p={maps:[m],links:[]};
 let [n]=directNeighbours(p,m,opts);assert.equal(n.extentKnown,false);assert.equal(n.nativeReady,false);assert.equal(n.x,10);assert.equal(n.width,2);
 [n]=directNeighbours(p,m,{...opts,nativeInfo:()=>({width:6,height:4,label:'Route'})});assert.equal(n.nativeReady,true);assert.equal(n.extentKnown,true);assert.equal(n.label,'Route');assert.equal(n.width,6);
 assert.equal(directNeighbours(p,m,{...opts,nativeInfo:()=>{throw Error('invalid source');}})[0].nativeReady,false);
 assert.equal(directNeighbours(p,{...m,width:9},opts).length,0);
 assert.equal(directNeighbours(p,{...m,rom:{...m.rom,disabledConnections:[0]}},opts).length,0);
 assert.equal(directNeighbours({...p,maps:[m,{...b,rom:{sourceId:'s',key:'1.2'}}]},m,opts).length,0);
});
test('one direct neighbourhood is bounded, overlapping previews cannot be canvas-selected, no cycles',()=>{
 const maps=[a],links=[];for(let i=0;i<15;i++){const m={...b,id:'b'+i};maps.push(m);links.push(l('north',0,{mapId:'a',x:1,y:0},{mapId:m.id,x:1,y:3}));}
 const result=directNeighbours({maps,links},a,opts);assert.equal(result.length,MAX_LINK_NEIGHBOURS);assert(result.every(e=>e.ambiguous));assert.equal(neighbourAt(result,1,-1),null);assert.deepEqual(joinedBounds(a,result),{x:0,y:0,w:160,h:128});
});
test('production gesture dispatch checks the neighbour before beginning paint history and native import is explicit and atomic',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),start=app.slice(app.indexOf('function startGesture('),app.indexOf('function moveGesture(')),finish=app.slice(app.indexOf('function finishGesture('),app.indexOf('function releaseCapture(')),open=app.slice(app.indexOf('function openLinkedNeighbour('),app.indexOf('function renderLinkedMapPanel('));
 assert(start.indexOf("g.kind='linkedNeighbour'")>0);assert(start.indexOf("g.kind='linkedNeighbour'")<start.lastIndexOf('strokeBefore=captureEdit'));assert.match(finish,/if\(g.kind==='linkedNeighbour'\)\{if\(!g.moved\)/);assert.match(open,/modal\('Open linked ROM map'/);assert.match(open,/change\(\(\)=>\{project.assets=next.assets;project.romSources=next.romSources;project.nativeStory=next.nativeStory/);
});
