/* A synthetic ROM holding health boxes, their colour rows and the HP and EXP
 * bar tiles. No game data. */
import { barData } from "../../dist/battle-bars.js";
import { compressSpriteLZ, encodeSpritePalette } from "../../dist/native-sprites.js";

const BASE = 0x08000000;
const SHEETS = 0x300, TEMPLATES = 0x400, PALETTE_ROW = 0x500, BOX_COLOURS = 0x800;
export const BAR_ROW = PALETTE_ROW + 8, BAR_COLOURS = 0x840, BAR_TILES = 0x4000;

export const colours = (seed) => Array.from({ length: 16 }, (_, i) => "#" + [(i * 16 * seed) % 256, 255 - i * 16, (i * 40) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));

// Rows 2 to 4 are the bar: colour 5 when empty, `fill` when full.
export const barPicture = (fill) => Array.from({ length: 128 }, (_, i) => {
  const y = i >> 4;
  return y >= 2 && y < 5 ? ((i & 15) < 8 ? 5 : fill) : 7;
});

export function healthRom({ game = "BPEE", bars = true, barRow = true } = {}) {
  const bytes = new Uint8Array(0x40000).fill(255), view = new DataView(bytes.buffer);
  bytes.fill(0, 0, 0xc000);
  bytes.set([...game].map((c) => c.charCodeAt(0)), 0xac);
  const addresses = [0x1000, 0x1800, 0x2000, 0x2000, 0x2800, 0x2800], sizes = [0x1000, 0x800, 0x800, 0x800, 0x800, 0x800], tags = [10, 11, 10, 12, 11, 13];
  addresses.forEach((address, i) => {
    bytes.set(compressSpriteLZ(new Uint8Array(sizes[i]).fill((i + 1) * 17)), address);
    view.setUint32(SHEETS + i * 8, BASE + address, true);
    view.setUint16(SHEETS + i * 8 + 4, sizes[i], true);
    view.setUint16(SHEETS + i * 8 + 6, tags[i], true);
  });
  view.setUint16(TEMPLATES, tags[0], true);
  view.setUint16(TEMPLATES + 2, 20, true);
  [BASE + 0x600, BASE + 0x604, 0, BASE + 0x608, BASE + 0x701].forEach((v, f) => view.setUint32(TEMPLATES + 4 + f * 4, v, true));
  const row = (at, address, tag) => {
    view.setUint32(at, BASE + address, true);
    view.setUint32(at + 4, tag, true);
  };
  bytes.set(encodeSpritePalette(colours(1)), BOX_COLOURS);
  row(PALETTE_ROW, BOX_COLOURS, 20);
  bytes.set(encodeSpritePalette(colours(2)), BAR_COLOURS);
  if (barRow) row(BAR_ROW, BAR_COLOURS, 21);
  if (bars) [[0, 1], [9, 2], [44, 3], [53, 4]].forEach(([tile, fill]) => bytes.set(barData(barPicture(fill)), BAR_TILES + tile * 32));
  return bytes;
}
