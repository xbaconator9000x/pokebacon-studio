# Better palette packing

Status: implemented and unit tested; not released. Not yet run against a real project that overflowed palettes.

The native artwork packer assigned 8x8 tile colour sets to palettes greedily, which can report overflow for art that an exact assignment fits. `dist/palette-packing.js` drops tile sets contained in larger ones, then tries up to 400 seeded orderings plus a merge pass. `palettesFor` in `native-artwork-pack.js` uses it only when the greedy result is over budget and no tile has more than 15 colours, so layouts that already fit are unchanged. On 40 synthetic layouts built from 14 hidden palettes, greedy used one palette too many in 12 and the new packer matched it elsewhere (tests/palette-packing.test.js plus a throwaway comparison). The export dialog shows the palette count from the last export.

Limits: the limit is still 13 background palettes of 15 colours, so some art cannot fit exactly. A live meter while painting is not built; it needs the per-tile colour sets, which only exist inside the export pipeline.
