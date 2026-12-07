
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
- **Heart & Soul base stats (2026-12-03):** `make-stat-test-rom.mjs ROM.gba OUT.gba CHIKORITA 100,100,100,100,100,100`. A starter picked on the edited ROM shows Lv5 HP 25, Atk 15, Def 13, SpA 15, SpD 15, Spe 16 against HP 20, Atk 10, Def 10, SpA 10, SpD 11, Spe 9 unedited (natures differ slightly between runs, so compare the jump, not exact values). Stats confirmed in game on both ROMs.
- **Types:** `make-stat-test-rom.mjs ... TORCHIC 45,60,40,45,70,50 11,11` makes the pokeemerald Torchic show TYPE/WATER on the summary screen. Heart & Soul types were not editable at first (the editor reported it rather than writing nothing); the expansion layout is now enabled with the expansion type enum (None, Normal, ... Fairy, Stellar) and an edited Chikorita shows TYPE/FIRE in game on Heart & Soul too.
- Still open for MON-01/05: abilities, evolutions and learnsets in game, move power/PP/type, and Heart & Soul move names.
- **Move power, PP and type (2026-12-03):** `node scripts/make-move-test-rom.mjs ROM.gba OUT.gba SCRATCH power=255,pp=40,type=11`.
  - pokeemerald: the fight menu shows PP x/40 and TYPE/WATER for Scratch, and one hit empties a Lv3 Poochyena's HP bar and faints it; the unedited Scratch leaves it standing.
  - Heart & Soul: Tackle with power 255 and PP 40 shows PP 35/40 in the fight menu and faints the wild Hoothoot in one hit; unedited, the Hoothoot survives and uses Foresight. Move type is not editable on Heart & Soul yet (the editor reports it).
- Still open for MON-01/05: abilities, evolutions and learnsets in game, move accuracy/effect, Heart & Soul move names and move types.
- **Abilities and learnset, pokeemerald (2026-12-03):** `node scripts/make-species-test-rom.mjs ROM.gba OUT.gba TORCHIC '{"abilities":[26,26],"learnset":[{"level":1,"move":33},{"level":1,"move":45},{"level":5,"move":52}]}'`. The starter picked on the edited ROM shows ABILITY/LEVITATE on the summary and starts at Lv5 with Tackle, Growl and Ember (the edited level-up list) instead of Scratch and Growl. Heart & Soul abilities and learnsets are not editable yet (the editor reports it).
- **Heart & Soul gender ratio, egg cycles, friendship (2026-12-03):** enabled for the 268-byte expansion record (offsets 18, 19, 20 of `struct SpeciesInfo`). Confirmed in game: an edited Chikorita (`{"genderRatio":255,"friendship":255}`) has no gender symbol and shows the full-friendship heart on the summary screen. Heart & Soul abilities (u16 x3 at +24) and learnsets are still not editable; the ability name table is not discovered on this layout yet.

## MON-13 trainer payouts (partial)
- pokeemerald `gTrainerMoneyTable` is at 0x5e2fc4 with 4-byte entries `{classId, value, 0, 0}` ending `{0xFF, default}`. Payout is value x 4 x last party level.
- `dist/trainer-money.js` finds, reads and writes the table (discovery matches the .map address on pokeemerald, 55 classes). Unit tests added.
- Wired: trainer editor has a class payout multiplier field, stored as `romEdits.trainerMoney`, validated, and written on export. `scripts/make-payout-test-rom.mjs` confirmed the bytes change in a pokeemerald export.
- Not done: in-game battle payout check, Heart & Soul (expansion keeps money in the class struct). Status stays `not_verified`.

## MON-08 trainers
- Trainer edits are data and round-trip verified. In-game battle check still pending.

## MON-04 TM/HM compatibility (partial)
- pokeemerald: TM/HM move list at 0x762c44 (58 entries), `gTMHMLearnsets` at 0x77c6fc (8 bytes per species, bit n = TM/HM n). Discovery in `dist/tmhm-data.js` matches both map addresses and reads Bulbasaur's compatibility correctly (Toxic, Solar Beam, Cut, etc.).
- The species editor has a TM/HM checklist, saved as `romEdits.tmhm` and written on export. `scripts/make-tmhm-test-rom.mjs` confirmed the bytes change.
- Tutors: pokeemerald keeps a 30-move list at 0x762094 followed directly by one u32 per species at 0x7620d0. `dist/tutor-data.js` finds it and reads Bulbasaur's 12 tutor moves correctly. The species editor has a tutor checklist, saved as `romEdits.tutors` and written on export (`scripts/make-tutor-test-rom.mjs` confirmed the bytes).
- Not done: in-game check for TM/HM and tutors, egg moves, Heart & Soul and FRLG. Status stays `not_verified`.

## Heart & Soul abilities (2026-12-06)
- Heart & Soul species records keep abilities as three u16 ids at +24 (the third is a hidden ability and is left alone). The first two are now editable (`abilities: [a, b]`, 0 to 1023). The expansion ability name table was not located, so the editor shows number inputs for these ROMs instead of a name list.
- `node scripts/make-species-test-rom.mjs hns.gba OUT.gba Chikorita '{"abilities":[22,22]}'`: the starter picked on the edited ROM shows ABILITY / INTIMIDATE "Lowers the foe's Attack." on the summary screen (unedited: Overgrow). Confirmed in game.
- Still open for Heart & Soul: ability name list in the editor, hidden ability slot, learnsets, move names and types. Status stays `not_verified`.

## HEX-01/02/09 hex edit round trip (partial)
- `scripts/make-hex-test-rom.mjs` stages a byte edit through the app's hex workspace (`stageROMHex`) and installs it with `installROMHexEdits` into the native ROM writer on a real pokeemerald ROM. Output bytes changed only at the staged offset; unrelated bytes untouched.
- The edited ROM boots in the bundled mGBA to the title screen. Getting to the edited intro text from a cold boot was too timing-sensitive to finish, so an in-game visible check is still to do (from a save state near the text). Status stays `not_verified`.

## Heart & Soul level-up learnsets (2026-12-06)
- Each 268-byte species record holds its own level-up pointer at +152, to a list of `{u16 move, u16 level}` ending `{0xFFFF, 0xFFFF}`. The editor now reads it and writes a new list into free space, repointing the record.
- `make-species-test-rom.mjs hns.gba OUT.gba Chikorita '{"learnset":[{"level":1,"move":33},{"level":1,"move":52},{"level":2,"move":89},{"level":5,"move":52}]}'`: the starter picked on the edited ROM knows Tackle, Ember and Earthquake on the battle moves page (unedited: Tackle, Growl). Confirmed in game.
- The same record has an evolution pointer at +164 (not wired yet). Still open for Heart & Soul: move names and types, evolutions, ability name list. Status stays `not_verified`.

## Heart & Soul evolutions (2026-12-07)
- Species records keep an evolution pointer at +164 to 12-byte entries `{u16 method, u16 param, u16 species, u16 pad, u32 conditions pointer}` ending with method 0xFFFF. Methods seen: 1 level, 3 item (Eevee, Pikachu), with expansion condition lists behind the pointer.
- The editor reads these, and can create level and item evolutions (up to 8). Existing entries keep their conditions pointer when unchanged; other methods can be kept but not created. The evolution dialog takes its labels and parameter kinds from the profile, so Heart & Soul no longer shows the vanilla method names.
- Data round trip confirmed on the Heart & Soul ROM (Chikorita level 5 into Cyndaquil; Pikachu's item entries unchanged); the edited ROM boots and the starter loads. An in-game evolution was not triggered, so this stays data-verified only. Status stays `not_verified`.

## Heart & Soul move types, move names and ability names (2026-12-07)
- Move records (68 bytes): name pointer at +0, description pointer at +4, type is the low five bits of the byte at +10 (the rest of that byte is kept). The layout finder locates the type field by matching sample moves whose type is the same in every Gen 3+ game, tolerating a few edited moves so an edited ROM can be opened again.
- Move renames are now written as new text in free space and the record is repointed (up to 16 characters). Items that use the same pointer layout get this too.
- `make-move-test-rom.mjs hns.gba OUT TACKLE power=200,pp=40,type=11` plus `make-name-test-rom.mjs OUT OUT2 - "TACKLE=BACON BASH"`: the starter's battle moves page shows BACON BASH, Fire type, PP 40/40 (unedited: TACKLE, Normal, PP 35). Confirmed in game.
- Ability names: 311 inline 28-byte records at 0xd353a4 (name first, description pointer at +20) are found by matching known ability names at their ids. The species editor shows the name list instead of numbers.
- Still open for Heart & Soul: renaming abilities, move effect, accuracy checks in game, hidden ability slot. Status stays `not_verified`.

## MON-08 / MON-16 trainer legality with TM, HM and tutor data (2026-12-07)
- The "not learned by level-up" note no longer fires for moves the species (or an earlier form) can be taught by TM, HM or tutor on ROMs where those tables are known, so notes now point at likely egg moves only. TM/HM and tutor edits made in the same project are respected. The level-evolution check on Heart & Soul now uses that profile's level method (1), not the vanilla one (4).
- In-game trainer battle check was not done in this run: none of the saved states is next to a trainer and walking to one from the lab takes many unattended steps. It stays open for MON-08. Status stays `not_verified`.

## MON-14 Pokédex order (pokeemerald)

- New `dist/dex-order.js` finds the three 411-entry tables (speciesToHoenn, speciesToNational, hoennToNational), anchored on the never-edited National table, so an already reordered ROM is found again.
- Regional dex editor has "Write order into the game"; edit is `dexOrder` (distinct ids 1..411), applied as a permutation of the Hoenn tables.
- Verified in game: order TORCHIC, TREECKO, MUDKIP on pokeemerald; Torchic summary shows No001 (vanilla No004). Tests in tests/dex-order.test.js.
- Heart & Soul: tables not found (different layout), not supported yet.
- FireRed: no FireRed ROM was available overnight, so TM/HM, tutors and payouts on FireRed are not checked. Needs a FireRed ROM to locate the tables and run the same test-ROM scripts.
- parityStatus stays not_verified.

## FireRed tutors and trainer payouts (pokefirered)

- Test ROM: pokefirered `pokefirered_modern.gba` built from the pret decomp. Fixes the earlier "no FireRed ROM" gap for tutors and payouts.
- Tutors: 15-move list (u16) then one u16 bitmask per species; the table can sit directly after the list or after two bytes of padding. Finder, reader and writer handle both this and Emerald's 30-tutor u32 layout.
- Payouts: this build uses 4-byte entries (class ids go past 66, so the finder now also tries a 107-class limit); a 2-byte entry layout (the struct as written in the source) is also supported.
- Byte-verified with the test-ROM scripts: Bulbasaur tutor mask 0x409a to 0x7fff changes exactly those two bytes; class 81 (rival early) multiplier 4 to 60 changes exactly one byte.
- Both edited ROMs boot to the FireRed intro. NOT checked in a tutor screen or a trainer battle, so status stays not_verified.
- TM/HM finders already locate the FireRed lists (block 2 verifies them in game).

## FireRed TM/HM compatibility (pokefirered)

- The existing finders locate the FireRed 58-move TM/HM list (Focus Punch, Dragon Claw, Water Pulse, Calm Mind, Roar...) and the 8-byte-per-species learnset table. No code change was needed.
- Edit via `scripts/make-tmhm-test-rom.mjs pokefirered_modern.gba out.gba BULBASAUR TM01,TM50,HM01`: Bulbasaur's row changed from `2007 3584 081e e400` to `0100 0000 0006 00` style bits; the diff against the original is only that species' 8 bytes (TM01 = bit 0, TM50 = bit 49, HM01 = bit 50).
- Boot: the edited ROM produces frame-identical screens to the unedited ROM for the same input script (intro and start presses).
- NOT verified in game. Using a TM or HM on FireRed needs a party Pokémon and the item in the bag, which a headless new game can't reach quickly (no TM before the first gym, no starter until Oak's lab). To close this, supply a FireRed `.sav` with a party and TMs/HM01 in the bag (the emulator can load a .sav), or add a save-state fixture. parityStatus stays not_verified.

## MON-08 trainer battle check (2026-12-07, not completed in game)

- New `scripts/make-trainer-test-rom.mjs ROM.gba OUT.gba TRAINER_ID SPECIES:LEVEL,...` replaces one trainer's party through `applyGameDataEdits`. Used on pokeemerald: Calvin (id 318, Route 102, vanilla Poochyena L5) became one Mudkip L9.
- Read-back through the app's own reader shows the new party; 11 bytes differ from the original in total.
- In-game battle NOT reached. Starting from the Route 101 state with Torchic, headless input could not get past the ledge and tree layout north of the start, so Route 102 and Calvin were never reached. Each blind walk needs a screenshot per few steps. To close this, make a save state standing next to a trainer (or give a save at Route 102) and run the same script; the check is then: enter the battle and read the foe's name/level on screen.
- Status for MON-08 stays not_verified.

## FireRed in-game checks via test fixture (2026-12-07)

Fixture: `docs/fixtures/firered-test-fixture.patch` (see docs/fixtures/README.md). New game starts next to Bug Catcher Doug with a Charmander, TM Case, TM01, TM02 and HM01.

- Trainer party (MON-08), CONFIRMED IN GAME on FireRed: `make-trainer-test-rom.mjs ... 103 SQUIRTLE:12` makes Doug send out a level 12 Squirtle (vanilla: three level 7 Weedle). Also confirmed with CATERPIE:2.
- Trainer payout, CONFIRMED IN GAME on FireRed: class 58 multiplier set to 60, Doug's last Pokemon level 12; after winning, the trainer card shows money 5880 = 3000 + 12 x 4 x 60.
- TM/HM compatibility, CONFIRMED IN GAME on FireRed: Charmander's row set to TM01+TM02 only. In the TM Case, HM01 Cut shows ABLE on the unedited build and NOT ABLE on the edited build. (The TM01 side, newly able, was not separately captured: the cursor stayed on Cut.)
- Not done: move tutors on FireRed (no tutor reachable in the fixture), Emerald trainer battle.
- parityStatus unchanged (not_verified): the full export-from-app chain was not run; these used the test-ROM scripts.
