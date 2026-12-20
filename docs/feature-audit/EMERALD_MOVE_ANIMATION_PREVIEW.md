# Preview move animations on verified stock ROMs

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

The exact stock US Emerald and FireRed 1.0 previews cover Scratch and
Tackle. Exact stock US LeafGreen 1.0 can preview Scratch only, with its
default visuals or Thunderbolt. Its demo uses Squirtle’s Tackle against
Bulbasaur; only the disposable preview copy's Tackle animation changes.
Export still changes Scratch, not Tackle. LeafGreen has no timing editor
or expanded donor set. No source project or modified ROM inherits a
preview.

## Reproduction

- `npm test` covers the exact UI gate, refusal on an unmatched ROM and bounds on the offline replay.
- With the Playwright QA dependencies and a privately supplied original US
  Emerald ROM, set `MAP_STUDIO_QA_RUNTIME` and `PBS_STOCK_EMERALD_ROM`, then run
  `node scripts/test-native-move-preview.mjs`. The phone-width browser runs the
  real editor and bundled engine, stops a preview, opens both move slots,
  plays all five native effects and checks that the project stayed unchanged.
- No physical Android verification or release is claimed.

For LeafGreen, set `PBS_STOCK_LEAFGREEN_ROM` to the exact US 1.0
fixture. Run `node scripts/test-leafgreen-move-preview-native.mjs` for
the native paired sequence and settled battle check, then
`node scripts/test-native-move-preview.mjs --leafgreen` for the 412px
editor, Stop, no project write during preview, actual save/export, view
reopen and byte-identical reset.
