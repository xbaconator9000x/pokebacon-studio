// Staging only: a single visible Poké Ball design cannot safely replace
// the three-way native starter routing without choosing its new story branch.
import {crc32} from './zip.js';
import {inspectSourceDialogue} from './source-map-dialogue.js';
const MAP='data/maps/PalletTown_ProfessorOaksLab_Frlg/map.json';
const SCRIPT='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc';
const BALLS=['LOCALID_BULBASAUR_BALL','LOCALID_SQUIRTLE_BALL','LOCALID_CHARMANDER_BALL'];
const dec=new TextDecoder();
export function sourceLabArrivalProfile(files,engine){
 if(!files||engine!=='pokeemerald'||!inspectSourceDialogue(files,engine).some(p=>p.path===SCRIPT))return null;
 const bytes=files.get(MAP);if(bytes?.length!==8128||crc32(bytes)!==0xed645ebb)return null;
 try{
  const rows=JSON.parse(dec.decode(bytes)).object_events.filter(e=>BALLS.includes(e.local_id));
  if(rows.length!==3||BALLS.some(id=>rows.filter(r=>r.local_id===id).length!==1))return null;
  return rows.map(({local_id,x,y,flag,script})=>({id:local_id,x,y,flag,script}));
 }catch{return null;}
}
export function validateLabArrivalDraft(s){
 const r=s.sourceLabArrivalDraft;if(r===undefined)return;
 if(!r||!Object.keys(r).every(k=>['version','visibleBall'].includes(k))||r.version!==1||!BALLS.includes(r.visibleBall))throw Error('Invalid lab arrival draft.');
}
export function labArrivalPlan(files,engine,s={}){
 validateLabArrivalDraft(s);
 const rows=sourceLabArrivalProfile(files,engine);
 if(!rows)throw Error('The reviewed lab map and its native script are required.');
 const visible=s.sourceLabArrivalDraft?.visibleBall;
 return rows.map(r=>({...r,visible:!visible||r.id===visible,staged:!!visible}));
}
export function labArrivalExportBlocker(s){
 validateLabArrivalDraft(s);
 return s.sourceLabArrivalDraft?'The one-ball lab appearance is staged, but not playable yet. The existing lab starter/rival routes require three ball objects. Finish the replacement starter and rival story, or restore the original arrival before exporting source. Your other edits are kept.':null;
}
