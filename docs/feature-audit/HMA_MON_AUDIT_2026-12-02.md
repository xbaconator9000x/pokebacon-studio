# HMA parity: Pokémon, trainers, moves and encounters (16 items), first pass

Status of every item stays `not_verified` in `hma-parity.json`. The contract requires save, reimport and game execution on a real ROM, and none of these has had that yet. This pass records what code exists, what is tested on synthetic ROMs, and what is missing, so the verification pass can be planned.

How evidence was found: searched `dist/` and `tests/` for the feature, read the entry points. "Code" means a code path exists. "Synthetic test" means a unit test on a generated ROM. Neither is native acceptance.

| ID | Code | Evidence | Gap before it can be verified |
| --- | --- | --- | --- |
| MON-01 species stats, types, abilities, EXP/EV | yes | `game-data.js` species read/edit; `tests/rse-game-data.test.js` (synthetic) | Run a battle with edited stats on a real ROM. The experimental Shattered ROM reports 0 verified Pokémon, so a FireRed or Emerald ROM is needed. |
| MON-02 names, descriptions, dex entries, dex numbers | partial | Names read. Regional dex (PR #58) is project-side only. | No editing of dex descriptions, dex entries or in-game dex order was found. |
| MON-03 evolutions | yes | Evolution records parsed and edited in `game-data.js` / `rse-game-data.js` | No dedicated evolution test; native condition check missing. |
| MON-04 learnsets, TM/HM, egg moves, tutors | partial | Learnsets: `readLearnset`, `learnset-tools.js`, `tests/learnset-tools.test.js` | TM/HM compatibility, egg moves and tutor tables not editable as data; egg moves appear only in `expanded-form-native.js`. |
| MON-05 move properties | yes | `edits.moves` in `game-data.js` | Needs an in-game damage and targeting check. |
| MON-06 move effect scripts | no | none found | Not started. |
| MON-07 move animation scripts | no | none found | Not started. |
| MON-08 trainer teams, items, moves, AI flags | yes | `edits.trainers`; `native-trainer-party.js`; four `native-trainer-*` tests | Native battle and rematch run. |
| MON-09 new trainers and expansion party schemas | partial | `native-trainer-party.js` / `NATIVE_TRAINER_PARTY_DEV.md` | Add-new-trainer flow and schema fields need acceptance on an expansion ROM. |
| MON-10 trainer encounters and rematches | partial | `native-trainer-encounter.js` + tests; rematch handling in `scene-ui.js`, `script-data.js` | No win/lose/re-enter/rematch run in a real game. |
| MON-11 wild encounter tables | yes | `edits.encounters`; Wild Pokémon editor; spawn planner (PR #58) | Encounter the edited Pokémon on a real map. |
| MON-12 starters, trades, gifts | partial | Gift tool (`creature-ui.js`), trade step in `authoring-model.js`, `event-native-trade.test.js` | Starter editing not found as a native table edit; receipt not verified in game. |
| MON-13 trainer payout and class tables | partial | Trainer class references in `game-data.js`, `rse-game-data.js` | No payout-table editor or money-award check confirmed. |
| MON-14 Pokédex graphical reorder | no | project-side regional dex only | Write dex order and linked references into the ROM. |
| MON-15 slot expansion | partial | Guarded table expansion from the HMA hex tools (`HMA_TABLE_EXPANSION_DEV.md`) | Revision-aware code/metadata for species, move and tutor slots, plus battle tests. |
| MON-16 trainer legality validation | no | none found | Warn when a team can't satisfy species or learnset limits. |

## Summary

- Counts: yes 5 (MON-01, 03, 05, 08, 11), partial 7 (02, 04, 09, 10, 12, 13, 15), no 4 (06, 07, 14, 16).
- Nothing is verified. The blocker for all of them is a real base ROM with a verified species table plus an emulator run. The Playtest (bundled mGBA) can run exported ROMs, so the verification pass can script: edit, export, boot, check.

## Proposed order for the verification pass

1. MON-11 (encounters): newest work, smallest check (walk into grass, read the party).
2. MON-01, MON-05 (stats and moves): edit, export, compare memory or battle result.
3. MON-08, MON-10 (trainers).
4. Build the missing editors in this order: MON-16 (validation), MON-14 (dex order), MON-13 (payouts), MON-04 (TM/HM and tutors).
