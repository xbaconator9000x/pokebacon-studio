import {readFieldDialogueMetrics,assertFieldDialogueLayout} from './native-dialogue-composer.js';
import {movementMacroProfile,normalizeMovementStructure} from './source-map-movement-parser.js';
import {crc32} from './zip.js';

// Dialogue edits only: keep every native event instruction, label and movement
// unchanged. These profiles are the exact reviewed R7 early map scripts, with
// literal text bodies and checked movement steps normalized so prior reviewed
// text/movement exports can be reopened. Locked movement actions and all other
// event instructions remain part of the exact structural fingerprint.
const enc=new TextEncoder(),dec=new TextDecoder();
const CHARMAP='charmap.txt';
const profiles=[
 {path:'data/pikayellow/maps/PalletTown_Frlg/scripts.inc',name:'Pallet Town (early Kanto)',size:11580,crc:0xbbe52848},
 // Reviewed combined-campaign scene structure after the catching tutorial and neighbour-house integration.
 {path:'data/pikayellow/maps/PalletTown_Frlg/scripts.inc',name:'Pallet Town (early Kanto)',size:16739,crc:0x2b9e2234},
 {path:'data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc',name:"Professor Oak's Lab (early Kanto)",size:49262,crc:0xcd52056},
 // Exact post-pasture/catch sequence source: all 99 dialogue labels and
 // their preprocessed bytes verified against the retained native build.
 {path:'data/pikayellow/maps/PalletTown_Frlg/scripts.inc',name:'Pallet Town (early Kanto)',size:17861,crc:0x50c5f4d8},
 {path:'data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc',name:"Professor Oak's Lab (early Kanto)",size:55052,crc:0x66e6bd37}
];
const profileFor=path=>profiles.find(p=>p.path===path);
const text=(files,path)=>files.has(path)?dec.decode(files.get(path)):'';
const LABEL=/^[A-Za-z_][A-Za-z0-9_]*$/;
const BLOCK=/^([A-Za-z_][A-Za-z0-9_]*)(:{1,2})\r?\n((?:[ \t]+\.string[ \t]+"(?:\\.|[^"\\\r\n])*"[ \t]*\r?\n)+)/gm;
const LINE=/^[ \t]+\.string[ \t]+"((?:\\.|[^"\\\r\n])*)"[ \t]*\r?$/gm;
const MAX_TEXT=1024;
export function sourceDialogueBlocks(script){
 const rows=[...script.matchAll(BLOCK)].map(m=>({label:m[1],at:m.index+m[0].length-m[3].length,end:m.index+m[0].length,raw:[...m[3].matchAll(LINE)].map(x=>x[1]).join('')}))
  .filter(r=>r.raw.endsWith('$')&&!r.raw.slice(0,-1).includes('$'));
 if(new Set(rows.map(r=>r.label)).size!==rows.length)throw Error('Duplicate source dialogue label.');
 return rows.map(r=>({...r,text:r.raw.slice(0,-1)}));
}
export function normalizeDialogueStructure(script){
 let out=script;
 for(const r of sourceDialogueBlocks(script).reverse())out=out.slice(0,r.at)+'\t.string "$"\n'+out.slice(r.end);
 return out;
}
function reviewedCharmap(files){
 const b=files.get(CHARMAP);
 return b?.length===23512&&crc32(b)===0x19eb33d0;
}
export function inspectSourceDialogue(files,engine){
 if(!files||engine!=='pokeemerald'||!reviewedCharmap(files)||!movementMacroProfile(files))return [];
 const reviewed=[];
 for(const p of profiles){
  if(!files.has(p.path))continue;
  const script=text(files,p.path);
  try{const normalized=enc.encode(normalizeMovementStructure(normalizeDialogueStructure(script),movementMacroProfile(files)));if(normalized.length!==p.size||crc32(normalized)!==p.crc)continue;
  reviewed.push({...p,rows:sourceDialogueBlocks(script)});}catch{}
 }
 return reviewed;
}
export function validateDialogueText(raw,charmap){
 if(typeof raw!=='string'||!raw.length||raw.length>MAX_TEXT||/[\r\n\0"$]/.test(raw))throw Error('Use 1–1,024 characters, dialogue control buttons and curly quotation marks. Literal dollar signs are reserved for End.');
 const glyphs=new Set([...charmap.matchAll(/^'((?:\\.|[^'\\])+)'[ \t]*=/gm)].map(x=>x[1]));
 glyphs.add("'");
 const placeholders=new Set(['PLAYER','RIVAL','STR_VAR_1','STR_VAR_2','STR_VAR_3'].filter(key=>new RegExp('^'+key+'[ \\t]*=[ \\t]*FD[ \\t]+[A-Fa-f0-9]{2}\\b','m').test(charmap)));
 for(let i=0;i<raw.length;){
  if(raw[i]==='\\'){if(!/^[\\][nlp]/.test(raw.slice(i)))throw Error('Only New line, New page and Scroll line codes are supported.');i+=2;continue;}
  if(raw[i]==='{'){const m=/^\{([A-Z0-9_]+)\}/.exec(raw.slice(i));if(!m||!placeholders.has(m[1]))throw Error('Unsupported game text placeholder.');i+=m[0].length;continue;}
  const ch=String.fromCodePoint(raw.codePointAt(i));if(!glyphs.has(ch))throw Error('Character not in this source game font: '+ch);i+=ch.length;
 }
 return raw;
}
export function validateSourceDialogueEdits(s){
 if(s.sourceDialogueEdits===undefined)return;
 const rows=s.sourceDialogueEdits;
 if(!Array.isArray(rows)||rows.length>128)throw Error('Invalid source dialogue edits.');
 const ids=new Set();
 for(const r of rows){
  if(!r||!Object.keys(r).every(k=>['path','label','original','text'].includes(k))||!profileFor(r.path)||typeof r.label!=='string'||!LABEL.test(r.label)||r.label.length>160||typeof r.original!=='string'||r.original.length>MAX_TEXT||typeof r.text!=='string'||!r.text.length||r.text.length>MAX_TEXT)throw Error('Invalid source dialogue edit.');
  const id=r.path+'::'+r.label;if(ids.has(id))throw Error('Duplicate source dialogue edit.');ids.add(id);
 }
}
export function queueSourceDialogueEdit(settings,files,engine,path,label,raw){
 const profile=inspectSourceDialogue(files,engine).find(p=>p.path===path),row=profile?.rows.find(r=>r.label===label);
 if(!row)throw Error('This native dialogue block is not reviewed.');
 validateDialogueText(raw,text(files,CHARMAP));
 const edits=(settings.sourceDialogueEdits||[]).filter(r=>r.path!==path||r.label!==label);
 if(raw!==row.text){assertFieldDialogueLayout(raw,readFieldDialogueMetrics(files));edits.push({path,label,original:row.text,text:raw});}
 validateSourceDialogueEdits({sourceDialogueEdits:edits});return edits;
}
export function applySourceDialogueEdits(original,files,engine,settings){
 validateSourceDialogueEdits(settings);
 if(!settings.sourceDialogueEdits?.length)return files;
 const before=inspectSourceDialogue(original,engine),current=inspectSourceDialogue(files,engine),out=new Map(files);
 if(!before.length||!current.length)throw Error('Source dialogue structure or character map differs from the reviewed source.');
 for(const p of before){
  const edits=settings.sourceDialogueEdits.filter(r=>r.path===p.path);if(!edits.length)continue;
  const live=current.find(x=>x.path===p.path);if(!live)throw Error('Source dialogue structure has changed.');
  const replacements=[];
  for(const edit of edits){
   const r=p.rows.find(x=>x.label===edit.label),now=live.rows.find(x=>x.label===edit.label);
   if(!r||!now||r.text!==edit.original||now.text!==edit.original)throw Error('Original dialogue differs: '+edit.label);
   validateDialogueText(edit.text,text(files,CHARMAP));
   assertFieldDialogueLayout(edit.text,readFieldDialogueMetrics(files));
   replacements.push({...now,replacement:'\t.string "'+edit.text+'$"\n'});
  }
  let updated=text(files,p.path);
  for(const r of replacements.sort((a,b)=>b.at-a.at))updated=updated.slice(0,r.at)+r.replacement+updated.slice(r.end);
  out.set(p.path,enc.encode(updated));
 }
 if(settings.sourceDialogueEdits.some(e=>!before.some(p=>p.path===e.path)))throw Error('Source dialogue profile missing.');
 return out;
}
