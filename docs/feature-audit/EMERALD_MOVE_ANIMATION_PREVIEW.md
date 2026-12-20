# Preview move animations in original US Emerald

Open **Game data → Moves → Scratch or Tackle → Battle animation → Preview animation**.
Try the original animation or select Thunderbolt, Ember or Water Gun before pressing Preview.
Scratch's original impact strength, steps and spacing use the current form values.
You do not need to save the move or export a ROM first. Stop discards the active preview.

This plays the native animation in a fixed Torchic versus Zigzagoon demo on the
bundled mGBA engine, using a temporary copy of the opened, verified ROM. The
demo calls the chosen animation through its Scratch slot, so the battle text
still says Scratch. The preview is silent and does not test damage or secondary
effects. The first preview prepares the battle from an empty boot with a fixed
button replay; the checkpoint is kept only in tab memory. Replays after that
do not replay the intro. No bundled ROM, save, game state, image or network
service is required. The ordinary playtester stays on a separate emulator
instance and keeps its own saves.

Controls are limited to exact stock US Emerald 1.0, Scratch and Tackle.
Existing animation reuse and export elsewhere are unchanged. There is no new
animation authoring, timeline editor or preview for other games or source
projects in this change.

## Reproduction

- `npm test` covers the exact UI gate, refusal on an unmatched ROM and bounds on the offline replay.
- With the Playwright QA dependencies and a privately supplied original US
  Emerald ROM, set `MAP_STUDIO_QA_RUNTIME` and `PBS_STOCK_EMERALD_ROM`, then run
  `node scripts/test-native-move-preview.mjs`. The phone-width browser runs the
  real editor and bundled engine, stops a preview, opens both move slots,
  plays all five native effects and checks that the project stayed unchanged.
- No physical Android verification or release is claimed.
