# FireRed and LeafGreen battle animation support (draft)

Original US FireRed 1.0 and LeafGreen 1.0 support the Scratch → Thunderbolt animation choice and Scratch's original 1/3/7 pixel impact shake, alongside the original US Emerald 1.0 profile. Open a matching original and go to Game Data → Moves → Scratch. Default restores stock visuals. These are presentation edits only.

Each title independently checks its complete file fingerprint and its expected Scratch and Thunderbolt pointers before staging an edit. The Scratch impact command is checked byte for byte before changing its horizontal displacement. The [pinned pret source](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/data/battle_anim_scripts.s#L5009-L5019) identifies the visual task and argument order. LeafGreen's addresses were derived from the ELF associated with the source build that exactly matched pret's original ROM checksum, not copied from FireRed. Other revisions, hacks and languages are not assumed compatible. No ROM, ELF or save is bundled.

The local integration test `scripts/test-stock-firered-animation.mjs` exercises both controls, native export, cold project reopening and byte-identical Default restoration. Set `PBS_STOCK_FIRERED_ROM` or `PBS_STOCK_LEAFGREEN_ROM` with the corresponding original and the same QA runtime variables as the other editor tests. Native emulator verification of these FireRed and LeafGreen outputs is a separate check.

## In-editor preview (original US FireRed 1.0)

Open **Game data → Moves → Scratch or Tackle → Battle animation → Preview
animation**. Default, Thunderbolt, Ember and Water Gun run in a private mGBA
demo with Squirtle against Bulbasaur. The preview uses Squirtle's Tackle slot,
so the battle message says Tackle even when it shows Scratch or a donor. It
shows the current unsaved visuals, not edited battle mechanics. The first
preview can take a while; later previews reuse the in-memory demo. Stop
cancels it. Your project, ROM and normal playtest save stay unchanged.

LeafGreen has its own Scratch-only preview path. Later FireRed revisions
are not supported. The editor keeps its separately verified Emerald preview.
The input route is ordinary button presses from New Game. It ships without a
ROM, save, snapshot or recorded footage. The optional phone-width acceptance
runs against your matching ROM: set `PBS_STOCK_FIRERED_ROM` and
`MAP_STUDIO_QA_RUNTIME`, then run `node scripts/test-native-move-preview.mjs`.
