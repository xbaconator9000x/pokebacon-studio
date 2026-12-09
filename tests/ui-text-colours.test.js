import test from "node:test";
import assert from "node:assert/strict";
import { STANDARD, findTextColours, sourceTextColours, previewInks } from "../dist/ui-text-colours.js";
import { uiDrawList, paintUIDrawList } from "../dist/ui-preview.js";
import { UI_TEMPLATES, newUITheme } from "../dist/ui-theme.js";
import { drawOptionsScreen } from "../dist/options-screen.js";

const bgr = (r, g, b) => r | (g << 5) | (b << 10);
// Transparent, white, dark grey, light grey, red, light red, green, light green, blue, light blue.
const TEXT = [0, bgr(31, 31, 31), bgr(12, 12, 12), bgr(26, 26, 25), bgr(28, 1, 1), bgr(31, 23, 14), bgr(4, 19, 1), bgr(22, 30, 19), bgr(3, 11, 25), bgr(20, 24, 30)];

// Synthetic ROM: nothing but a game code and hand-written palettes. No game data.
function rom(palettes, code = "BPEE") {
  const bytes = new Uint8Array(0x2000), view = new DataView(bytes.buffer);
  bytes.set([...code].map((c) => c.charCodeAt(0)), 0xac);
  palettes.forEach((p, n) => p.forEach((v, i) => view.setUint16(0x400 + n * 0x100 + i * 2, v, true)));
  return bytes;
}

test("the standard colours are what a stock palette reads as", () => {
  assert.deepEqual(findTextColours(rom([TEXT, TEXT])), { ...STANDARD });
});

test("a recoloured build reads as itself, and disagreeing palettes give nothing", () => {
  const mine = TEXT.slice();
  mine[2] = bgr(8, 8, 10);
  assert.equal(findTextColours(rom([mine])).ink, "#424252");
  assert.equal(findTextColours(rom([TEXT, mine])), null);
});

test("unknown ROMs and other palettes are refused", () => {
  assert.equal(findTextColours(rom([TEXT], "AXVE")), null);
  const noRed = TEXT.slice();
  noRed[4] = bgr(1, 1, 28);
  assert.equal(findTextColours(rom([noRed])), null);
  assert.equal(findTextColours(rom([])), null);
  assert.equal(findTextColours(null), null);
});

test("attached source palettes are read from the text window folder only", () => {
  const lines = TEXT.concat([0, 0, 0, 0, 0, 0]).map((v) => [0, 5, 10].map((s) => ((v >> s) & 31) << 3).join(" "));
  const pal = new TextEncoder().encode(["JASC-PAL", "0100", "16", ...lines].join("\r\n") + "\r\n");
  assert.deepEqual(sourceTextColours(new Map([["graphics/text_window/std.pal", pal]])), { ...STANDARD });
  assert.equal(sourceTextColours(new Map([["graphics/pokemon/std.pal", pal]])), null);
  assert.equal(sourceTextColours(null), null);
});

test("game screens print in the game's pairs unless the theme colour was changed", () => {
  const defaults = newUITheme().colours;
  assert.equal(previewInks(undefined, defaults, defaults), null);
  const inks = previewInks("options-rse", defaults, defaults);
  assert.deepEqual(inks.text.ink, [STANDARD.ink, STANDARD.shadow]);
  assert.deepEqual(inks.text.danger, [STANDARD.red, STANDARD.redShadow]);
  assert.deepEqual(inks.text.paper, [STANDARD.white, STANDARD.ink]);
  assert.equal(inks.fill.paper, "#ffffff");
  const mine = previewInks("options-rse", { ...defaults, ink: "#112233", paper: "#445566" }, defaults);
  assert.equal(mine.text.ink, undefined);
  assert.deepEqual(mine.fill, {});
  // Battle windows keep their own pair whatever the ROM's text palette says.
  const battle = previewInks("battlemenu-rse", defaults, defaults, { ...STANDARD, ink: "#000000" });
  assert.deepEqual(battle.text.ink, ["#484848", "#d0d0c8"]);
});

test("the preview paints letters, shadows and windows with those colours", () => {
  const theme = { ...newUITheme(), screens: [UI_TEMPLATES.options("rse")] }, screen = theme.screens[0];
  const used = new Set();
  let fillStyle;
  const painter = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, strokeRect() {}, set fillStyle(v) { fillStyle = v; }, fillRect() { used.add(fillStyle); } };
  paintUIDrawList(painter, uiDrawList(theme, screen), theme.colours.ink, null, previewInks(screen.scene, theme.colours, newUITheme().colours));
  for (const colour of [STANDARD.ink, STANDARD.shadow, STANDARD.red, STANDARD.redShadow, "#ffffff"]) assert.ok(used.has(colour), colour);
  for (const colour of ["ink", "danger", "paper"]) assert.ok(!used.has(theme.colours[colour]), colour);
});

test("the Options editor gives the chosen value its own shadow", () => {
  const windows = { title: { left: 2, top: 1, width: 26, height: 2 }, list: { left: 2, top: 5, width: 26, height: 14 } };
  const out = new Uint8ClampedArray(240 * 160 * 4);
  drawOptionsScreen(out, {
    screen: { game: "emerald", windows },
    frame: { pixels: new Uint8Array(576), colours: Array(16).fill("#000000") },
    glyphs: () => ({ width: 2, pixels: [[0, 0, 1], [1, 0, 2]] }),
  });
  const has = (r, g, b) => { for (let i = 0; i < out.length; i += 4) if (out[i] === r && out[i + 1] === g && out[i + 2] === b) return true; return false; };
  assert.ok(has(0xff, 0xbd, 0x73));
});
