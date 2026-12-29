import {COMMUNITY_MUGSHOT_SOURCE_INDEX as index} from './community-mugshot-catalog.js';
export const COMMUNITY_MUGSHOT_REFERENCES=Object.freeze([...index.entries,...index.additionalNamedReferenceEntries]);
export const COMMUNITY_MUGSHOT_COLLECTIONS=Object.freeze(index.collections);
const refs=new Map(COMMUNITY_MUGSHOT_REFERENCES.map(row=>[row.id,row]));
const statusNames={
 'individual-artist-unverified':'Individual artist not verified',
 'source-credits-reported':'Source credits reported',
 'source-credits-reported-image-unidentified':'Credit reference only; individual image unidentified',
 'contributor-verified-original-art-unverified':'Contributor named; original artist unverified',
 'original-credit-conflict':'Conflicting original credits'
};
export const creditStatusLabel=row=>statusNames[row.creditStatus]||'Source credit unverified';
export function searchCommunityMugshots(query='',generation='',kind='all'){
 const words=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
 return COMMUNITY_MUGSHOT_REFERENCES.filter(row=>(!generation||String(row.generation)===String(generation))&&(kind==='all'||kind==='image'&&row.originalImageUrl||kind==='credit'&&!row.originalImageUrl)&&words.every(q=>[row.name,row.sourceLabel,row.credit,...(row.aliases||[])].join(' ').toLowerCase().includes(q))).sort((a,b)=>a.generation-b.generation||a.name.localeCompare(b.name));
}
export function communityMugshotReference(id){return refs.get(id)||null;}
export function makeMugshotTemplateCredit(id){
 const r=refs.get(id);if(!r)throw Error('Choose one named mugshot source reference.');
 return {version:1,templateId:r.id,name:r.name,sourceUrl:r.sourceUrl,...(r.contributionUrl?{contributionUrl:r.contributionUrl}:{}),...(r.originalImageUrl?{originalImageUrl:r.originalImageUrl}:{}),credit:r.credit,creditStatus:r.creditStatus,permission:r.permission,availability:r.availability,...(r.notes?{notes:r.notes}:{}),localUserSelected:true,imageVerified:false};
}
export function validateMugshotTemplateCredit(value){
 if(value===null||value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid mugshot source credit.');
 const expected=makeMugshotTemplateCredit(value.templateId);
 if(Object.keys(value).length!==Object.keys(expected).length||Object.entries(expected).some(([k,v])=>value[k]!==v))throw Error('Mugshot source credit differs from its recorded catalog reference.');
}
export function mugshotTemplateCreditText(value){
 validateMugshotTemplateCredit(value);if(!value)return '';
 return [value.name,'Source credit: '+value.credit,'Credit status: '+creditStatusLabel(value),'Source: '+value.sourceUrl,value.contributionUrl&&value.contributionUrl!==value.sourceUrl?'Contribution: '+value.contributionUrl:'',value.originalImageUrl?'Image reference: '+value.originalImageUrl:'',value.permission,'Availability: '+value.availability,value.notes||'','Locally selected file; Studio did not verify the image or original artist.'].filter(Boolean).join('\n');
}
export function mugshotCreditSheet(group){
 const credits=group?.views?.mugshot?.templateCredits;if(!credits?.some(Boolean))return '';
 const expressions=['Neutral','Happy','Angry','Sad','Surprised'];
 return ['Mugshot source references for '+group.name,...credits.flatMap((credit,i)=>credit?[expressions[i]+'\n'+mugshotTemplateCreditText(credit)]:[])].join('\n\n')+'\n';
}
const hex=(r,g,b)=>'#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
const quant=c=>'#'+[1,3,5].map(i=>Math.round(Math.round(parseInt(c.slice(i,i+2),16)*31/255)*255/31).toString(16).padStart(2,'0')).join('');
export function inspectCommunityMugshotPixels(rgba){
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==64*64*4)throw Error('Choose a 64 × 64 PNG mugshot.');
 const colours=new Map();let transparent=0;
 for(let i=0;i<rgba.length;i+=4){const a=rgba[i+3];if(a!==0&&a!==255)throw Error('Mugshots need fully transparent or fully opaque pixels. Remove semi-transparent edges first.');if(!a){transparent++;continue;}const c=hex(rgba[i],rgba[i+1],rgba[i+2]);colours.set(c,(colours.get(c)||0)+1);}
 return {colours:[...colours].map(([colour,count])=>({colour,count})),transparent};
}
export function indexCommunityMugshotPixels(rgba,palette,otherFrames=[],background=''){
 const info=inspectCommunityMugshotPixels(rgba);
 if(background&&(!/^#[\da-f]{6}$/i.test(background)||!info.colours.some(c=>c.colour===background)))throw Error('Choose a background colour present in this local PNG.');
 const raw=info.colours.filter(c=>c.colour!==background);
 if(!raw.length||raw.length>15)throw Error('A mugshot needs 1–15 opaque colours plus transparency. Choose the background colour or use the sprite palette tools.');
 if(!Array.isArray(palette)||palette.length!==16||palette.some(c=>!/^#[\da-f]{6}$/i.test(c)))throw Error('Expected the existing sixteen-colour mugshot palette.');
 const next=palette.map(c=>c.toLowerCase()),used=new Set([0]),assigned=new Map(),colours=[...new Set(raw.map(c=>quant(c.colour)))];
 for(const frame of otherFrames){if(!Array.isArray(frame)||frame.length!==4096||frame.some(i=>!Number.isInteger(i)||i<0||i>15))throw Error('Existing mugshot expression or layer is invalid.');for(const i of frame)used.add(i);}
 // Reserve all existing matches before filling genuinely unused slots, so
 // other expressions (including hidden editor layers) keep their colours.
 for(const c of colours){const slot=next.findIndex((x,i)=>i>0&&x===c);if(slot>0){assigned.set(c,slot);used.add(slot);}}
 for(const c of colours){if(assigned.has(c))continue;const slot=next.findIndex((_,i)=>i>0&&!used.has(i));if(slot<1)throw Error('This local PNG and the other expressions need more than 15 palette colours. Keep the existing palette and use the palette workshop to merge colours first.');next[slot]=c;used.add(slot);assigned.set(c,slot);}
 const pixels=[];
 for(let i=0;i<rgba.length;i+=4){const c=hex(rgba[i],rgba[i+1],rgba[i+2]);pixels.push(!rgba[i+3]||c===background?0:assigned.get(quant(c)));}
 return {pixels,palette:next,opaqueColours:raw.length,gbaColours:colours.length,transparent:pixels.filter(n=>!n).length};
}
export function appendCommunityMugshotCreditNotes(project,previous=''){
 if(typeof previous!=='string')throw Error('Invalid existing mugshot credit note.');
 const notes=[...new Set((project.spriteStudio?.groups||[]).map(mugshotCreditSheet).filter(Boolean))].filter(note=>!previous.includes(note.trim()));
 if(!notes.length)return previous;
 return previous+(previous?(previous.endsWith('\n\n')?'':previous.endsWith('\n')?'\n':'\n\n'):'')+notes.join('\n');
}
