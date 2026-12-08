/* Draw list for the Interface designer preview. It follows the exported
 * PBUI_Draw semantics so the preview shows what the engine source will draw:
 * visible unless `visible === false`, bars draw only the filled portion with
 * the element's own fill/stroke, values clamp to max, text is clipped to its box. */
import { glyphPixels, paintFrame } from "./ui-game-assets.js";
export const UI_W = 240, UI_H = 160;
export function uiDrawList(theme, screen, linePitch = 12) {
  const ops = [], c = theme.colours;
  for (const e of screen.elements) {
    if (e.visible === false) continue;
    const fill = c[e.fill], stroke = c[e.stroke];
    if (e.type === "window" || e.type === "button") ops.push({ op: "rect", x: e.x, y: e.y, w: e.width, h: e.height, fill, stroke, frame: e.type === "window" });
    else if (e.type === "bar") {
      const max = e.max || 1, v = Math.max(0, Math.min(e.value || 0, max));
      ops.push({ op: "rect", x: e.x, y: e.y, w: Math.floor((e.width * v) / max), h: e.height, fill, stroke });
    } else if (e.type === "text") {
      String(e.text || "").split("\n").forEach((t, i) => {
        const y = e.y + 10 + i * linePitch;
        if (y - 10 < e.y + e.height) ops.push({ op: "text", x: e.x, y, text: t, fill, clip: { x: e.x, y: e.y, w: e.width, h: e.height } });
      });
    } else if (e.type === "image") ops.push({ op: "image", x: e.x, y: e.y, w: e.width, h: e.height, fill, stroke });
  }
  return ops;
}
// `game` (optional) swaps in the source font and window frame.
export function paintUIDrawList(ctx, ops, ink, game) {
  ctx.imageSmoothingEnabled = false;
  for (const o of ops) {
    ctx.save();
    if (o.op === "text") {
      ctx.beginPath(); ctx.rect(o.clip.x, o.clip.y, o.clip.w, o.clip.h); ctx.clip();
      if (game?.font) {
        // The theme chooses the letter colour; the shadow is the game's usual light grey.
        for (const [x, y, index] of glyphPixels(game.font, o.text)) { ctx.fillStyle = index === 1 ? o.fill : "#d0d0c8"; ctx.fillRect(o.x + x, o.y - 10 + y, 1, 1); }
      } else { ctx.fillStyle = o.fill; ctx.font = "10px monospace"; ctx.fillText(o.text, o.x, o.y); }
    } else if (o.frame && game?.frame && o.w >= 16 && o.h >= 16) {
      // Kept inside the element's own box so what you drag matches what you see.
      ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h);
      paintFrame(ctx, game.frame, o.x, o.y, o.w, o.h);
    } else {
      ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = o.stroke; ctx.lineWidth = 1; ctx.strokeRect(o.x + .5, o.y + .5, o.w - 1, o.h - 1);
      if (o.op === "image") { ctx.fillStyle = ink; ctx.font = "9px monospace"; ctx.fillText("IMAGE", o.x + 4, o.y + 12); }
    }
    ctx.restore();
  }
}
