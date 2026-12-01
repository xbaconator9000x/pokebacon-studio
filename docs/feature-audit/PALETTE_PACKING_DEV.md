# Better palette packing

Status: implemented and unit tested; not released. Not yet run against a real project that overflowed palettes.

The native artwork packer assigned 8x8 tile colour sets to palettes greedily, which can report overflow for art that an exact assignment fits. `dist/palette-packing.js` drops tile sets contained in larger ones, then tries up to 400 seeded orderings plus a merge pass. `palettesFor` in `native-artwork-pack.js` uses it only when the greedy result is over budget and no tile has more than 15 colours, so layouts that already fit are unchanged. On 40 synthetic layouts built from 14 hidden palettes, greedy used one palette too many in 12 and the new packer matched it elsewhere (tests/palette-packing.test.js plus a throwaway comparison). The export dialog shows the palette count from the last export.

Limits: the limit is still 13 background palettes of 15 colours, so some art cannot fit exactly. A live meter while painting is not built; it needs the per-tile colour sets, which only exist inside the export pipeline.

## Live palette meter

`dist/palette-meter.js` counts GBA palettes for the active map as a chip in the map bar ("Palettes 6/13"). It renders the map through `drawMapContent`, builds a colour set per 8x8 tile, and packs them with `packColourSets` (400 ms budget). It re-runs 700 ms after any art change or map switch, and skips maps over 6,400 tiles. States: ok, tight (12 or 13), over, over-colours (tiles with more than 15 colours). It is an estimate of the packed result; the real export still decides. Tests: `tests/palette-meter.test.js`. On the Shattered Viridian Forest map it reads 13/13 (tight).
