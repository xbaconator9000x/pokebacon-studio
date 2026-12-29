// Composite portable preview only: never write native palette bank indices.
import {packColourSets} from './palette-packing.js';
// Native provenance alone in an exported portable map is not an attachment.
export const portablePaletteRemapAllowed=(map,project,romSession)=>!(project?.sourceEngine?.archiveId||(romSession&&map?.rom?.sourceId===romSession.id));
const key=s=>[...s].sort((a,b)=>a-b).join(',');
const valid=t=>t.values.length<=15;
const uniqueSets=tiles=>[...new Map(tiles.filter(valid).map(t=>[key(t.values),new Set(t.values)])).values()];
export function paletteBankAssignments(tiles,banks){const rows=banks.map((values,index)=>({index,values:[...values].sort((a,b)=>a-b),tiles:[]}));const sets=rows.map(r=>new Set(r.values));for(const tile of tiles){if(!valid(tile))continue;const i=sets.findIndex(s=>tile.values.every(c=>s.has(c)));if(i<0)throw Error('A palette assignment omitted a subtile.');rows[i].tiles.push({x:tile.x,y:tile.y});}return rows;}
// Existing packing has already merged every compatible pair. Try alternative
// assignment(s) with no changed pixels, not a fictitious second merge pass.
export function improvePalettePacking(analysis,{budgetMs=250}={}){
 const baseline=analysis.paletteBanks.map(b=>[...b]);if(baseline.length<2)return {before:baseline.length,after:baseline.length,banks:baseline,improved:false};
 const sets=uniqueSets(analysis.tiles);if(sets.length>512)return {before:baseline.length,after:baseline.length,banks:baseline,improved:false,bounded:true};
 const candidate=packColourSets(sets,{limit:baseline.length-1,budgetMs,tries:240}).map(s=>[...s]);
 const banks=candidate.length<baseline.length?candidate:baseline;paletteBankAssignments(analysis.tiles,banks);return {before:baseline.length,after:banks.length,banks,improved:banks.length<baseline.length};
}
const distance=(a,b)=>{const r=(a&31)-(b&31),g=(a>>5&31)-(b>>5&31),bl=(a>>10&31)-(b>>10&31);return Math.sqrt(r*r+g*g+bl*bl);};
// Only examine nearby BGR555 colours, bounded by number of rare colours,
// candidate pairs, unique subtiles and total elapsed time. No automatic edits.
export function suggestPaletteConsolidations(analysis,{budgetMs=300,maxResults=5,maxPairs=24,maxDistance=3}={}){
 const colours=[...analysis.frequency.keys()];if(colours.length>4096||analysis.tiles.length>25600)return {suggestions:[],checked:0,bounded:true};
 const shapeCounts=new Map();for(const tile of analysis.tiles){const k=key(tile.values),old=shapeCounts.get(k);if(old)old.count++;else shapeCounts.set(k,{values:tile.values,count:1});}const shapes=[...shapeCounts.values()];if(shapes.length>512)return {suggestions:[],checked:0,bounded:true};
 const rare=colours.slice().sort((a,b)=>analysis.frequency.get(a)-analysis.frequency.get(b)||a-b).slice(0,24);const candidates=[];
 for(const from of rare){const neighbours=colours.filter(to=>to!==from&&analysis.frequency.get(to)>=analysis.frequency.get(from)).map(to=>({to,d:distance(from,to)})).filter(r=>r.d<=maxDistance).sort((a,b)=>a.d-b.d||analysis.frequency.get(b.to)-analysis.frequency.get(a.to)||a.to-b.to).slice(0,2);for(const {to,d} of neighbours)candidates.push({from,to,d,pixels:analysis.frequency.get(from)});}
 candidates.sort((a,b)=>a.d-b.d||a.pixels-b.pixels||a.from-b.from||a.to-b.to);const start=Date.now(),suggestions=[];let checked=0;
 for(const c of candidates.slice(0,maxPairs)){if(checked&&Date.now()-start>=budgetMs)break;const affected=shapes.reduce((n,t)=>n+(t.values.includes(c.from)?t.count:0),0);const tiles=shapes.map(t=>({...t,values:t.values.includes(c.from)?[...new Set(t.values.map(v=>v===c.from?c.to:v))]:t.values}));const over=tiles.reduce((n,t)=>n+(!valid(t)?t.count:0),0);const banks=packColourSets(uniqueSets(tiles),{limit:Math.max(1,analysis.palettes-1),tries:32,budgetMs:Math.min(25,Math.max(1,budgetMs-(Date.now()-start)))}).length;checked++;
  if(over<=analysis.tilesOver15&&banks<analysis.palettes||over<analysis.tilesOver15&&banks<=analysis.palettes)suggestions.push({...c,banks,over,affected});
 }
 suggestions.sort((a,b)=>a.over-b.over||a.banks-b.banks||a.d-b.d||a.pixels-b.pixels||a.from-b.from);return {suggestions:suggestions.slice(0,maxResults),checked,bounded:checked<candidates.length};
}
