# Native starting and gameplay options (development)

Game data → Engine settings exposes only settings recognised by the selected ROM. Save changes to the editable project, compile the ROM, and reimport it to inspect the new settings. Restore source value returns a setting to its imported value. Unsupported or modified code is not guessed from the game title.

| Verified US ROM revision | National mode from new game | Safari steps | Single successful fishing hook |
| --- | --- | --- | --- |
| FireRed 1.0, 1.1 | Yes | 600 by default | Already single |
| LeafGreen 1.1 | Yes | 600 by default | Already single |
| Emerald 1.0 | Yes | 500 by default | Optional |
| Ruby 1.1 | Yes | 500 by default | Optional |
| Sapphire 1.2 | Yes | 500 by default | Optional |

Private original-ROM fixtures are not distributed. This table describes the exact guarded code profiles tested, not all international revisions or derived hacks. Heart & Soul and other custom engines are not certified by this test.

## Acceptance evidence

- All six original ROMs: production compiler, exact guarded byte changes, reimport and restoration. No unrelated bytes changed.
- National mode: actual mGBA New Game on each revision reached the starting map with the native National Dex flag, magic and variable initialised; FireRed and Emerald stock controls did not. Independent mGBA processes cold-continued native 128 KiB Flash saves in FireRed 1.0 and Emerald 1.0: same bedroom/house, and National Dex magic, variable and flag remained enabled. Other revisions were tested through New Game only.
- Safari: range 1–65535, including 1, 999 and 65535 round trips. Native counter initialisation and decrement remain intact; next Safari visit uses the change. Entrance dialogue and ball limit are unchanged. Emerald native admission accepted the Pokéblock Case, charged 500, awarded 30 balls and entered the Safari Zone. With limit 4, four walking steps (a turn did not decrement) triggered the native expiry dialogue and returned to the entrance. Same fixture and input on stock Emerald left 496 steps and no expiry.
- Fishing: three guarded compiled profiles retain reaction timing, early cancellation, rod and encounter handling and bypass the decision to require further hooks after the first successful press. Exact byte restoration verified. On Emerald, the same Super Rod bite frame and single successful A press returned to dots on stock, but hooked a female level 39 Wailmer and entered battle on the patched ROM. No-bite and escape messages also remained reachable. Ruby/Sapphire gameplay remains untested.
- Source projects: guarded stock FireRed and Emerald source support, plus existing matching expansion configuration where recognised. Source text scan, apply, rescan and byte-identical restoration tested; native ROM compilation of the new source options remains open.
- Independent engine settings-only compilation regression (no Pokémon, item or other data tables edited), atomic overlap/error checks, and revision guards are covered by automated tests.
- Phone-width Chromium verifies the settings editor, save/reopen, compiled ROM reimport and restoration using original Emerald and Ruby fixtures.

Prior development suite: 1,035 passed, 14 skipped, zero failures. The 4.75.2 candidate preserves the verified native guards, uses the atomic standalone engine-settings writer and includes the player throwing editor. Physical Android acceptance remains separate from this evidence.
