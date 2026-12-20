# FireRed battle animation support (draft)
 
Original US FireRed 1.0 supports the Scratch → Thunderbolt animation choice and Scratch's original 1/3/7 pixel impact shake, alongside the existing independently verified Emerald 1.0 profile. In the app, open a matching original and go to Game Data → Moves → Scratch. Default restores stock visuals. These are presentation edits only.

FireRed checks the exact file fingerprint before reading its original Scratch and Thunderbolt pointers. Scratch's impact task is also checked byte for byte before changing its horizontal displacement. The FireRed addresses are not reused for LeafGreen, FireRed revisions, hacks, or other languages. The [pinned pret stock source](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/data/battle_anim_scripts.s#L5009-L5019) documents the visual task arguments. No ROM or save is bundled.

The private integration test `scripts/test-stock-firered-animation.mjs` exercises both controls, native export, cold project reopening and byte-identical Default restore on a user-supplied matching ROM. Use `PBS_STOCK_FIRERED_ROM` and the same QA runtime variables as the other editor integration tests. Native emulator verification of these FireRed outputs is a separate check.
