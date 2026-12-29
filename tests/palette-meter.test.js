import test from 'node:test';
import assert from 'node:assert/strict';
import { tileColourSets, measurePalettes, meterLabel } from '../dist/palette-meter.js';

function img(w, h, fill) { const p = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y); p.set(c, (y * w + x) * 4); } return p; }

test('a flat image uses one palette', () => {
  const r = measurePalettes(img(32, 32, () => [10, 200, 40, 255]), 32, 32);
  assert.equal(r.palettes, 1); assert.equal(r.state, 'ok'); assert.equal(meterLabel(r), 'Palettes 1/13');
});
test('transparent tiles are ignored', () => {
  assert.equal(tileColourSets(img(16, 16, () => [0, 0, 0, 0]), 16, 16).sets.length, 0);
});
test('tiles with more than 15 colours are reported', () => {
  const r = measurePalettes(img(8, 8, (x, y) => [x * 32, y * 32, 0, 255]), 8, 8);
  assert.equal(r.tilesOver15, 1); assert.equal(r.state, 'over-colours');
});
test('many distinct tiles exceed the palette limit', () => {
  const r = measurePalettes(img(8 * 20, 8, x => { const t = Math.floor(x / 8); return [t * 12, 255 - t * 12, 0, 255]; }), 160, 8, { limit: 13 });
  assert.equal(r.palettes, 2); // 20 flat tiles = 20 colours, 15 per palette
  const wide = img(8 * 40, 8, (x, y) => { const t = Math.floor(x / 8), k = (y * 8 + x % 8) % 15; return [(t * 40 + k * 3) % 256, (t * 7 + k * 17) % 256, (k * 29 + t) % 256, 255]; });
  assert.ok(measurePalettes(wide, 320, 8).palettes > 13);
});

import {analysePalettes,gbaColour,gbaHex,mergePaletteColours,recolourMapPixels,validatePaletteMerges,paletteSwatchUsage} from '../dist/palette-meter.js';
import {newProject,validateProject} from '../dist/model.js';
import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
test('preview exposes exact native-rounded 8×8 swatches and locations',()=>{
 const p=img(16,8,(x,y)=>[x<8?0:(x%8)*32,y*32,0,255]);const result=analysePalettes(p,16,8);
 assert.deepEqual(result.over.map(t=>[t.x,t.y,t.colours]),[[1,0,64]]);assert.equal(result.over[0].values.length,64);
 assert.equal(gbaColour(7,7,7),1|1<<5|1<<10);assert.equal(gbaHex(24276),'#a5b5bd');
});
test('merges are explicit, persistent, undoable, map-local and never affect transparent pixels',()=>{
 const a=gbaColour(164,180,189),b=gbaColour(139,156,164),c=gbaColour(16,24,32),merges=mergePaletteColours([],a,b);
 const p=new Uint8ClampedArray([164,180,189,255,139,156,164,255,164,180,189,0,164,180,189,127]);
 assert.equal(recolourMapPixels(p,merges),1);assert.deepEqual([...p],[140,156,165,255,139,156,164,255,164,180,189,0,164,180,189,127]);
 const chain=mergePaletteColours(merges,b,c);assert.deepEqual(new Map(chain),new Map([[a,c],[b,c]]));assert.throws(()=>validatePaletteMerges([[a,b],[b,a]]),/retained/);
 const project=newProject('Test');const map=project.maps[0];const before=captureEdit(project);map.paletteMerges=merges;const edit=finishEdit(project,before);validateProject(structuredClone(project));applyEdit(project,edit);assert.equal(map.paletteMerges,undefined);applyEdit(project,edit,true);assert.deepEqual(map.paletteMerges,merges);
});

test('ranks rare map colours and reports exact local and visible map usage',()=>{
 const p=img(16,8,(x,y)=>x<8?[x*32,y*32,0,255]:[0,0,0,255]);const r=analysePalettes(p,16,8),tile=r.over[0],rows=paletteSwatchUsage(r,tile);
 assert.equal(rows.length,64);assert.equal(rows[0].mapPixels,1);assert.equal(rows[0].tilePixels,1);assert.deepEqual(rows.at(-1),{colour:0,mapPixels:65,tilePixels:1});
 assert.equal(paletteSwatchUsage(r).at(-1).tilePixels,null);assert.equal([...tile.frequency.values()].reduce((a,b)=>a+b,0),64);
});

test('visible swatch count excludes covered pixels but map-local merges recolour them when exposed',()=>{
 const from=gbaColour(255,0,0),to=gbaColour(0,255,0),green=[0,255,0,255],red=[255,0,0,255],cover=[255,0,255,255];
 // One visible red pixel and 64 red pixels fully covered by an opaque second tile.
 const source=img(16,8,(x,y)=>x>=8||x===0&&y===0?red:green);
 const original=source.slice();
 const composite=(art,covered)=>img(16,8,(x,y)=>x>=8&&covered?cover:art.slice((y*16+x)*4,(y*16+x+1)*4));
 const visible=analysePalettes(composite(source,true),16,8);
 assert.equal(paletteSwatchUsage(visible).find(s=>s.colour===from).mapPixels,1);
 const mapA=source.slice(),mapB=source.slice();
 assert.equal(recolourMapPixels(mapA,mergePaletteColours([],from,to)),65);
 assert.equal(analysePalettes(composite(mapA,true),16,8).frequency.get(from),undefined);
 assert.equal(analysePalettes(composite(mapA,false),16,8).frequency.get(to),128);
 assert.equal(analysePalettes(composite(mapB,false),16,8).frequency.get(from),65);
 assert.deepEqual(source,original);
 assert.deepEqual(mapB,original);
});
