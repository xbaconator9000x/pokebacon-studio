// Export should never stop at a question the editor can answer itself.
// needsEscalation: the failure is one the export dialog would have asked the user to fix by ticking
// "static tiles" or "prepare shared palettes". The export retries with both on, and says so.
const ASKS_FOR_STATIC_OR_PALETTES = /palette|static (art|tile)|graphics space|colou?rs? (would|do not|cannot)|reduce artwork|Prepare shared native/i;
export function needsEscalation(error) {
  if (!error) return false;
  if (error.paletteConstraint || error.nativePackStale) return true;
  return ASKS_FOR_STATIC_OR_PALETTES.test(String(error.message || ''));
}
export const AUTO_FIT_NOTE = 'To fit this artwork the export automatically used static tiles on the edited maps and shared GBA palettes. Colours that did not fit were matched to the nearest available GBA colours. Check the map previews above.';
