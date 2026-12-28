# Graphical source map walking rules

Open Source maps, show source graphics, choose Rules, then Walking rules. The familiar Encounter grass, Walkable, Blocked and Keep ROM rule labels reuse the standard editor's rule vocabulary and colours. 
- Native behaviour, collision, height and layer are shown individually. The optional overlay marks blocked, known ordinary ground and verified encounter grass; unknown effects are not painted as ordinary ground.
- Encounter grass keeps artwork intact, clears collision, and preserves elevation. Existing grass stays the same metatile. Otherwise the source must contain a same-bank variant with identical tile words and identical non-behaviour/non-encounter attribute bits. No shared metatile attributes are rewritten. If no safe variant exists, choose actual native grass artwork from the palette.
- Walkable/Blocked affect cell collision only; they do not override native water, ledges, or other effects. Keep ROM rule restores the imported cell only when artwork matches.
- Native mixed-layout FRLG grass requires both MB_FRLG_TALL_GRASS and native land encounter type 1. Compact FRLG aliases and unreviewed attribute layouts are not guessed.
- Grass does not create or populate wild encounter tables. Existing encounter tools remain separate.
- Synthetic mobile tests exercise the familiar rule buttons, exact map-only export, metadata and artwork preservation; actual user source metatile 13 in Pallet/Route1 was separately inspected read-only.
