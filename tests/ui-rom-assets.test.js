import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import { readRomAssets } from "../dist/ui-rom-assets.js";
import { glyphSource } from "../dist/start-menu-ui.js";
import { glyphPixels } from "../dist/ui-game-assets.js";
import { findGameFonts } from "../dist/bag-screen.js";

const BASE = 0x08000000, FONT = 0x20000, TABLE = 0x3000, TILES = 0x4000, PALETTES = 0x8000;
const A = 0xbb;

// Synthetic ROM: a drawn font (width table either side of its glyphs) and the
// twenty-frame table. No game data.
function rom({ game = "BPEE", after = false, wide = 6, top = 3, tall = 9, frames = 20 } = {}) {
  const bytes = new Uint8Array(0x40000), view = new DataView(bytes.buffer);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  const widths = after ? FONT + 0x8000 : FONT, glyphs = after ? FONT : FONT + 0x200;
  const put = (glyph, x, y, shade) => {
    const at = glyphs + glyph * 64 + (y >> 3) * 32 + (x >> 3) * 16 + (y & 7) * 2;
    view.setUint16(at, view.getUint16(at, true) | (shade << (14 - 2 * (x & 7))), true);
  };
  for (let glyph = A; glyph < A + 26; glyph++) {
    bytes[widths + glyph] = wide;
    for (let y = top; y < top + tall; y++) {
      put(glyph, 0, y, 1);
      put(glyph, wide - 2, y, 1);
      put(glyph, wide - 1, y, 2);
    }
  }
  bytes[widths + 0x5c] = 4; // "(" in the second part of the map
  for (let f = 0; f < frames; f++) {
    view.setUint32(TABLE + f * 8, BASE + TILES + f * 0x120, true);
    view.setUint32(TABLE + f * 8 + 4, BASE + PALETTES + f * 32, true);
    for (let c = 0; c < 16; c++) view.setUint16(PALETTES + f * 32 + c * 2, (c * 1057 + f) & 0x7fff, true);
    bytes.fill(0x21, TILES + f * 0x120, TILES + (f + 1) * 0x120);
  }
  return bytes;
}

for (const after of [false, true])
  test(`reads the font with its width table ${after ? "after" : "before"} the glyphs`, () => {
    const { font } = readRomAssets(rom({ after }));
    assert.equal(font.widths[A], 6);
    const pixels = glyphPixels(font, "AB");
    assert.ok(pixels.some(([x, y, shade]) => x === 0 && y === 3 && shade === 1));
    assert.ok(pixels.some(([x, y, shade]) => x === 5 && y === 3 && shade === 2));
    // The second letter starts one advance along.
    assert.ok(pixels.some(([x, y]) => x === 6 && y === 3));
    assert.equal(font.charmap.get("("), 0x5c);
    assert.equal(font.charmap.get(" "), 0);
    assert.equal(font.lineHeight, 0);
    const editor = glyphSource(rom({ game: after ? "BPRE" : "BPEE", after }));
    assert.equal(editor.own, true);
    assert.deepEqual(editor.glyphs("AB"), {width:12,pixels});
  });

test("takes the shorter cut of the normal font when there is no taller one", () => {
  assert.ok(readRomAssets(rom({ tall: 10 })).font);
  assert.ok(readRomAssets(rom({ tall: 9 })).font);
  assert.equal(readRomAssets(rom({ tall: 7, frames: 0 })), null);
});

test("the Emerald frame comes with its colours, or a saved recolour", () => {
  const bytes = rom();
  const { frame } = readRomAssets(bytes);
  assert.deepEqual([frame.sheet.width, frame.sheet.height, frame.sheet.pixels.length], [24, 24, 576]);
  assert.deepEqual([...new Set(frame.sheet.pixels)].sort(), [1, 2]);
  assert.equal(frame.sheet.palette.length, 16);
  const mine = Array(16).fill("#123456");
  assert.deepEqual(readRomAssets(bytes, mine).frame.sheet.palette, mine);
  assert.deepEqual(readRomAssets(bytes).frame.sheet.palette, frame.sheet.palette);
});

test("FireRed takes the font only", () => {
  const found = readRomAssets(rom({ game: "BPRE" }));
  assert.ok(found.font);
  assert.equal(found.frame, null);
});

test("anything unfamiliar is left as a stand-in", () => {
  assert.equal(readRomAssets(rom({ game: "AXVE" })), null);
  assert.equal(readRomAssets(null), null);
  assert.equal(readRomAssets(new Uint8Array(0x400)), null);
  // A font of another size is not taken for the normal one.
  assert.equal(readRomAssets(rom({ wide: 5, frames: 0 })), null);
  assert.equal(readRomAssets(rom({ top: 5, frames: 0 })), null);
  assert.equal(readRomAssets(rom({ wide: 5 })).font, null);
  assert.equal(glyphSource(rom({game:"BPRE",wide:5})).own,false);
  assert.ok(glyphSource(rom({game:"BPRE",wide:5})).glyphs("Trainer").pixels.length);
});

test("the Bag screen font search still looks after the width table by default", () => {
  assert.equal(findGameFonts(rom())[0].address, FONT);
  assert.equal(findGameFonts(rom({ after: true }), -0x8000)[0].address, FONT + 0x8000);
});

// Exact owner-supplied FireRed US 1.0: independently decode the reviewed
// native normal glyph bank, not through the preview's chosen font helper.
// The old width-before-only path fails this backwards-table witness.
test("exact FireRed layout glyphs match its backward normal font bank", {skip:!process.env.PB_LAYOUT_FONT_ROM},()=>{
 const b=new Uint8Array(fs.readFileSync(process.env.PB_LAYOUT_FONT_ROM));
 assert.equal(createHash("sha256").update(b).digest("hex"),"3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac");
 const source=glyphSource(b),view=new DataView(b.buffer);assert.equal(source.own,true);
 const symbols={" ":0,"é":0x1b,":":0xf0,"₽":0xb7,".":0xad,"▶":0xef};
 for(const word of ["TRAINER CARD","OPTION","POKéDEX","1:05","₽3000","▶BAG"]){
  let width=0;const pixels=[];
  for(const c of word){const code=c>="A"&&c<="Z"?0xbb+c.charCodeAt(0)-65:c>="0"&&c<="9"?0xa1+Number(c):symbols[c];assert.ok(Number.isInteger(code));
   const w=b[0x1fb100+code];for(let y=0;y<16;y++)for(let x=0;x<w;x++){
    const at=0x1f3100+code*64+(y>>3)*32+(x>>3)*16+(y&7)*2,v=(view.getUint16(at,true)>>(14-2*(x&7)))&3;
    if(v===1||v===2)pixels.push([width+x,y,v]);
   }width+=w;
  }
  assert.deepEqual(source.glyphs(word),{width,pixels},word);
 }
});
