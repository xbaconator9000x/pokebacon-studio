// Live GBA palette budget for the map being painted. Pure and DOM-free so it can be tested.
import { packColourSets } from './palette-packing.js';

// Match the native artwork exporter: rounded RGB -> BGR555, index 0 reserved for transparency.
export const gbaColour=(r,g,b)=>Math.round(r*31/255)|(Math.round(g*31/255)<<5)|(Math.round(b*31/255)<<10);
export const gbaRGB=c=>[c&31,c>>5&31,c>>10&31].map(v=>Math.round(v*255/31));
export const gbaHex=c=>'#'+gbaRGB(c).map(v=>v.toString(16).padStart(2,'0')).join('');
export function tileColourSets(pixels, width, height) {
  const sets = [], over = [], frequency=new Map(), tiles=[];
  for (let ty = 0; ty + 8 <= height; ty += 8) for (let tx = 0; tx + 8 <= width; tx += 8) {
    const s = new Set(), local=new Map();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const i = ((ty + y) * width + tx + x) * 4;
      if (pixels[i + 3] < 128) continue;
      const c=gbaColour(pixels[i],pixels[i+1],pixels[i+2]);s.add(c);local.set(c,(local.get(c)||0)+1);frequency.set(c,(frequency.get(c)||0)+1);
    }
    if (!s.size) continue;
    const tile={x:tx/8,y:ty/8,colours:s.size,values:[...s].sort((a,b)=>a-b)};tiles.push(tile);
    if (s.size > 15) over.push({...tile,frequency:local}); else sets.push(s);
  }
  return { sets, over, frequency, tiles };
}
export function analysePalettes(pixels,width,height,{limit=13,budgetMs=400}={}){
  const {sets,over,frequency,tiles}=tileColourSets(pixels,width,height);
  const palettes=sets.length?packColourSets(sets,{limit,budgetMs}):[];
  return {palettes:palettes.length,limit,tilesOver15:over.length,state:over.length?'over-colours':palettes.length>limit?'over':palettes.length>=limit-1?'tight':'ok',over,frequency,tiles,paletteBanks:palettes.map(s=>[...s])};
}
// Rank by whole-map visible usage first, since the merge is map-wide. Local
// usage breaks ties for the selected offending tile. These are visible pixels,
// not hidden source artwork, which can still carry that same colour.
export function paletteSwatchUsage(analysis,tile=null){
 const rows=(tile?tile.values:[...analysis.frequency.keys()]).map(colour=>({colour,mapPixels:analysis.frequency.get(colour)||0,tilePixels:tile?tile.frequency.get(colour)||0:null}));
 return rows.sort((a,b)=>a.mapPixels-b.mapPixels||(a.tilePixels??0)-(b.tilePixels??0)||a.colour-b.colour);
}
export function measurePalettes(pixels,width,height,options){const {palettes,limit,tilesOver15,state}=analysePalettes(pixels,width,height,options);return {palettes,limit,tilesOver15,state};}
export function meterLabel(r) {
  if (r.tilesOver15) return `Palettes ${r.palettes}/${r.limit} · ${r.tilesOver15} tile${r.tilesOver15 === 1 ? '' : 's'} over 15 colours`;
  return `Palettes ${r.palettes}/${r.limit}`;
}
export function meterAdvice(r) {
  if (r.state === 'ok') return 'Preview fits this map’s estimated palette budget. Tap to inspect colours.';
  if (r.state === 'tight') return 'Close to the estimated limit. Tap to inspect and merge colours.';
  return 'Tap to inspect the colours and merge them manually. The ROM compiler checks the actual graphics layers and shared tilesets separately.';
}
// Store direct, acyclic original-colour -> retained-colour pairs; never merge transparency.
export function validatePaletteMerges(merges){
  if(merges===undefined)return;
  if(!Array.isArray(merges)||merges.length>32767)throw Error('Invalid map palette merges.');
  const keys=new Set();for(const pair of merges){if(!Array.isArray(pair)||pair.length!==2||pair.some(c=>!Number.isInteger(c)||c<0||c>32767)||pair[0]===pair[1]||keys.has(pair[0]))throw Error('Invalid map palette merge.');keys.add(pair[0]);}
  if(merges.some(([,to])=>keys.has(to)))throw Error('Map palette merges must point directly to a retained colour.');
}
export function mergePaletteColours(merges,from,to){
  validatePaletteMerges(merges);const map=new Map(merges||[]);from=map.get(from)??from;to=map.get(to)??to;
  if(from===to)return [...map];for(const [key,value]of map)if(value===from)map.set(key,to);map.set(from,to);const result=[...map].sort((a,b)=>a[0]-b[0]);validatePaletteMerges(result);return result;
}
export function recolourMapPixels(pixels,merges){
  if(!merges?.length)return 0;const map=new Map(merges);let changed=0;
  for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<128)continue;const to=map.get(gbaColour(pixels[i],pixels[i+1],pixels[i+2]));if(to===undefined)continue;const [r,g,b]=gbaRGB(to);pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;changed++;}return changed;
}
