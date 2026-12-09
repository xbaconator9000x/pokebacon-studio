/* Draw list for the Interface designer preview. It follows the exported
 * PBUI_Draw semantics so the preview shows what the engine source will draw:
 * visible unless `visible === false`, bars draw only the filled portion with
 * the element's own fill/stroke, values clamp to max, text is clipped to its box. */
import { glyphPixels, paintFrame } from "./ui-game-assets.js";
import { STAND_IN_FONT, STAND_IN_FRAME } from "./ui-gba.js";
export const UI_W = 240, UI_H = 160;
export function uiDrawList(theme, screen, linePitch = 12) {
  const ops = [], c = theme.colours;
  for (const e of screen.elements) {
    if (e.visible === false) continue;
    const fill = c[e.fill], stroke = c[e.stroke];
    if (e.type === "window" || e.type === "button") ops.push({ op: "rect", x: e.x, y: e.y, w: e.width, h: e.height, fill, stroke, frame: e.type === "window", key: e.fill });
    else if (e.type === "bar") {
      const max = e.max || 1, v = Math.max(0, Math.min(e.value || 0, max));
      ops.push({ op: "rect", x: e.x, y: e.y, w: Math.floor((e.width * v) / max), h: e.height, fill, stroke });
    } else if (e.type === "text") {
      String(e.text || "").split("\n").forEach((t, i) => {
        const y = e.y + 10 + i * linePitch;
        if (y - 10 < e.y + e.height) ops.push({ op: "text", x: e.x, y, text: t, fill, key: e.fill, clip: { x: e.x, y: e.y, w: e.width, h: e.height } });
      });
    } else if (e.type === "image") ops.push({ op: "image", x: e.x, y: e.y, w: e.width, h: e.height, fill, stroke });
  }
  return ops;
}
// Light letters take a dark shadow, dark letters the game's usual light grey.
const shadowFor = (colour) => {
  const n = /^#([0-9a-f]{6})$/i.exec(colour)?.[1];
  const light = n && [0, 2, 4].reduce((sum, i, k) => sum + parseInt(n.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) > 170;
  return light ? "#606060" : "#d0d0c8";
};
const paintText = (ctx, font, text, x, y, colour, shadow = shadowFor(colour)) => {
  for (const [dx, dy, index] of glyphPixels(font, text)) { ctx.fillStyle = index === 1 ? colour : shadow; ctx.fillRect(x + dx, y + dy, 1, 1); }
};
// `game` (optional) swaps the stand-in font and window frame for the source ones.
// `inks` (optional) is the game's own colours, from previewInks.
export function paintUIDrawList(ctx, ops, ink, game, inks) {
  ctx.imageSmoothingEnabled = false;
  for (const o of ops) {
    const fill = (o.op !== "text" && inks?.fill[o.key]) || o.fill;
    ctx.save();
    if (o.op === "text") {
      ctx.beginPath(); ctx.rect(o.clip.x, o.clip.y, o.clip.w, o.clip.h); ctx.clip();
      // The theme chooses the letter colour, unless the game's own pair applies.
      paintText(ctx, game?.font || STAND_IN_FONT, o.text, o.x, o.y - 10, ...(inks?.text[o.key] || [o.fill]));
    } else if (o.frame && o.w >= 16 && o.h >= 16) {
      // Kept inside the element's own box so what you drag matches what you see.
      // The stand-in frame has rounded corners, so its fill is inset to match.
      const inset = game?.frame ? 0 : 2;
      ctx.fillStyle = fill; ctx.fillRect(o.x + inset, o.y + inset, o.w - inset * 2, o.h - inset * 2);
      paintFrame(ctx, game?.frame || STAND_IN_FRAME, o.x, o.y, o.w, o.h);
    } else {
      ctx.fillStyle = fill; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = o.stroke; ctx.lineWidth = 1; ctx.strokeRect(o.x + .5, o.y + .5, o.w - 1, o.h - 1);
      if (o.op === "image") paintText(ctx, STAND_IN_FONT, "IMG", o.x + Math.max(1, (o.w - 17) >> 1), o.y + ((o.h - 16) >> 1), ink);
    }
    ctx.restore();
  }
}
