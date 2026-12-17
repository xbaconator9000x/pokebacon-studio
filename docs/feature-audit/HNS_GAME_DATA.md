# Heart & Soul game data (4.74.3)

Heart & Soul builds were recognised for items only, so the Pokémon, Moves, Trainers and Wild
Pokémon editors reported "needs a verified table adapter". The build is a pokeemerald-expansion
derivative that keeps Emerald's table shapes but moves them, so the tables are now found by
structure. Nothing here changes any `parityStatus`; they stay `not_verified`.

## What is recognised

Checked against the public source at commit 751823ab (build with the in-app compiler, 33 MB):

| Table | How it is found | Result |
| --- | --- | --- |
| Species | Bulbasaur and Ivysaur stats 40 bytes apart, Venusaur HP left free (H&S changed it); count from the species name table | 462 species at stride 40 |
| Species names | 11-byte names table | all 462 |
| Moves | 12-byte move records (Pound, Karate Chop) and 13-byte names after the species names | 368 moves |
| Level-up moves | one pointer per species to packed 16-bit lists; level 0 and unordered levels allowed | table at 0x94DF50 |
| Evolutions | 8 slots of 8 bytes per species | table at 0x946BD0 |
| Trainers | 40-byte records; blank (all zero) records between trainers are skipped | 863 trainers, 80 classes |
| Wild Pokémon | 20-byte headers; unused species 0 slots allowed | 577 headers |

Two false positives were removed on the way: the old FireRed-style encounter probe accepted any
table when the species count was unknown, which hid the real tables; and a species table that
passed with only items verified stopped the structure search from running at all.

## Evidence

- `evidence-hns-game-data-overview.png`: the editor lists 462 Pokémon, 368 moves, 863 trainers.
- `evidence-hns-wild-saved.png`: a grass table saved on a Heart & Soul ROM.
- Applied edits (species HP, a level-up move, Pound power, a trainer level, a Route grass slot to
  levels 7 to 9 species 25) were written with the real writer and read back from the output bytes.
  The edited ROM and the original boot to identical screens after the same inputs.

## Known limits

- A ROM whose Bulbasaur and Ivysaur base stats have been edited is no longer recognised by the
  species anchors when reopened; edit sets and project backups are the way back to those edits.
- Species abilities, base experience, EV yield, items held and growth rate are not editable yet
  on this layout; the ability table was not found.
- Level-up lists with levels out of order can be read but must be saved in order.
- Not verified in a running game beyond booting the edited ROM to the same screens.

## Build from scratch warning

Build ROM here now stops with a message when the ready-made starter exists but cannot be loaded
(no connection, not enough memory) instead of quietly compiling the whole game, which takes hours
on a phone. A "Build from scratch" button runs the full build on purpose.
