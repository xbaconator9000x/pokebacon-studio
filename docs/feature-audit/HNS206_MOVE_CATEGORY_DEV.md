# Heart & Soul 2.0.6 damage category and contact

Open **Game data → Moves** on the exact original Heart & Soul 2.0.6 source. Damaging moves with positive power offer **Damage category** (Physical / Special) and **Makes contact** as independent controls. A status move stays a status move. The controls do not change the move's type, effect, name, animation or ID. Moves that intentionally derive or override their own damage category still follow the game engine.

The source build's `MoveInfo` declares category and contact independently. In [the pinned engine source](https://github.com/PokemonHnS-Development/pokehns-expansion/tree/167aa6d537b109bb229c231ddce4616974c4da71), `GetBattleMoveCategory` uses the move's category in Modern style and the type's category in Classic style (unless the battle engine overrides it). `IsMoveMakingContact` uses the contact flag with its normal ability, item and move exceptions. This does not install a split into stock Gen 3 games.

The exact adapter checks the source digest again, the 68-byte table layout and six original category/contact anchors. The compiler refuses attempts to set Status, edit non-damaging moves with these controls, or force them onto unrecognised ROMs.

Optional test: set `PB_HNS206_ROM` and run `node --test tests/expanded-move-template.test.js`. It edits using the workshop entry point, checks saved fields after reopen, compares each full ROM export byte-for-byte against the expected category and/or contact bit, and checks negative cases. No private ROM or state is distributed.

In a private mGBA replay, both original and patched builds loaded the same approved Cherrygrove pre-rival test checkpoint. Same level 5 Cyndaquil, Totodile opponent, input sequence and Tackle. After the first hit, the same HP-bar row had 26 filled pixels on stock and 21 with Special Tackle. The ROM change was the category bit only; no move power, type, contact or animation changed. Contact was verified at native export/re-read level, not by triggering a contact ability in mGBA.
