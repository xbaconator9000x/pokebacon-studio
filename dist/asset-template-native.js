import{newMap,setTile}from './model.js';
import{captureNativeAssembly}from './native-assemblies.js';
export function captureBankTemplate(map,brush){
  const r=map.rom;
  if(!r?.nativeLayerSplit||brush.assetId!==r.atlasId||brush.tileSize!==16||brush.cols>64||brush.rows>64)throw Error('Select complete 16×16 native metatiles on the source atlas.');
  const draft=newMap('Native bank selection',Math.max(8,brush.cols),Math.max(8,brush.rows));draft.rom={...structuredClone(r),sourceCells:undefined,originalBlocks:[]};draft.movement=Array(draft.width*draft.height).fill(null);
  for(let y=0;y<brush.rows;y++)for(let x=0;x<brush.cols;x++){
   const sx=brush.sx+x*16,sy=brush.sy+y*16,id=sy/16*16+sx/16,rule=r.tileDefaults?.[id];
   if(!rule||!Number.isInteger(r.attributes?.[id]))throw Error('No verified native default for metatile '+id+'. Pick it from a native map or use a visual-only copy.');
   setTile(draft,'ground',x,y,{a:brush.assetId,sx,sy,size:16});draft.movement[y*draft.width+x]=structuredClone(rule);
  }
  const t=captureNativeAssembly(draft,{x:0,y:0,w:brush.cols,h:brush.rows},{name:'Bank metatile selection',category:'Tile'});
  delete t.sourceRect;t.sourceBank={assetId:brush.assetId,sx:brush.sx,sy:brush.sy,cols:brush.cols,rows:brush.rows};
  return t;
 }
