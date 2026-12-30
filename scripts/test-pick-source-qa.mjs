import {session,assert,newProject,createCanvas}from'./qa-harness.mjs';
const s=await session({},true),{qa,w,$,tap,wait}=s,p=newProject('Pick exact source'),m=p.maps[0];
m.width=m.height=12;for(const k of Object.keys(m.layers))m.layers[k]=Array(144).fill(null);
const image=(id,color,extra={})=>{const c=createCanvas(512,512),ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,512);return{id,name:id,width:512,height:512,tileSize:16,data:c.toDataURL('image/png'),...extra};};
const ground=image('qa-ground-sheet','#356732'),details=image('qa-upper-hi','#8421ef',{category:'ROM layers'}),same={...details,id:'qa-upper-alias'};
p.assets=[ground,details,same];m.layers.ground[2*12+2]={a:ground.id,sx:288,sy:416,size:16};m.layers.details[2*12+3]={a:details.id,sx:432,sy:464,size:16};
try{
 await qa.switchProject(p);const before=JSON.stringify(qa.state.map.layers);qa.setPanel('tiles');$('[data-tile-library="source"]').click();await $('[data-source-sheet="qa-ground-sheet"]').onclick();
 $('#assetSearch').value='incompatible filter';$('#assetSearch').dispatchEvent(new w.Event('input'));
 qa.setTool('pick');tap(3,2);await wait(()=>qa.state.brush.assetId===details.id);await wait(()=>$('#palette')?.width===512&&$('#brushCaption').textContent.includes(details.name));
 assert.equal(qa.state.activeTool,'brush');assert.equal(qa.state.activeLayer,'details');assert.equal(qa.state.brush.sx,432);assert.equal(qa.state.brush.sy,464);assert.equal(qa.state.activePanel,'tiles');assert(!$('#panel').classList.contains('closed'));assert.equal($('#assetSearch').value,'');assert.equal($('#sourceSheetParts').checked,true);assert.equal($('#assetSelect').value,details.id);assert.ok($('[data-source-sheet="qa-upper-hi"]').classList.contains('active'));
 qa.setTool('pick');tap(2,2);await wait(()=>qa.state.brush.assetId===ground.id);assert.equal(qa.state.brush.sx,288);assert.equal(qa.state.brush.sy,416);assert.equal(qa.state.activeLayer,'ground');assert.equal(JSON.stringify(qa.state.map.layers),before);
 console.log('PASS real mobile app input handlers: cross-sheet Pick, hidden native layer, filtered catalogue, exact UV/UID, active selection, palette opened, unchanged map.');
}finally{await s.close();}
