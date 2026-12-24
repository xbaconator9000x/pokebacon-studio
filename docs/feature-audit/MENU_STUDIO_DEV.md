# Menu Studio candidate (not yet released)

Open Interface designer > More > Menu Studio. Pick a menu independently
(start, bag, Pokédex, party, summary/statistics, PC, trainer card, options,
shop, battle interface). Load a locally supplied donor ROM, select its style,
or open a user-supplied screenshot as a local drawing reference. All ten
families have separately editable layouts, role colours, windows, text/icon
labels, drag position, dimensions, font sizes and spacing. Undo/redo and reset
are available. Save/reopen stores the layout in the normal project; portable
JSON stores bounded, typed metadata only. Donor ROMs and reference images are
not included in the layout pack. Reload the exact donor before native apply.

## Supported native output

| Target | Donor | Verified operation |
|---|---|---|
| FireRed English 1.0, LeafGreen English 1.1, Emerald English 1.0 | exact matching stock FR/LG/E | battle panel asset and 32-colour palette adoption, same tile map; actual action screen native replays in all three targets |
| same exact three stock targets | exact stock FR/LG/E | party background palette, 11 × 16 colours, unchanged party geometry, data and logic; real party + summary replays |
| Emerald English 1.0 | same exact stock Emerald revision | summary palette 8 × 16 and Hoenn Pokédex 6 × 16, independently applied; native replay and combined nature-stat colours verified |
| Emerald English 1.0 | same exact stock Emerald revision | Bag background palettes: 2 male + 2 female banks, independent native app and LCD replays |
| FireRed English 1.0, LeafGreen English 1.1, Emerald English 1.0 | exact stock FR/LG/E | native start menu horizontal window position (safe tile grid; width/height/vertical baseline and contents retained) |
| Other target revisions / other menus | any | layout draft only, unless opened in existing specialised editor |

The writer retains the target tile map, allocation span checks, transparent
playfield tile, text/geometry and battle behavior. It clones compressed
pictures and palette into available space and changes only nine reviewed
pointer sites. It does not import executable code or transplant an entire
menu engine. Native summary and dex geometry, PC, bag, main, card, options and shop
cross-engine layout transplantation is explicitly not certified. Existing
specialised editors remain available for supported native edits.

## Audit and validation

Donor catalogue v3 tracks 20 submitted titles/revisions and 69 actual native
screen observations across ten inputs. Unreached and unavailable screens
are labelled; no donor screenshots, private file paths, ROMs, or saves ship
in the source. The local donor loader checks the exact source SHA and map /
tile signatures; merely matching the header is insufficient.

The FireRed/Emerald proof used original authorized English 1.0 images.
Production buildRom output SHA-256:
1f1a9d792b3b394af2673f1c451d637f155c631b67ecf7e1fc2b0dc5a41c7a09.
A muted mGBA battle replay produced the same Cyndaquil/Pidgey screen, with
the Emerald red/teal message panel replacing FireRed's gold/navy panel.
All LCD pixel changes were within x=0..133, y=112..159; Flash remained
byte-identical. Original tile map and retained palette pointers verified.
The phone-sized browser (412×915) and rotated landscape (915×412) tested
donor loading, layout edit, Undo/Redo, portable pack reset/import, apply,
cold reload and normal ROM export. Browser output matched the native-tested
digest exactly. Party background templates write one pointer plus a new compressed 352-byte
palette, never overwrite the donor/target original graphics. Exact FR→E
output 3ad610b1c88284ed2fc136f2169725d983244e20763285d27edddcd7476909fb,
E→FR 74b361a8ff99079ec4c544d081d1e254e31342c98dd6bb0fb07df87cd63ccbde,
E→LG e310249be92596123e1241c01c9465fe2db2a6091d5f4add2e351ab936895bc7.
All three party screens show the transferred colours; each subsequent
summary LCD is byte-identical to its stock control, and all Flash images
equal their original diagnostic fixture. Phone UI palette bank selection,
apply, Undo/Redo, rotation, cold reopen and actual production export all
passed. The actual browser colour picker also changed one native party colour (bank 2, index 19 to #52639c). Cold reload and normal export produced b5decfa66a4c274b9e3fb64fcab7a1fda6650c1ff28e2ef35f7f12be123c2ecd; independent readback verified the other 175 palette entries unchanged, native party displayed the blue outer stripe, and the subsequent summary LCD and Flash remained exact. Reverse battle FR→E output 336438279dde6c5fba3780a969714779b839cb79c407a3fdb549a459581bc604,
E→LG 87e8607499392450776908a1543d9621dc7d4f716b88a3ae4630b077890d4bd2;
both exact Flash and pixel differences only in the battle panel. No Android
APK/device installation is claimed.

Run tests with paths to locally authorized stock ROMs:
`PB_MENU_FR=/path/fire-red.gba PB_MENU_EE=/path/emerald.gba node --test tests/menu-studio.test.js tests/battle-panel.test.js tests/ui-captures.test.js`.
Run `node scripts/qa-source-gate.mjs` after refreshing deployed fingerprints.

## Remaining work

Independent target adapters for every family, menu-state navigation,
fonts/input targets and native LCD verification, especially hacks with
different UI engines. Extend donor discovery only from an exact identified
revision and tested native read/write spans, never by matching visual style.

## Integrated summary and Pokédex milestone

Rebased on the exact nature/events source tree
0ce10814ba245762a0b8b59c6b087b576c3bdda7. The native Emerald Summary
palette has a unique reviewed compressed data pointer; clone 256 raw bytes
into free space and repoint it. Hoenn Pokédex palette is reviewed 192-byte
raw data with interior pointer users; write exactly those bytes in place.
Other Pokédex variants, National Dex palettes, layouts, and incompatible
target/donor revisions are not claimed. Both byte spans and exact ROM
digests are validated; a spoofed header is not eligible.

Mobile picker changed Summary index 47 to #52639c and all six Hoenn Dex
list-paper entries 10+16*n to #dee6f7, applied each independently, undo/redo,
rotation, cold reopen and actual browser export. The byte-identical host
output SHA-256:
94d4a716a80118eac6f374fe66690c07a53ada420d6eef315ccef7dffeb1048a.
mGBA LCD displayed blue Summary border and pale-blue Pokédex list;
stock party pixels unchanged, both Flash images byte-identical. With
nature-stat colours enabled in the same integrated compile,
7c75eb2295a2fe654dd456e114336590f66f9c07557a4c60b7b41b6d77b21824,
the boosted red and lowered blue values remained visible and the Flash
matched the stock diagnostic fixture. Keep the standard stat-text palette
indices unchanged to retain conventional nature colours.

## Native Bag colour milestone

The reviewed stock Emerald male and female Bag colour streams are
independent 64-byte palettes, each with one unique native pointer.
Menu Studio shows two labelled banks for each gender; independently
changed male/female banks are cloned and repointed, retaining the original
art, icons, items, palette-independent game behavior, and all unrelated
source spans. Unchanged gender palette is not reallocated.

Actual mobile palette edits (blue/teal stripe pair), Undo/Redo, rotation,
cold reopen and browser export matched the exact production host build:
0d21af17c56e7581aef1d797398610b82b9778603e2658faae5112660223d657.
Native replay of both stock male and checksum-valid synthetic female
diagnostic fixtures showed the intended muted blue/teal stripe pair,
including distinct male/female bags; both Flash images were byte-identical
to their respective input fixtures. Other games' Bag native transplant
remains draft-only until separately verified.

## Native field menu geometry milestone

The detected donor layout preview lists its native menu row labels.
The native position control adopts a horizontally selected tile position
in the target's own window. The vertical baseline, width, height, help
footer and native entries remain unchanged, rather than transplant an
incompatible window. Existing window frame edits are preserved when applying
or restoring position. Exact stock FR/LG/E are reviewed.

Actual phone UI selected Emerald donor while editing FireRed, moved left
from tile 22 to tile 2, used Undo/Redo, rotated, cold reopened, and exported
SHA 3de14bd0bcba92ee2bfcfc44e764423ab683a7bb2d8dc81a0cc571430e16ec36,
matching the exact one-byte production host change. The other two outputs
(LeafGreen 89d5c1b412a1a8730f1b92fc13f907b95a7810d0b1ef6ef9aa996411e4b41d6d,
Emerald 48b5c4d7921752b66973dcc8c6cb39a0db6c9ae5d742cc4e72b20b0a5e6378c2)
each also changed one coordinate byte. Native LCD showed the pause window
on the left in all three titles; selecting Pokémon reached the exact same
stock party frame and preserved each original diagnostic Flash.
