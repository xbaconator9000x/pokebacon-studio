import{assertStoryFlowBindings,installStoryFlows}from'./story-flow.js';
import{validateStorySymbols,validateStoryReservations}from'./native-story-state.js';
import{reconcileShatteredDataPatch,shatteredAdapter,describeShatteredCall,validateShatteredCallArgs,installShatteredDataEdits,validateShatteredDataPatch}from'./shattered-adapter.js';
import{SCRIPT_DATA}from'./script-data.js';
import{decodeScriptText,encodeScriptText}from'./script-engine.js';
import{encodeCompressedText}from'./compressed-text.js';
const BASE=0x08000000,hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join(''),idle=()=>new Promise(r=>setTimeout(r,0));
const tables=new Map();function defs(engine){if(!tables.has(engine))tables.set(engine,new Map((SCRIPT_DATA[engine]||[]).map(c=>[c.code,c])));return tables.get(engine);}
export function readStoryCommand(reader,at){
 if(!reader.valid(at)||at<512)throw Error('Script address is outside the ROM.');const c=defs(reader.engine).get(reader.u8(at));if(!c)throw Error('Unknown opcode 0x'+reader.u8(at).toString(16));if(c.code>=184&&c.code<=191)throw Error('Virtual-address script requires a relocation adapter.');let fields=c.params;
 if(c.code===92){const n=({0:2,1:3,2:3,3:1,4:3,5:2,6:4,7:3,8:4,9:2,10:2,11:2,13:1,18:0,19:2})[reader.u8(at+1)];if(n===undefined)throw Error('Unsupported trainer battle variant.');fields=[...fields,...Array.from({length:n},(_,i)=>({name:'pointer'+(i+1),width:4}))];}
 let cursor=at+1;const args=fields.map(f=>{if(!reader.valid(cursor,f.width))throw Error('Truncated command.');const a={name:f.name,width:f.width,at:cursor,value:f.width===1?reader.u8(cursor):f.width===2?reader.u16(cursor):reader.u32(cursor),kind:'number'};cursor+=f.width;return a;});
 let following=cursor;for(let hops=0;hops<8&&reader.valid(following,5)&&reader.u8(following)===5;hops++)following=reader.ptr(following+1);
 for(let i=0;i<args.length;i++){const a=args[i];if(a.width!==4)continue;if([4,5,6,7].includes(c.code))a.kind='script';else if([103,133,155].includes(c.code)||c.code===15&&args[0]?.value===0&&reader.valid(following)&&reader.u8(following)===9)a.kind='text';else if([79,80].includes(c.code))a.kind='movement';else if(c.code===92&&[13,18,19].includes(args[0].value))a.kind='number';else if(c.code===92){const finish=[1,2].includes(args[0].value)?5:[6,8].includes(args[0].value)?6:-1;a.kind=i===finish?'script':'text';}else if(/func/i.test(a.name))a.kind='native';}
 return{at,end:cursor,code:c.code,name:c.name,args,original:hex(reader.bytes.slice(at,cursor)),opaque:false};
}
export function storyRoots(reader,map){const roots=[],notices=[],add=(address,reference,kind,detail={})=>{if(reader.valid(address)&&address>=512)roots.push({id:map.key+':'+kind+':'+reference,mapKey:map.key,mapName:map.name,address,reference,kind,...detail});};
 // Story discovery includes off-map actors/triggers used by cutscenes. The
 // map preview reader intentionally filters those placements; do not reuse it.
 const header=map.events;if(header>=512&&reader.valid(header,20))for(const[kind,countAt,pointerAt,stride,scriptAt]of[['npcs',0,4,24,16],['signs',3,16,12,8],['triggers',2,12,16,12]]){const count=reader.u8(header+countAt),start=reader.ptr(header+pointerAt);if(!count)continue;if(start<512||!reader.valid(start,count*stride)){notices.push('Unsupported '+kind+' event table.');continue;}for(let index=0;index<count;index++){const at=start+index*stride,type=kind==='signs'?reader.u8(at+5):0;if(kind==='signs'&&type>=5||kind==='npcs'&&(reader.objectEventProfile&&reader.u8(at+3)===255||reader.engine==='frlg'&&reader.u8(at+2)===255))continue;const x=reader.i16(at+(kind==='npcs'?4:0)),y=reader.i16(at+(kind==='npcs'?6:2));add(reader.ptr(at+scriptAt),at+scriptAt,kind,{index,x,y,title:(kind==='npcs'?'NPC '+reader.u8(at):kind==='signs'?'Sign':'Tile trigger')+' · '+x+','+y});}}

 if(map.scripts<512)return{roots,notices};let ended=false;
 for(let i=0;i<32;i++){const at=map.scripts+i*5;if(!reader.valid(at,1))break;const type=reader.u8(at);if(!type){ended=true;break;}if(type>7||!reader.valid(at,5)){notices.push('Unsupported map-script header at '+at.toString(16));break;}const p=reader.ptr(at+1);if(type===2||type===4){let done=false;for(let j=0;j<128;j++){const row=p+j*8;if(p<512||!reader.valid(row,2))break;const variable=reader.u16(row);if(!variable){done=true;break;}if(!reader.valid(row,8))break;add(reader.ptr(row+4),row+4,'map condition',{mapScriptType:type,variable,value:reader.u16(row+2),conditionOriginal:hex(reader.bytes.slice(row,row+8)),title:'Map condition '+variable.toString(16)+' = '+reader.u16(row+2)});}if(!done)notices.push('Conditional map table could not be fully read.');}else add(p,at+1,'map entry',{mapScriptType:type,title:'Map script type '+type});}
 if(!ended)notices.push('Map-script table stopped at its decoding boundary.');return{roots,notices};
}
export async function indexNativeStory(reader,{mapKeys=null,previous=null,progress=()=>{},shouldContinue=()=>true,maxNodes=180000}={}){
 validateStorySymbols(previous?.symbols);validateStoryReservations(previous?.stateReservations);
 const graph={version:1,engine:reader.engine,sourceSize:reader.size,mapKeys:[],roots:[],nodes:{},texts:{},movements:{},notices:[],symbols:structuredClone(previous?.symbols||{flags:{},variables:{}}),stateReservations:structuredClone(previous?.stateReservations||{}),edits:structuredClone(previous?.edits||{commands:{},texts:{},movements:{}})},queue=[],queued=new Set();
 const push=at=>{if(at>=512&&reader.valid(at)&&!queued.has(at)){queued.add(at);queue.push(at);}};const check=()=>{if(!shouldContinue()){const e=Error('Event import cancelled.');e.name='AbortError';throw e;}};
 for(const map of reader.maps){if(mapKeys&&!mapKeys.includes(map.key))continue;const r=storyRoots(reader,map);graph.mapKeys.push(map.key);graph.roots.push(...r.roots);graph.notices.push(...r.notices.map(message=>({mapKey:map.key,message})));for(const root of r.roots)push(root.address);}
 const adapter=shatteredAdapter(reader);if(adapter)graph.adapter={id:adapter.id,standardEntries:adapter.standardNames.map((_,i)=>reader.ptr(adapter.standardTable+i*4))};
 if(adapter)for(const at of graph.adapter.standardEntries)push(at);
 const occupied=new Map();let count=0;
 while(queue.length){check();const at=queue.shift();if(count++>=maxNodes){graph.notices.push({message:'Event command limit reached; unvisited branches remain read-only.'});break;}let node;try{node=readStoryCommand(reader,at);for(let p=at;p<node.end;p++)if(occupied.has(p)&&occupied.get(p)!==at)throw Error('Overlapping command boundaries.');for(let p=at;p<node.end;p++)occupied.set(p,at);}catch(e){node={at,name:'Unresolved script',opaque:true,reason:e.message,edges:[]};graph.nodes[at]=node;continue;}
  node.external=[8,9,10,11,12,13,35,36,37,38].includes(node.code)||node.args.some(a=>a.kind==='native');node.adapter=describeShatteredCall(reader,node);node.edges=[];if(node.adapter?.kind==='standard-script'){node.edges.push({to:node.adapter.entry,kind:node.code>=10?'standard condition '+node.args[0].value:'standard '+(node.code===8?'jump':'call'),standardArg:node.adapter.indexArg});push(node.adapter.entry);node.external=false;}for(const arg of node.args){const target=arg.value-BASE;if(arg.kind==='script'&&target>=512&&reader.valid(target)){node.edges.push({to:target,kind:[6,7].includes(node.code)?'condition '+node.args[0].value:node.code===4?'call':'jump',field:arg.at});push(target);}if(!['text','movement'].includes(arg.kind)||target<512||!reader.valid(target))continue;
   const bucket=arg.kind==='text'?graph.texts:graph.movements;if(!bucket[target])try{if(arg.kind==='text'){const t=decodeScriptText(reader.bytes,target);bucket[target]={at:target,text:t.text,original:hex(reader.bytes.slice(target,target+t.length)),references:[],...(t.compressed?{compressed:true}:{})};}else{let end=target;while(end<reader.size&&end-target<512&&reader.u8(end)!==254)end++;if(end===reader.size||end-target>=512)throw Error('Movement terminator missing.');bucket[target]={at:target,bytes:Array.from(reader.bytes.slice(target,end+1)),original:hex(reader.bytes.slice(target,end+1)),references:[]};}}catch(e){graph.notices.push({at:target,message:e.message});}
   if(bucket[target]&&!bucket[target].references.includes(arg.at))bucket[target].references.push(arg.at);
  }
  if(![2,3,5,8,12,13,94,95].includes(node.code)){node.edges.push({to:node.end,kind:node.code===6?'otherwise':'next'});push(node.end);}
  graph.nodes[at]=node;if(count%250===0){progress(count,queue.length);await idle();}
 }
 for(const root of graph.roots){const seen=new Set(),work=[root.address];while(work.length&&seen.size<50){const at=work.shift();if(seen.has(at))continue;seen.add(at);const n=graph.nodes[at];if(!n)continue;const a=n.args?.find(a=>a.kind==='text'&&graph.texts[a.value-BASE]);if(a){root.previewAddress=a.value-BASE;break;}work.push(...(n.edges||[]).map(e=>e.to));}}
 check();return graph;
}
export function effectiveStoryEdges(graph,node){const patch=graph.edits?.commands?.[node.at];return(node.edges||[]).map(e=>{if(e.standardArg!==undefined&&patch){const to=graph.adapter?.standardEntries?.[patch.args[e.standardArg]];return{...e,to:to??e.to};}const i=node.args?.findIndex(a=>a.at===e.field);return i>=0&&patch?{...e,to:patch.args[i]-BASE,kind:[6,7].includes(node.code)?'condition '+patch.args[0]:e.kind}:e;});}
export function reachableStory(graph,address,limit=180000){const seen=new Set(),queue=[address];while(queue.length&&seen.size<limit){const at=queue.shift();if(seen.has(at)||!graph.nodes[at])continue;seen.add(at);queue.push(...effectiveStoryEdges(graph,graph.nodes[at]).map(e=>e.to));}return seen;}
export function nativeStoryEditCount(project,sourceId){const e=project.nativeStory?.[sourceId]?.edits;return e?Object.values(e).reduce((n,rows)=>n+Object.keys(rows||{}).length,0):0;}
export function encodeStoryText(text,packed=false){if(typeof text!=='string')throw Error('Dialogue must be text.');if(packed)return encodeCompressedText(text);return encodeScriptText(text.replace(/(?<!\\)\$/g,'\\$').replace(/\r?\n/g,'\\n'));}
export function parseStoryNumber(text,width){const s=String(text).trim();if(!/^(0x[0-9a-f]+|\d+)$/i.test(s))throw Error('Enter a decimal number or 0x hexadecimal value.');const n=Number(s);if(!Number.isSafeInteger(n)||n<0||n>2**(width*8)-1)throw Error('The value does not fit this command field.');return n;}
export function movementNames(){return Object.entries(SCRIPT_DATA.movements).map(([name,code])=>({name,code}));}
// Review *entry-pointer* ownership separately from shared source-code ownership.
// A root-local visual scene owns its event entry; a native structural flow cannot
// also own that entry. In-place shared command/text/movement edits are legitimate
// when other original entry pointers continue using their source script.
function authoredNativeRoot(project,sourceId,root){
 const type={npcs:'npc',signs:'sign',triggers:'trigger'}[root.kind];if(!type)return null;
 const map=project.maps?.find(m=>!m.rom?.isCopy&&m.rom?.sourceId===sourceId&&m.rom.key===root.mapKey);
 if(!map)return null;
 const bound=map.markers?.find(n=>n.rom?.index===root.index&&(n.rom?.type===type||type==='sign'&&typeof n.rom?.type==='number'));
 if(bound?.runtime&&bound.runtime.enabled!==false)return{map,marker:bound,implicit:false};
 // A new interact scene at the coordinates of an existing native sign is
 // emitted into that sign's original record by installEvents, even without an
 // explicit ROM index binding. Treat it as a replacement for ownership review.
 // NPCs/coordinate triggers are not claimed by same-tile visual signs.
 if(type==='sign'){
  const implicit=map.markers?.find(n=>n.runtime&&n.runtime.enabled!==false&&(n.runtime.trigger||'interact')==='interact'&&(n.rom===undefined||n.rom?.type===undefined)&&n.x===root.x&&n.y===root.y);
  if(implicit)return{map,marker:implicit,implicit:true};
 }
 return null;
}
// Report reachable source entries and their *current* authored/native ownership.
// This report intentionally does not imply original bytes are still executed
// by entries whose map pins now point at replacement visual scenes.
export function nativeStoryImpact(project,sourceId,graph,address){
 const incoming=new Map();
 for(const n of Object.values(graph.nodes||{}))for(const edge of effectiveStoryEdges(graph,n)){
  if(!incoming.has(edge.to))incoming.set(edge.to,[]);
  incoming.get(edge.to).push(n.at);
 }
 const visited=new Set(),work=graph.nodes?.[address]?[address]:[];
 while(work.length){
  const at=work.shift();if(visited.has(at))continue;
  visited.add(at);work.push(...(incoming.get(at)||[]));
 }
 const sourceRoots=(graph.roots||[]).filter(root=>visited.has(root.address));
 const authoredRoots=sourceRoots.filter(root=>!!authoredNativeRoot(project,sourceId,root));
 return{sourceRoots,authoredRoots,liveNativeRoots:sourceRoots.filter(root=>!authoredNativeRoot(project,sourceId,root)),mapCount:new Set(sourceRoots.map(root=>root.mapKey)).size};
}
// Itemised where-used for the script command at `address`: every original event
// entry that reaches it, labelled as a live native entry or one that an authored
// scene now replaces. An entry with its own flow copy (`ownCopy`) is still counted:
// a flow can keep links to shared dialogue and routines, so this errs on the side of asking. Counts always cover every entry; `limit` only trims the
// rows returned for display (`truncated` says how many were left out).
export function nativeStoryWhereUsed(project,sourceId,graph,address,{limit=100}={}){
 const impact=nativeStoryImpact(project,sourceId,graph,address);
 const rows=impact.sourceRoots.map(root=>{
  const owner=authoredNativeRoot(project,sourceId,root);
  return{rootId:root.id,mapKey:root.mapKey,mapName:root.mapName||root.mapKey,kind:root.kind,title:root.title||root.id,status:owner?'replaced':'native',ownCopy:!!graph.edits?.flows?.[root.id],...(owner?{replacedBy:owner.marker?.title||'Authored scene'}:{})};
 }).sort((a,b)=>a.mapName.localeCompare(b.mapName)||a.kind.localeCompare(b.kind)||a.rootId.localeCompare(b.rootId,undefined,{numeric:true}));
 const shown=Number.isFinite(limit)&&limit>=0?rows.slice(0,limit):rows;
 return{entries:shown,total:rows.length,truncated:rows.length-shown.length,native:rows.filter(r=>r.status==='native').length,replaced:rows.filter(r=>r.status==='replaced').length,mapCount:impact.mapCount};
}
// Decide whether changing the shared script at `address` from the event
// `currentRootId` would also change other live native events. `sharedWith` holds
// those other events; confirmation is required whenever it is not empty. Editing
// only the current event is done with a root-bound structural flow, which writes
// a private copy and leaves the shared source bytes and other entries alone.
export function planSharedEdit(project,sourceId,graph,address,currentRootId=null,{limit=100}={}){
 const use=nativeStoryWhereUsed(project,sourceId,graph,address,{limit:Infinity});
 const others=use.entries.filter(e=>e.status==='native'&&e.rootId!==currentRootId);
 const current=use.entries.find(e=>e.rootId===currentRootId)||null;
 const maps=new Set(others.map(e=>e.mapKey)).size,plural=(n,word)=>n+' '+word+(n===1?'':'s');
 const summary=others.length
  ?'This change also affects '+plural(others.length,'other event')+' in '+plural(maps,'map')+'. Choose "Edit only this event" to change a private copy instead.'
  :use.native?'No other event uses this, so the change stays with this event.'
  :'No original event still runs this natively; every entry that reaches it is replaced by an authored scene.';
 const shown=Number.isFinite(limit)&&limit>=0?use.entries.slice(0,limit):use.entries;
 return{entries:shown,total:use.total,truncated:use.total-shown.length,native:use.native,replaced:use.replaced,mapCount:use.mapCount,sharedWith:others,sharedCount:others.length,sharedMapCount:maps,requiresConfirmation:others.length>0,canEditOnlyThis:!!current&&current.status==='native',currentStatus:current?current.status:'unrelated',summary};
}
export function reviewNativeStoryOwnership(project,sourceId,graph,edits=graph.edits||{}){
 const replaced=[],flows=new Set(Object.keys(edits.flows||{}));
 for(const root of graph.roots||[]){
  const owner=authoredNativeRoot(project,sourceId,root);if(!owner)continue;
  if(flows.has(root.id))throw Error((owner.implicit?'An unbound visual scene already replaces this original sign. Bind or move it before editing the native flow: ':'This event also has an authored replacement scene. Keep one source of event edits: ')+owner.map.name+' / '+owner.marker.title);
  replaced.push(root);
 }
 return{replaced,reports:replaced.length?['Native script coexistence: '+replaced.length+' authored event entr'+(replaced.length===1?'y retains its replacement':'ies retain their replacements')+'; shared source scripts remain available to other native events.']:[]};
}
export async function installNativeStoryEdits(project,reader,sourceId,output,{progress=()=>{}}={}){const saved=project.nativeStory?.[sourceId];if(!nativeStoryEditCount(project,sourceId))return[];if(saved.engine!==reader.engine)throw Error('Story edits require their original source ROM.');const graph=await refreshNativeStory(saved,reader,{progress:n=>progress('Verifying story scripts: '+n+' commands…')}),e=graph.edits,writes=[],used=new Map(),allocations=[];
 assertStoryFlowBindings({...saved,edits:e},graph);
 // A native command or linked text can be reached by several event roots.
 // When one root is replaced by an authored scene, that original shared
 // script remains live for *other* original roots. Only a flow bound to the
 // same replaced event entry competes for its pointer; shared source edits
 // must not be discarded merely because another entry is now authored.
 const ownership=reviewNativeStoryOwnership(project,sourceId,graph,e);const pointerOwners=new Map();for(const node of Object.values(graph.nodes))for(const arg of node.args||[])pointerOwners.set(arg.at,node.at);
 const add=(at,bytes)=>{if(!reader.valid(at,bytes.length)||bytes.some((v,i)=>output.bytes[at+i]!==reader.bytes[at+i]))throw Error('Story edits overlap another ROM edit.');for(let i=0;i<bytes.length;i++){if(used.has(at+i))throw Error('Overlapping story edits.');used.set(at+i,bytes[i]);}writes.push({at,bytes});};
 for(const[key,patch]of Object.entries(e.conditions||{})){const roots=graph.roots.filter(r=>r.kind==='map condition'&&r.reference===Number(key));if(!roots.length||roots[0].conditionOriginal!==patch.original)throw Error('The map-entry condition changed in the source ROM.');const variable=parseStoryNumber(patch.variable,2),value=parseStoryNumber(patch.value,2);if(!variable)throw Error('Map condition variable zero is a table terminator.');for(const root of roots){const map=reader.byKey(root.mapKey);if(new DataView(output.bytes.buffer).getUint32(map.address+8,true)!==reader.u32(map.address+8))throw Error('This map also has authored arrival logic. Keep one source of changes for its entry conditions.');}const b=new Uint8Array(4),v=new DataView(b.buffer);v.setUint16(0,variable,true);v.setUint16(2,value,true);add(Number(key)-4,b);}
 for(const[key,patch]of Object.entries(e.commands||{})){const n=graph.nodes[key];if(!n||n.opaque||patch.original!==n.original||!Array.isArray(patch.args)||patch.args.length!==n.args.length)throw Error('The native command no longer matches its source.');if(reader.bytes.slice(n.at,n.end).some((v,i)=>output.bytes[n.at+i]!==v))throw Error('The story command overlaps another exported script edit.');if(n.code===92&&patch.args[0]!==n.args[0].value)throw Error('Keep the original trainer battle variant. Add a new battle to change its format.');const bytes=reader.bytes.slice(n.at,n.end),v=new DataView(bytes.buffer);let offset=1;validateShatteredCallArgs(reader,n,patch.args);for(let i=0;i<n.args.length;i++){const a=n.args[i],value=parseStoryNumber(patch.args[i],a.width);if(a.kind==='native'&&value!==a.value)throw Error('Native function targets remain read-only.');if(a.kind==='script'&&value!==a.value&&(!graph.nodes[value-BASE]||graph.nodes[value-BASE].opaque))throw Error('Choose a decoded script address for the new branch.');if(['text','movement'].includes(a.kind)&&value!==a.value)throw Error('Edit the linked dialogue or movement instead of its pointer.');a.width===1?v.setUint8(offset,value):a.width===2?v.setUint16(offset,value,true):v.setUint32(offset,value,true);if(value!==a.value)add(a.at,bytes.slice(offset,offset+a.width));offset+=a.width;}}
 for(const kind of['texts','movements'])for(const[key,patch]of Object.entries(e[kind]||{})){const row=graph[kind][key];if(!row||patch.original!==row.original)throw Error('The linked story data no longer matches its source.');let bytes;if(kind==='texts'){bytes=encodeStoryText(patch.text,row.compressed);if(bytes.length>8192)throw Error('Dialogue is too long.');}else{if(!Array.isArray(patch.bytes)||!patch.bytes.length||patch.bytes.length>512||patch.bytes.at(-1)!==254||patch.bytes.slice(0,-1).some(n=>!Number.isInteger(n)||n<0||n>255||n===254))throw Error('Use a terminated movement list with up to 511 actions.');bytes=Uint8Array.from(patch.bytes);}if(kind==='texts'&&project.textEdits?.[sourceId]?.[key])throw Error('This text also has a ROM dialogue edit. Restore one edit before exporting.');for(const ref of row.references){const owner=graph.nodes[pointerOwners.get(ref)];if(!owner||reader.bytes.slice(owner.at,owner.end).some((v,i)=>output.bytes[owner.at+i]!==v))throw Error('A linked story command has another edit.');if(used.has(ref)||output.bytes.slice(ref,ref+4).some((v,i)=>v!==reader.bytes[ref+i]))throw Error('A linked story pointer has another edit.');for(let i=0;i<4;i++){if(used.has(ref+i))throw Error('Overlapping story pointers.');used.set(ref+i,0);}}allocations.push({row,bytes,kind});}
 for(const patch of Object.values(e.nativeData||{}))validateShatteredDataPatch(reader,patch);for(const w of writes)output.write(w.at,w.bytes);for(const item of allocations){const at=output.allocate(item.bytes,'Story '+item.kind);for(const ref of item.row.references)output.int(ref,BASE+at);if(item.bytes.some((v,i)=>output.bytes[at+i]!==v))throw Error('Story data readback failed.');}for(const w of writes)if(w.bytes.some((v,i)=>output.bytes[w.at+i]!==v))throw Error('Story command readback failed.');const flowReports=installStoryFlows({...saved,edits:e},graph,reader,output,{encodeText:encodeStoryText,validateArgs:(n,args)=>{validateShatteredCallArgs(reader,n,args);}});return[Object.values(e).reduce((n,rows)=>n+Object.keys(rows||{}).length,0)+' pending native story edits verified and applied (already-applied edits retained in ROM).',...ownership.reports,...flowReports,...installShatteredDataEdits(reader,e.nativeData,output)];
}
export function validateNativeStory(project){if(project.nativeStory===undefined)return;if(!project.nativeStory||typeof project.nativeStory!=='object'||Array.isArray(project.nativeStory)||JSON.stringify(project.nativeStory).length>60e6)throw Error('Invalid native story data.');for(const g of Object.values(project.nativeStory)){if(g?.version!==1||!['frlg','rse'].includes(g.engine)||!Number.isInteger(g.sourceSize)||g.sourceSize<512||g.sourceSize>33554432||!Array.isArray(g.roots)||g.roots.length>100000||!Array.isArray(g.mapKeys)||!Array.isArray(g.notices)||!g.nodes||!g.texts||!g.movements||!g.edits||Object.keys(g.nodes).length>180000)throw Error('Invalid native story graph.');for(const key of['commands','texts','movements','conditions','nativeData','flows'])if(g.edits[key]!==undefined&&(!g.edits[key]||typeof g.edits[key]!=='object'||Array.isArray(g.edits[key])))throw Error('Invalid native story edits.');for(const r of g.roots)if(!r||typeof r.id!=='string'||typeof r.mapKey!=='string'||typeof r.title!=='string'||!Number.isInteger(r.address)||r.address<512||r.address>=g.sourceSize)throw Error('Invalid native story entry.');for(const n of Object.values(g.nodes))if(!n||!Number.isInteger(n.at)||n.at<512||n.at>=g.sourceSize||typeof n.name!=='string'||!Array.isArray(n.edges)||!n.opaque&&(!Array.isArray(n.args)||typeof n.original!=='string'))throw Error('Invalid native story command.');validateStorySymbols(g.symbols);assertStoryFlowBindings(g,g);}}

// Drop only edits whose exact requested bytes are proven in the new graph.
// Unrelated source changes remain conflicts; callers refresh a project copy.
export function reconcileAppliedStory(previous,fresh){
 const edits=fresh.edits,applied=[],owners=new Map();
 for(const n of Object.values(previous.nodes))for(const arg of n.args||[])if(['text','movement'].includes(arg.kind))owners.set(arg.at,n);
 for(const [key,patch]of Object.entries(previous.edits.conditions||{})){
  const roots=fresh.roots.filter(r=>r.kind==='map condition'&&r.reference===Number(key));
  if(roots.length&&roots.every(r=>r.conditionOriginal===patch.original))continue;
  const before=previous.roots.filter(r=>r.kind==='map condition'&&r.reference===Number(key));
  if(!before.length||before.some(r=>r.conditionOriginal!==patch.original)||!/^([a-f0-9]{2}){8}$/i.test(patch.original))throw Error('Invalid original map-entry condition.');
  const variable=parseStoryNumber(patch.variable,2),value=parseStoryNumber(patch.value,2);if(!variable)throw Error('Map condition variable zero is a table terminator.');
  const bytes=Uint8Array.from(patch.original.match(/../g),x=>parseInt(x,16)),view=new DataView(bytes.buffer);view.setUint16(0,variable,true);view.setUint16(2,value,true);
  if(roots.length&&roots.every(r=>r.conditionOriginal===hex(bytes))){delete edits.conditions[key];applied.push('conditions:'+key);}
  else throw Error('An authored map-entry condition changed; its variable, value or script target does not match the requested edit.');
 }

 for(const kind of ['commands','texts','movements'])for(const [key,patch]of Object.entries(previous.edits[kind]||{})){
  const row=(kind==='commands'?fresh.nodes:fresh[kind])[key];if(row&&!row.opaque&&row.original===patch.original)continue;
  let expected;
  if(kind==='commands'){
   const old=previous.nodes[key];if(!old||old.opaque||old.original!==patch.original||!Array.isArray(patch.args)||patch.args.length!==old.args.length)throw Error('Invalid original story command.');
   const bytes=Uint8Array.from(patch.original.match(/../g)||[],x=>parseInt(x,16)),v=new DataView(bytes.buffer);let at=1;
   for(let i=0;i<old.args.length;i++){const width=old.args[i].width,value=parseStoryNumber(patch.args[i],width);width===1?v.setUint8(at,value):width===2?v.setUint16(at,value,true):v.setUint32(at,value,true);at+=width;}
   expected=hex(bytes);if(row&&!row.opaque&&row.original===expected){delete edits[kind][key];applied.push(kind+':'+key);continue;}
  }else{
   expected=kind==='texts'?hex(encodeStoryText(patch.text,previous.texts[key]?.compressed)):hex(patch.bytes||[]);
   const old=previous[kind][key],refs=old?.references||[];if(!old||old.original!==patch.original)throw Error('Invalid original linked story data.');
   // Follow the same decoded pointer fields, including relocated text/movement.
   const targets=refs.map(ref=>{const owner=owners.get(ref),now=owner&&fresh.nodes[owner.at],arg=now?.args?.find(a=>a.at===ref);return now&&!now.opaque&&now.code===owner.code&&arg?.kind===(kind==='texts'?'text':'movement')?fresh[kind][arg.value-BASE]:null;});
   if(refs.length&&targets.every(t=>t?.original===expected)){delete edits[kind][key];applied.push(kind+':'+key);continue;}
  }
  throw Error('An authored native story '+kind+' entry moved or changed at '+Number(key).toString(16)+'. Its current bytes do not match either the original or requested edit.');
 }
 if(applied.length)fresh.notices.push({message:applied.length+' story edits already present in this ROM were verified; they will not be replayed.'});return applied;
}
export async function refreshNativeStory(previous,reader,{progress=()=>{}}={}){if(previous.engine!==reader.engine||previous.mapKeys.some(k=>!reader.byKey(k)))throw Error('Native story map bindings changed; the original event graph and edits were retained.');const fresh=await indexNativeStory(reader,{mapKeys:previous.mapKeys,previous,progress});for(const [key,patch] of Object.entries(previous.edits.nativeData||{}))if(reconcileShatteredDataPatch(reader,patch)){delete fresh.edits.nativeData[key];fresh.notices.push({message:'Verified already-applied native data record: '+key});}reconcileAppliedStory(previous,fresh);assertStoryFlowBindings(previous,fresh);return fresh;}
