# Check my ROM on real pret builds (9 Dec 2026)

Ran the "Check my ROM" readers (dist/rom-screen-check.js) against ROMs built from pret source with their map files.

| Build | Not found |
| --- | --- |
| pokefirered (modern GCC) | Bag screen, Battle menu windows |
| pokeemerald (modern GCC, two trees) | Start menu window, Battle panel and arrow |
| pokeemerald (agbcc style tree) | Start menu window, Window frames, Health boxes, HP and EXP bars, Battle panel |
| pokeemerald 1.8.6 and 1.13.4 (expansion) | Start menu window, Battle panel, HP and EXP bars (and frames on 1.13.4) |

Checked against source: the Emerald battle window table found at 0x5DC780 matches `sStandardBattleWindowTemplates` (left 2, top 15, width 26, height 4, base 0x90).

## Why the Emerald Start menu is not found

`AddStartMenuWindow` (menu.c) calls `AddWindowParameterized(0, 22, 1, 7, numActions * 2 + 2, 15, 0x139)`. Modern GCC inlines it: the bg, left, top and width bytes arrive as one literal pool word (0x07011600), the height is `(n + 1) * 2` stored with `strb` into a stack WindowTemplate, palette 15 is stored with `strb`, and the base block 0x139 is built as `movs 58; adds 255` then `strh`. `windowCalls` in dist/start-menu.js only follows the call form with registers or stack slots, so it never matches. Fix: also recognise the pool word form, and edit left, top and width by rewriting that pool word when nothing else reads it.

## Still to look at

- FireRed Bag screen: `gBagBg_Gfx` is at 0x420318, the Bag pictures are at 0x420878. `findBagScreen` only looks within 40 bytes of a pointer to the bag sheets, which is not where FireRed keeps its background.
- FireRed Battle menu windows and the Emerald Battle panel: not yet traced.

## Fixed: Emerald Start menu (9 Dec 2026)

The packed literal form is now read (dist/start-menu.js, `poolCalls`). Found on all five pokeemerald builds above plus the two Emerald based ROMs, at left 22, top 1, width 7 as in the source. Position edits write one byte of the packed word, only when that word is read in one place. In the game (headless mGBA, Emerald based ROM): moving left from 22 to 18 moved the menu four tiles left. The older call form is tried first, so FireRed is unchanged.
