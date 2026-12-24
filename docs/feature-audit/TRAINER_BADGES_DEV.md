# Native Hoenn badge artwork

Status: candidate, not released. All five English stock game families have a reviewed native revision; unsupported layouts are refused. The original Trainer Card window editor is unchanged for other games.

## Native isolation

Input is the user-supplied stock US Emerald ROM (SHA-256 `a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af`), not included here. The native 128×16 graphics (8 individual 16×16 badges) are decoded from LZ data at `0x56f5cc`. The Hoenn palette is at `0x56f4ec`; the identical-but-separately-owned Kanto palette is at `0x56f50c`. The native loader selects Hoenn BG palette bank 3; the card background uses banks 0–2. The stock Hoenn graphics reference is `0xc2bec` and palette reference is `0xc4470`. Kanto's palette reference `0xc44c8` is never modified by this tool. The writer allocates replacement data only in verified free tail space, rewrites the individual native references, and leaves the original palette and graphics bytes unchanged. Index 0 is transparency; all eight badges share 15 visible colour slots.

To recolour an individual badge, use an unused palette index and repaint only that badge. Changing a used index recolours all badge pixels using it. The source stock badges do not use indices 5–14. No gym progression or ownership logic is modified.

## Verification

- `node --test tests/trainer-card.test.js tests/trainer-badges.test.js`: nine tests pass. Tests cover native graphics/palette ownership, exact relocation, reimport, invalid index/unsupported revision guards, shared palette use and original trainer-card window behavior.
- `scripts/test-trainer-badges-ui.mjs`: actual Trainer Card component in a 412px mobile browser using the privately supplied stock ROM. Touch drawing, colour editing, undo/redo, cold IndexedDB reload, direct Save ROM copy, full build export, native reimport and reset passed. Private ROM and screenshots are excluded from the repository.
- Native mGBA/libretro: a private diagnostic save copied from a normal Littleroot start had only the eight native badge flags set and its checksum recalculated so art could be demonstrated without claiming gym victories. Both original and edited ROM used the identical fixture. In the edited ROM, only Stone Badge's pixels of palette index 3 were assigned unused slot 5, set to bright green. At the real native Trainer Card, 37 of 38,400 LCD pixels differed, every difference inside the Stone Badge's 16×16 region (difference bounds `(37,124)-(47,132)` exclusive). The remaining 38,363 pixels including other badges and card artwork were identical. Both returned save files remained byte-identical to the diagnostic input (SHA-256 `a0cb82a4877651b569840e3e5daf1cecc1a6f5dd029c393764788e6fa7970149`). No physical Android device acceptance is claimed.

## Five-game shape and recess extension

Candidate adds exact English stock FireRed 1.0 (BPRE rev0), LeafGreen 1.1 (BPGE rev1), Ruby 1.1 (AXVE rev1), and Sapphire 1.2 (AXPE rev2). Earned badge pixels and palette use the native pointers: FireRed `0x89530/0x8adc0`, LeafGreen `0x89518/0x8ada8`, Ruby/Sapphire `0x93eb4/0x93f0c`. Ruby/Sapphire use raw DMA assets, the other three use LZ. These private ROMs are verified by the script `scripts/test-native-trainer-badges.mjs` with five private ROM arguments. All five passed actual export/reimport, other frames and other recess pixels unchanged, read-only card palette unchanged, pointer collision refusal, and write-range isolation.

The stock empty artwork is numbered square slots, not badge silhouettes. Recess editing relocates the card graphics and front tilemap only, reconstructs the 32 slot quadrants with exclusive inspected tile IDs, keeps every non-slot front cell and other native card screen unchanged, and does not alter any card palette. Recess matching uses the original nearby striped background and outlines the selected earned badge's nontransparent pixels. The exact game code/layout checks and other-map CRCs guard against unknown hacks. No save or badge flags changed by export. Ruby/Sapphire directly open the badge editor; card-window placement remains unsupported in these two games.

Actual stock Emerald native card verification: separate diagnostic fixture for earned and clean unearned saves, modified Stone Badge silhouette and matched recess. LCD differences limited to Stone slot (32,120)-(48,136), 157 pixels for unearned, 176 for earned; zero outside.

### Native all-five acceptance

Actual 412px browser/editor tests passed for all five private stock inputs: touch pixel drawing, native palette editing, matching empty recess, undo/redo, cold IndexedDB reopening, direct ROM copy, full build/export and native-data reimport, reset.

All five actual mGBA/libretro cards were loaded from normal fresh saves, then separate private earned diagnostic copies with only the eight native badge flags and section checksum adjusted. The same input save was used for each stock/edited pair; all returned Flash files matched their respective input byte-for-byte. The shape change was an intentional test silhouette, not proposed art.

| Game | Native unearned pixel differences | Native earned pixel differences | Exclusive LCD difference bounds |
| --- | ---: | ---: | --- |
| Emerald | 157 | 176 | 32,120–48,136 |
| FireRed | 111 | 135 | 32,128–48,144 |
| LeafGreen | 111 | 135 | 32,128–48,144 |
| Ruby | 157 | 176 | 32,124–48,140 |
| Sapphire | 157 | 176 | 32,124–48,140 |

Every changed pixel is inside the first 16×16 badge slot. All surrounding UI, other seven badge slots and trainer picture were identical. The private fixture is not evidence of fighting or earning gym badges, and the editor does not touch any badge flags. Native screenshots inspected. No physical Android device acceptance or release claim.
