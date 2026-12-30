import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickSheetSelection,sourceSheetPage,sourceSheetChoices,revealPickedTile} from '../dist/asset-organizer.js';
const asset=(id,name,extra={})=>({id,name,width:1024,height:1024,tileSize:16,src:'/same.png',...extra});
const a=asset('ordinary','Grass'),b=asset('native-layer-hi','Map · Upper tiles',{rom:{sourceId:'exact',layer:1}}),c=asset('assembled','Picked object',{category:'Assembled object tiles',data:'data:image/png;base64,AA'});
const maps=[{id:'map1',name:'First map',layers:{ground:[{a:a.id}],details:[{a:b.id}]}},{id:'map2',name:'Second map',layers:{ground:[]}}];
test('cross-sheet Pick clears incompatible search/category and exposes exact hidden native layer',()=>{
 const settings=pickSheetSelection([a,b,c],{maps,activeMapId:'map1',selectedId:b.id,scope:'map',showParts:false,category:'Nature',query:'Grass'});
 assert.deepEqual(settings,{scope:'map',showParts:true,category:'all',query:'',listed:true});
 const result=sourceSheetChoices([a,b,c],{maps,activeMapId:'map1',selectedId:b.id,...settings});
 assert.equal(result.rows.find(r=>r.aliases.includes(b.id)).asset.id,b.id);
});
test('generated object tile outside project footprint is visible through scoped fallback',()=>{
 assert.deepEqual(pickSheetSelection([a,b,c],{maps,activeMapId:'map1',selectedId:c.id}),{scope:'all',showParts:false,category:'all',query:'',listed:true});
 assert.equal(pickSheetSelection([a,b],{maps,selectedId:'missing'}),null);
 assert.equal(pickSheetSelection([asset('preview','Preview',{preview:true})],{maps,selectedId:'preview'}).listed,false);
});
test('same image aliases use exact picked UID, not the first visually shared asset',()=>{
 const d=asset('shared-a','Shared'),e=asset('shared-b','Shared');
 const rows=sourceSheetChoices([d,e],{scope:'all',selectedId:e.id}).rows;
 assert.equal(rows.length,1);assert.deepEqual(rows[0].aliases,['shared-a','shared-b']);assert.equal(rows[0].asset.id,e.id);
});
test('paged list pins selected exact asset without expanding every preceding card',()=>{
 const rows=Array.from({length:100},(_,i)=>({asset:{id:'a'+i}}));
 assert.equal(sourceSheetPage(rows,24,'a98').length,25);
 assert.equal(sourceSheetPage(rows,24,'a98').at(-1).asset.id,'a98');
 assert.equal(sourceSheetPage(rows,24,'a3').length,24);
});
test('scrolls exact distant tile into palette and enclosing panel, not page or map',()=>{
 const panel={scrollLeft:0,scrollTop:0,clientWidth:300,clientHeight:220,scrollWidth:300,scrollHeight:2200,getBoundingClientRect(){return {left:0,top:60,width:300,height:220};}};
 const wrapper={scrollLeft:0,scrollTop:0,clientWidth:300,clientHeight:1500,scrollWidth:2048,scrollHeight:2048,getBoundingClientRect(){return {left:0,top:100-panel.scrollTop,width:300,height:1500};}};
 const canvas={width:1024,height:1024,getBoundingClientRect(){return {left:-wrapper.scrollLeft,top:100-panel.scrollTop-wrapper.scrollTop,width:2048,height:2048};}};
 const tile={sx:896,sy:848,cols:1,rows:1,tileSize:16};
 assert.equal(revealPickedTile(canvas,wrapper,panel,tile),true);
 let r=canvas.getBoundingClientRect(),x=r.left+2*(tile.sx+8),y=r.top+2*(tile.sy+8);
 assert(x>=0&&x<=300);assert(y>=60&&y<=280);
 assert(wrapper.scrollLeft>1000&&panel.scrollTop>100&&wrapper.scrollTop>0);
});
test('actual app Pick selection entry opens tiles panel without reselecting an asset or mutating map',()=>{
 const src=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 const entry=src.slice(src.indexOf('function choosePaintTile('),src.indexOf('async function openObjectPieces(',src.indexOf('function choosePaintTile(')));
 const fake=Function('a','pickSheetSelection',`let brush={assetId:'other'},tileBrush=null,selectedPrefab='prefab',activeLayer='ground',firstCorner={x:0,y:0},selectingArea=true,tileLibraryMode='ready',sourceSheetScope='map',sourceSheetParts=false,categoryFilter='Nature',assetFilter='grass',sourceSheetLimit=24,sourceSheetChooserOpen=true,pendingPickedTile=null,toolContext='other';const project={maps:[{id:'m'}]},m=()=>project.maps[0],asset=id=>id===a.id?a:null,allAssets=()=>[a],clone=x=>({...x}),toast=()=>{},calls=[],setTool=(...v)=>calls.push(['tool',...v]),setPanel=(...v)=>calls.push(['panel',...v]),refresh=()=>calls.push(['refresh']);${entry};const next={assetId:a.id,sx:192,sy:464,cols:1,rows:1,tileSize:16,movementMode:'walk'};const ok=choosePaintTile(next,'Detail','details',{reveal:true});return{brush,tileBrush,pendingPickedTile,activeLayer,tileLibraryMode,toolContext,firstCorner,selectingArea,calls,ok};`)(b,pickSheetSelection);
 assert.equal(fake.ok,true);assert.equal(fake.activeLayer,'details');assert.equal(fake.pendingPickedTile.assetId,b.id);assert.equal(fake.pendingPickedTile.sy,464);
 assert.deepEqual(fake.brush,fake.tileBrush);assert.equal(fake.brush.movementMode,'walk');assert.equal(fake.firstCorner,null);assert.equal(fake.selectingArea,false);
 assert.deepEqual(fake.calls,[['tool','brush',{follow:false}],['panel','tiles',true],['refresh']]);
 assert.equal(fake.tileLibraryMode,'source');assert.equal(fake.toolContext,'tiles');
 assert.match(src,/layer\+' tile',layer,\{reveal:true\}/);
 assert.match(src,/choice\.label,choice\.layer,\{reveal:true\}/);
});
