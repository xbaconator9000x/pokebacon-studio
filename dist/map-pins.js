// Map pins: a dark rounded badge edged in the pin's colour, with a drawn glyph
// for signs, exits, triggers and links, or the note number used in the list.
// Editor annotations only.
const INK = "#17181c";

// Glyphs are drawn in a box from -1 to 1.
const GLYPHS = {
  sign: (c) => {
    c.rect(-0.75, -0.7, 1.5, 0.85);
    c.moveTo(0, 0.15);
    c.lineTo(0, 0.8);
  },
  warp: (c) => {
    c.moveTo(-0.55, 0.75);
    c.lineTo(-0.55, -0.75);
    c.lineTo(0.55, -0.75);
    c.lineTo(0.55, 0.75);
    c.moveTo(-0.85, 0.75);
    c.lineTo(0.85, 0.75);
    c.moveTo(0.18, 0.05);
    c.lineTo(0.2, 0.05);
  },
  trigger: (c) => {
    c.moveTo(0.2, -0.85);
    c.lineTo(-0.5, 0.15);
    c.lineTo(0.05, 0.15);
    c.lineTo(-0.2, 0.85);
    c.lineTo(0.55, -0.15);
    c.lineTo(0, -0.15);
    c.closePath();
  },
  person: (c) => {
    c.arc(0, -0.38, 0.38, 0, Math.PI * 2);
    c.moveTo(-0.7, 0.75);
    c.bezierCurveTo(-0.6, 0.02, 0.6, 0.02, 0.7, 0.75);
  },
};

export const pinGlyph = (marker, hasArt) => (hasArt ? "person" : { warp: "warp", trigger: "trigger", sign: "sign" }[marker.rom?.type] || null);

export function drawPin(c, x, y, { glyph = null, label = "", colour = "#c8f169", size = 8, selected = false } = {}) {
  const box = (r, corner) => {
    c.beginPath();
    c.moveTo(-r + corner, -r);
    c.arcTo(r, -r, r, r, corner);
    c.arcTo(r, r, -r, r, corner);
    c.arcTo(-r, r, -r, -r, corner);
    c.arcTo(-r, -r, r, -r, corner);
    c.closePath();
  };
  c.save();
  c.translate(x, y);
  box(size, size * 0.45);
  c.fillStyle = selected ? colour : INK;
  c.fill();
  c.lineWidth = size * 0.22;
  c.strokeStyle = selected ? "#fff" : colour;
  c.stroke();
  const ink = selected ? INK : "#fff";
  if (glyph && GLYPHS[glyph]) {
    c.scale(size * 0.62, size * 0.62);
    c.beginPath();
    GLYPHS[glyph](c);
    c.lineWidth = 0.24;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = ink;
    c.stroke();
  } else if (label) {
    c.fillStyle = ink;
    c.font = `700 ${size * (label.length > 2 ? 0.8 : 1.08)}px system-ui`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, 0, size * 0.06);
  }
  c.restore();
}
