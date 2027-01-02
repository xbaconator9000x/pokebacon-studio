// What this project is working with right now, in plain words. Presentation only.
// Portable = no ROM and no source needed; ROM = a GBA file is open this session;
// Source = a decomp archive is attached to the project. They can be combined.
export const CONTEXT_KINDS=Object.freeze(['portable','rom','source','both']);
const short=n=>String(n||'').length>32?String(n).slice(0,29)+'…':String(n||'');
export function projectContext({romName='',romMaps=false,source=null,sourceStored=true,romMatched=true}={}){
 const hasROM=!!romName,hasSource=!!source,missing=hasSource&&!sourceStored,foreignROM=hasROM&&romMaps&&!romMatched;
 const kind=hasROM&&hasSource?'both':hasROM?'rom':hasSource?'source':'portable';
 const parts=[];
 if(hasROM)parts.push(foreignROM?'Different ROM loaded':'ROM loaded');
 else if(romMaps)parts.push('ROM needs reopening');
 if(hasSource)parts.push(missing?'Source needs reattaching':'Source attached');
 const label=parts.length?parts.join(' + '):'Portable project';
 const lines=[],next=[];
 if(!hasROM&&!hasSource&&!romMaps){
  lines.push('Maps, sprites and art work here without a ROM. Exporting gives you an editable backup, not a playable game.');
  next.push('Open a GBA ROM to save a playable copy, or attach a source project from Engine & source.');
 }
 if(hasROM)lines.push('ROM open: '+short(romName)+'. Your original file is never changed.');
 if(foreignROM)next.push('The open ROM is not the source bound to every imported ROM map. Open the matching ROM before exporting those maps.');
 if(!hasROM&&romMaps)next.push('This project has maps from a ROM. Open the same ROM again before you save a playable copy.');
 if(hasSource&&!missing)lines.push('Source attached: '+short(source.name)+'. Source changes take effect when you rebuild it.');
 if(missing){lines.push('The matching source archive is missing or failed verification on this device, so source tools cannot run yet. Your maps and art are untouched.');next.push('Attach the same source project again from Engine & source.');}
 return{kind,label,missing,foreignROM,lines,next,needs:[
  {feature:'Maps, sprites, tiles and art',requires:'Nothing extra',ready:true},
  {feature:'Playable ROM export and ROM game data',requires:'Open a GBA ROM',ready:hasROM&&!foreignROM},
  {feature:'Engine switches and source builds',requires:'Attach a source project',ready:hasSource&&!missing}]};
}
export function backupLine(iso,now=Date.now()){
 const t=Date.parse(iso||'');if(!Number.isFinite(t))return 'No backup saved from this device yet.';
 const mins=Math.max(0,Math.round((now-t)/60000));
 return 'Last backup: '+(mins<1?'just now':mins<60?mins+' minute'+(mins===1?'':'s')+' ago':mins<1440?Math.round(mins/60)+' hour'+(Math.round(mins/60)===1?'':'s')+' ago':new Date(t).toLocaleDateString('en-AU'))+'.';
}

export function restoredProjectName(name,names){if(!names.has(name))return name;for(let i=1;i<=10000;i++){const suffix=i===1?' (restored)':' (restored '+i+')',candidate=name.slice(0,120-suffix.length)+suffix;if(!names.has(candidate))return candidate;}throw Error('Choose a different project name.');}
