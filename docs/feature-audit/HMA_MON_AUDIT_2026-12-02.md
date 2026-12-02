
## MON-11 wild encounters: verification pass, step 1 (2026-12-02)

- Edited Heart & Soul 2.0.6 (map 0.11 day land table, slot 0 species and rate) and pokeemerald (map 0.16 land table), written with `ENC_OUT=file node scripts/check-private-decomp.mjs ROM.gba`.
- Both edited ROMs boot headless in the bundled mGBA core (Node, 600 frames, title screen renders). Heart & Soul reads the edit back after export. pokeemerald does not rediscover the relocated table (known limit).
- NOT yet verified in game: walking into grass and seeing the edited species. That needs a scripted input run from a save (new game, or a save state). `parityStatus` stays `not_verified`.
- Static relocation check (pokeemerald, via the build's .map): the original `gWildMonHeaders` at 0x08894864 had 10 literal-pool references; after export all 10 point at the relocated table (0x08CB3950), none at the old address, and the map 0.16 land entry reads rate 20 to 21 and slot 0 species 290 to 291. This shows the game's own lookups will find the edit; it is not an in-game sighting.
- **In-game sighting, pokeemerald (2026-12-02):** `node scripts/make-encounter-test-rom.mjs ROM.gba OUT.gba 0.16 1` sets every Route 101 land slot to species 1 (the table is relocated on export). Using a save-state taken on Route 101 after the intro, the rival visit, the Birch rescue and the lab, the same 4-direction walk through tall grass gives a wild Poochyena Lv3 on the unedited ROM and a wild Bulbasaur Lv3 on the edited ROM. The edit reaches the game on a relocated table.
- Still open for MON-11: Heart & Soul (time-of-day tables) in game, other groups (water, rock smash, fishing) and levels. `parityStatus` stays `not_verified` until those are done.
