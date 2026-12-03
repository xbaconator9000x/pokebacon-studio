
## MON-11 wild encounters: verification pass, step 1 (2026-12-02)

- Edited Heart & Soul 2.0.6 (map 0.11 day land table, slot 0 species and rate) and pokeemerald (map 0.16 land table), written with `ENC_OUT=file node scripts/check-private-decomp.mjs ROM.gba`.
- Both edited ROMs boot headless in the bundled mGBA core (Node, 600 frames, title screen renders). Heart & Soul reads the edit back after export. pokeemerald does not rediscover the relocated table (known limit).
- NOT yet verified in game: walking into grass and seeing the edited species. That needs a scripted input run from a save (new game, or a save state). `parityStatus` stays `not_verified`.
- Static relocation check (pokeemerald, via the build's .map): the original `gWildMonHeaders` at 0x08894864 had 10 literal-pool references; after export all 10 point at the relocated table (0x08CB3950), none at the old address, and the map 0.16 land entry reads rate 20 to 21 and slot 0 species 290 to 291. This shows the game's own lookups will find the edit; it is not an in-game sighting.
- **In-game sighting, pokeemerald (2026-12-02):** `node scripts/make-encounter-test-rom.mjs ROM.gba OUT.gba 0.16 1` sets every Route 101 land slot to species 1 (the table is relocated on export). Using a save-state taken on Route 101 after the intro, the rival visit, the Birch rescue and the lab, the same 4-direction walk through tall grass gives a wild Poochyena Lv3 on the unedited ROM and a wild Bulbasaur Lv3 on the edited ROM. The edit reaches the game on a relocated table.
- Still open for MON-11: Heart & Soul (time-of-day tables) in game, other groups (water, rock smash, fishing) and levels. `parityStatus` stays `not_verified` until those are done.
- **In-game sighting, Heart & Soul 2.0.6 (2026-12-02):** `node scripts/make-encounter-test-rom.mjs ROM.gba OUT.gba 0.11@1,0.11@3 1` sets the day and night land tables of map 0.11 (Route 29) to species 1. Using a save-state on Route 29 after the intro, clock, Elm's lab and Chikorita, the same walk through tall grass gives a wild Hoothoot Lv3 on the unedited ROM and a wild Bulbasaur Lv3 on the edited ROM. Time-of-day tables are written correctly. The game was in the night block (3) in the emulator.
- Drive runs with `scripts/emu-drive.mjs` (headless bundled mGBA; `LOAD=state` restores a save-state). Still open for MON-11: water, rock smash and fishing groups, level edits, and the editor UI path (the check used the data API, not the Wild Pokémon tab).

## MON-01/05 verification pass, step 1: names (2026-12-03)

- `node scripts/make-name-test-rom.mjs ROM.gba OUT.gba "OLD SPECIES=NEW" "OLD MOVE=NEW"` renames a species and a move in a copy of the ROM.
- **pokeemerald:** the wild Poochyena shows as BACONYENA in the battle text and the renamed move BACONATE appears in the fight menu. Species and move names work in game.
- **Heart & Soul:** the first run showed no change. The in-game check found a real bug: for a record with an inline name (268 byte species records) the name was written first and then the whole record write put the old name back, so the rename was silently lost. Fixed in `dist/game-data.js` (name written after the record), with a regression test that fails without the fix. After the fix the wild encounter reads "BACONHOOT" in game.
- Heart & Soul move names live behind text pointers and are not editable yet (the editor reports this and refuses the edit). Base stats, types, power, accuracy and PP are not yet confirmed in game.
- **Base stats, pokeemerald (2026-12-03):** `node scripts/make-stat-test-rom.mjs ROM.gba OUT.gba TORCHIC 100,100,100,100,100,100`. A starter picked on the edited ROM shows Lv5 stats of HP 26, Atk 15, Def 15, SpA 15, SpD 15, Spe 16 on the summary screen, against HP 20, Atk 11, Def 9, SpA 12, SpD 10, Spe 10 unedited. (A save-state taken after the starter was chosen keeps old stats, because party stats are stored when the Pokémon is created; test from before the pick.) Heart & Soul stats, types and move power/PP are still to check.

## MON-16 trainer legality warnings (2026-12-03)

- New `dist/trainer-legality.js` (pure functions, 8 tests in `tests/trainer-legality.test.js`) and a live summary under the party in the trainer editor (`#partyWarnings`, updates on every change).
- Errors: level outside 1 to 100, species missing from the table. Warnings: a species below the level it evolves at (names the earlier form), duplicate moves, no moves when moves are custom. Notes: a move that is not learned by level-up (including earlier forms) by that level, which stays a note because TMs, tutors and egg moves can supply it.
- Checked in the real UI on pokeemerald: a Level 10 Golbat shows "ZUBAT only evolves into it at level 22, so level 10 is too low". On ROMs where evolutions or learnsets are unreadable (Heart & Soul today) it stays silent rather than guessing.
- Scope limit versus the HMA acceptance line ("species/learnset restrictions"): TM/HM and tutor compatibility are not checked yet, so `parityStatus` stays `not_verified`.
