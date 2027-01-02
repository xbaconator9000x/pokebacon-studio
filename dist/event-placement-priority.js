// Distinguish an explicit active placement recipe from ordinary native event
// inspection. Native Canvas events are not portable map.markers.
export function eventPlacementPending(s){
 return Boolean(s&&(s.portablePickup||s.nativePickup||s.nativeCreatureService||s.pending||s.nextCompiledTrainer||s.nextDraft||s.nextHM||s.nextBlankEvent));
}
export function clearEventPlacement(s){
 if(!s)return;
 Object.assign(s,{portablePickup:null,nativePickup:null,nativeCreatureService:null,pending:null,nextCompiledTrainer:false,nextDraft:null,nextHM:null,nextBlankEvent:false});
}
export function mapEventTapTarget(tool,sourceBound,state){
 if(tool==='nativeCanvasEvent')return 'native';
 if(tool==='eventTarget')return 'event';
 if(tool!=='event')return null;
 return sourceBound&&!eventPlacementPending(state)?'native':'event';
}
