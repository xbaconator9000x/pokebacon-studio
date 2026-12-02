# Decomp and expansion compatibility

Checked with `scripts/check-private-decomp.mjs` against ROMs built from the open-source repositories (nothing is committed; build them yourself with `make MODERN=1`).

| Source | Maps | Species | Moves | Items | Trainers | Wild encounters |
| --- | --- | --- | --- | --- | --- | --- |
| pret/pokeemerald (modern build) | 518 read | 412 | 355 | 377 | 855 (matches the decomp) | yes |
| pret/pokefirered (modern build) | read | 412 | 355 | 375 | 743 | yes |
| rh-hideout/pokeemerald-expansion (build of master, commit cabac595) | read | 1573 species (stats, catch rate; names read-only for pointer names) | 935 moves (power, accuracy, PP) | 874 items (price) | 855 (name, party species, level, held item, moves) | not found |
| rh-hideout/pokeemerald-expansion 1.13.4 | read | 1524 species (stats, catch rate) | 935 moves (power, accuracy, PP) | 829 items (price) | 855 (name, party species, level, held item, moves) | not found |
| rh-hideout/pokeemerald-expansion 1.8.6 | read | 1524 species (stats, catch rate) | 935 moves (power, accuracy, PP) | 828 items (price, name) | 855 (name, party species, level, held item, moves) | not found |
| PokemonHnS-Development/pokehns-expansion 2.0.6 (Heart & Soul, `make hns`) | read | 1524 species (stats, catch rate; upper-case inline names) | 935 moves (power, accuracy, PP) | 901 items (price) | 536 (found by structure) | not found |

Edits to species stats, move power, item price and a trainer's team were written and read back on both pret builds.

Emerald trainers were not found before this change: the FireRed-style discovery cannot see them. They are now found by structure (40-byte records, the class-name table directly in front), which also covers hacks such as Monomyth.

pokeemerald-expansion changes its tables between releases, so species, moves and items are found by structure: known entries (Bulbasaur line, Pound, Karate Chop, ball prices) locate each table, its record size and its field positions, including bit-packed fields. Tested on commit cabac595 and releases 1.8.6 and 1.13.4; 1.4.3 would not build here. Trainers are found from the first trainers (Sawyer and the Aqua grunts): the record size, party pointer, party size field and party member size are worked out per release. Editing covers name, party size, species, level, held item and moves; class, portrait, AI flags, bag items, IVs, natures, abilities and the newer pool fields are not editable yet. Names stored as text pointers cannot be renamed yet.

Heart & Soul 2.0.6 needed three discovery fixes (`rse-game-data.js`): species names are upper case (BULBASAUR), the item anchor prices differ (Poké Ball 100, Great Ball 400), and the species table has runs of up to 50 blank ids, so large-record tables now tolerate 64 blank ids before ending. Built from source on this machine with `make hns` (no base ROM needed) and checked with `scripts/check-private-decomp.mjs`; edits to species, move, item and trainer data were written and read back. Wild encounters are still not found in expansion builds, so the spawn planner can preview but not save on them.

### Wild encounters on Heart & Soul and the pret builds (2026-12-02)

| Build | Species | Moves | Items | Trainers | Encounter rows |
| --- | --- | --- | --- | --- | --- |
| pret/pokeemerald (`make MODERN=1`) | 412 | 355 | 377 | 855 | 124 |
| pret/pokefirered (`make MODERN=1`) | 412 | 355 | 375 | 743 | 132 |
| Heart & Soul 2.0.6 (`make hns`) | 1524 | 935 | 901 | 536 | 257 (167 maps, split by time of day) |

Heart & Soul keeps four time-of-day blocks (morning, day, evening, night) per map, each with land, water, rock smash, fishing and hidden pointers (84-byte rows). They are discovered by structure (`discoverTodWildTable`), read as one row per map and time with keys such as `0.11@1`, and written back per time. Species 0 marks an unused slot, and a few hand-edited slots have a maximum level below the minimum, so those are read as they are. The Wild Pokémon editor lists each map once per time of day, and the spawn planner can apply a plan to any ticked times. Writing an encounter edit and reading it back is checked by `scripts/check-private-decomp.mjs` on all three builds.

Known limit: on the pret builds the relocated encounter table written by an export is not rediscovered when the exported ROM is reopened as a source ROM (edits are always applied to the original, so editing is unaffected).
