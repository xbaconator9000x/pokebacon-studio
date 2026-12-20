# Existing move animation reuse (development)
 
Status: verified core adapter for one stock Emerald pair; not wired to the editor, export workflow, or Sprite Workshop. No support for FireRed, Heart & Soul, expansion ROMs, arbitrary donors, or changing the animation script itself.

The adapter, `dist/move-animation-reuse.js`, checks a full known SHA-256 of US Emerald 1.0 and copies only the Thunderbolt animation script address into Scratch's slot. It returns a new byte array. It never edits the provided input, the move data, or the donor. Same-header or already modified ROMs are rejected. The stock pointer layout is corroborated by the [pret animation table](https://github.com/pret/pokeemerald/blob/master/data/battle_anim_scripts.s) and [stock animation dispatch](https://github.com/pret/pokeemerald/blob/master/src/battle_anim.c), which passes the current move ID into the table. This does not change the mechanics or give Scratch Thunderbolt's effects.

Run the public guard regression with `node --test tests/move-animation-reuse.test.js`. To also run the exact byte-delta test, point `PBS_STOCK_EMERALD_ROM` at your own matching ROM. The repository contains no ROM, save, or emulator capture.

Private mGBA check: identical Route 103 Wingull encounter on both versions. Both move menus showed Scratch (Normal, 35 PP), and both announced Scratch. The patched animation visibly applied the lightning visuals rather than the stock scratch art. The settled Wingull HP-bar pixels and ‘A critical hit!’ text matched exactly in both runs. The longer visual took longer before damage resolved; this is not a timing-preserving swap.

Future editor work should separately qualify donor/target combinations and formats, integrate the plan with native export, and distinguish existing-animation selection from graphical animation authoring. Do not offer unreviewed animation pairs as compatible.
