import {sourceText} from './source-archive.js';
import {sourceMapView} from './decomp-project.js';
import {nativeItemEventChoices,inspectNativeItemEvents,planNativeItemEvents,validateNativeItemEventSettings} from './source-native-item-events.js';
import {validatePortablePickup} from './portable-pickup.js';
const fail=s=>{throw Error('Item pickup: '+s);};
const norm=s=>String(s).normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function portablePickupRequest(files,map,n){
 const p=validatePortablePickup(n.runtime),g=JSON.parse(sourceText(files.get('data/maps/map_groups.json'))),r=map.rom;
 let name=map.sourceImport?.name;
 if(!name&&r&&!r.isCopy&&r.key===r.bank+'.'+r.index)name=g[g.group_order[r.bank]]?.[r.index];
 if(!name)fail('Attach the matching native map source, not an unbound canvas copy.');
 const v=sourceMapView(files,name);
 if(map.width!==v.width||map.height!==v.height)fail('Map dimensions do not match this source.');
 if(map.sourceImport){if(map.sourceImport.primary!==v.primaryTileset||map.sourceImport.secondary!==v.secondaryTileset)fail('Map tilesets do not match source.');}
 else if(r.originalWidth!==v.width||r.originalHeight!==v.height||!Array.isArray(r.originalBlocks)||!equal(r.originalBlocks,Array.from(v.blocks)))fail('Original map blocks do not match this attached source.');
 if(map.markers.some(m=>m.id!==n.id&&m.x===n.x&&m.y===n.y)||(map.fieldObjects||[]).some(m=>m.x===n.x&&m.y===n.y))fail('Another event or field object occupies the pickup tile.');
 const item=nativeItemEventChoices(files).filter(i=>p.item.symbol?i.id===p.item.symbol:norm(i.name)===norm(p.item.name));
 if(item.length!==1)fail('Item name/symbol is missing or ambiguous in this native source. Choose a reviewed ordinary item.');
 if(norm(item[0].name)!==norm(p.item.name))fail('Selected symbol resolves to '+item[0].name+'; use that exact item name for native review.');
 const rule=map.movement?.[n.y*v.width+n.x];
 if(rule&&(rule.elevation!==undefined&&rule.elevation!==3||p.kind==='visible'&&rule.collision>0||!['original','walk','block'].includes(rule.mode)))fail('The edited map tile is not compatible with this pickup.');
 return {map:name,kind:p.kind,x:n.x,y:n.y,item:item[0].id,quantity:p.quantity,pre:p.pre,post:p.post};
}
const matches=(a,b)=>['map','kind','x','y','item','quantity','pre','post'].every(k=>equal(a[k],b[k]));
export function queuePortablePickup(files,s,map,n){
 const p=n.runtime.pickup, req=portablePickupRequest(files,map,n);
 const old=s.sourceNativeItemEvents?.requests||[],bound=p.binding;
 if(bound&&bound.map!==req.map)fail('Reviewed map changed.');
 const installed=inspectNativeItemEvents(files,req.map);
 if(bound&&installed.some(e=>e.editFlag===bound.flag&&matches(e,req)))return {binding:bound,queue:s.sourceNativeItemEvents};
 const existing=old.findIndex((e,i)=>bound&&s.sourceNativeItemEvents.records[i]?.flag===bound.flag);
 if(existing>=0){if(matches(old[existing],req))return{binding:bound,queue:s.sourceNativeItemEvents};fail('Remove the previous native review before changing this pickup.');}
 if(bound)fail('Reviewed collection flag is not present in this source or queue.');
 // Avoid silently adopting or replacing unrelated installed/queued items.
 if(installed.some(e=>e.x===req.x&&e.y===req.y)||old.some(e=>e.map===req.map&&e.x===req.x&&e.y===req.y))fail('An existing native pickup already occupies this tile.');
 const queue=planNativeItemEvents(files,[...old,{...req,portableId:n.id}]).queue;
 validateNativeItemEventSettings({...s,sourceNativeItemEvents:queue});
 return {queue,binding:{map:req.map,flag:queue.records.at(-1).flag}};
}
export function validatePortablePickupSources(files,s,project){
 const seen=new Set(),ownerIds=new Set();
 for(const map of project.maps||[])for(const n of map.markers||[]){
  if(n.runtime?.action!=='pickup'||n.runtime.enabled===false)continue;
  const p=validatePortablePickup(n.runtime),b=p.binding;
  if(!b)fail('Review '+n.title+' against matching source before exporting.');
  if(seen.has(b.flag))fail('Two portable pickups share one native collection flag.');seen.add(b.flag);
  const req=portablePickupRequest(files,map,n);
  const q=s.sourceNativeItemEvents,idx=q?.records.findIndex(r=>r.flag===b.flag)??-1;
  if(idx>=0&&q.requests[idx].portableId===n.id&&matches(q.requests[idx],req)){ownerIds.add(n.id);continue;}
  if(inspectNativeItemEvents(files,b.map).some(e=>e.editFlag===b.flag&&matches(e,req)))continue;
  fail('Native review changed for '+n.title+'; resolve the source queue before exporting.');
 }
 for(const r of s.sourceNativeItemEvents?.requests||[])if(r.portableId&&!ownerIds.has(r.portableId))fail('A portable pickup was removed or changed after review; remove its queued source row before exporting.');
}
