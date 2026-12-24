// QA only: a recreated fictional test fixture must keep the same editor IDs
// across independent browser launches. Never rewrite IDs in real projects.
import {createHash} from 'node:crypto';
export function stableQaProjectIds(project){
 const studio=project.spriteStudio;
 if(!studio||Object.keys(studio.drafts||{}).length||project.sourceEngine?.sprites?.length)throw Error('Stable fixture IDs require a fresh unbound QA project');
 const used=new Set();
 for(const group of studio.groups){
  const key=group.portableSpecies?.key;
  if(typeof key!=='string'||!key)throw Error('Stable fixture ID requires a portable key');
  const bytes=createHash('sha256').update('pokebacon-native-qa:'+key).digest().subarray(0,16);
  bytes[6]=(bytes[6]&15)|0x50;bytes[8]=(bytes[8]&63)|0x80;
  const h=bytes.toString('hex'),id=[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
  if(used.has(id))throw Error('Repeated QA fixture ID');used.add(id);group.id=id;
 }
}
