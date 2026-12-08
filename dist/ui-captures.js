/* Real game screens for the Interface designer. A capture is one 240 × 160 frame
 * taken in Playtest (or a screenshot the user loads). It is kept on this device
 * with the test saves, never inside the project, theme export or engine source. */
import { playtestStorage } from "./playtest-storage.js";

export const CAPTURE_KINDS = [["start", "Start menu"], ["bag", "Bag"], ["battle", "Battle menu"], ["trainer", "Trainer Card"], ["options", "Options"], ["other", "Other screen"]];
const known = (kind) => CAPTURE_KINDS.some(([k]) => k === kind);
export const captureLabel = (kind) => CAPTURE_KINDS.find(([k]) => k === kind)?.[1] || "";

// The screen's own choice wins; otherwise its name picks the matching capture.
export function backdropKind(screen) {
  if (screen.backdrop === "none") return "";
  if (known(screen.backdrop)) return screen.backdrop;
  const name = String(screen.name || "");
  if (/\b(main|start) menu\b/i.test(name)) return "start";
  if (/\bbag\b/i.test(name)) return "bag";
  if (/\bbattle\b/i.test(name)) return "battle";
  if (/\btrainer card\b/i.test(name)) return "trainer";
  if (/\boptions\b/i.test(name)) return "options";
  return "";
}

const key = (projectId, kind) => `screen:${projectId}:${kind}`;
const valid = (image) => typeof image === "string" && image.startsWith("data:image/png;base64,") && image.length < 400000;

export async function readCapture(db, projectId, kind) {
  if (!db || !known(kind)) return "";
  const row = await playtestStorage(db).get(key(projectId, kind));
  return valid(row?.image) ? row.image : "";
}

// An empty image removes the capture.
export async function writeCapture(db, projectId, kind, image) {
  if (!known(kind) || (image && !valid(image))) throw Error("That screen picture could not be stored.");
  if (!db) throw Error("Screen pictures cannot be saved in this browser.");
  await playtestStorage(db).put({ id: key(projectId, kind), image, updatedAt: new Date().toISOString() });
}

const screenCanvas = () => Object.assign(document.createElement("canvas"), { width: 240, height: 160 });

export function framePNG(video) {
  if (video?.width !== 240 || video?.height !== 160) throw Error("Wait for a GBA game screen, then try again.");
  const canvas = screenCanvas(), ctx = canvas.getContext("2d"), data = ctx.createImageData(240, 160);
  data.data.set(video.pixels);
  // Emulator frames may leave alpha at zero; a screen is always opaque.
  for (let i = 3; i < data.data.length; i += 4) data.data[i] = 255;
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}

export function screenshotScale(width, height) {
  const scale = width / 240;
  return Number.isInteger(scale) && scale >= 1 && scale <= 8 && height === 160 * scale ? scale : 0;
}

export async function screenshotPNG(file) {
  if (!file || file.size > 4e6) throw Error("Use a screenshot below 4 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    if (!screenshotScale(bitmap.width, bitmap.height))
      throw Error("Use an uncropped GBA screenshot: 240 × 160 or a whole multiple of it.");
    const canvas = screenCanvas(), ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bitmap, 0, 0, 240, 160);
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

export const loadScreenImage = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
