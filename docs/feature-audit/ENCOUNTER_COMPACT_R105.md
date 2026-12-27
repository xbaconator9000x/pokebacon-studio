# Compact encounter authoring (draft)

Exact stock Emerald Route 102, same original ROM, actual 412×915 editor:
first slot top moved from 562 to 341 pixels; open row reduced 286 to 196,
collapsed rows reduced 90 to 48. Six complete slots now visible above
the footer (previously one), with a seventh partially visible. Collapsed
rows expose species name, native sprite, level range, and chance. Inputs
retain meaningful touch sizes and the default first open slot. Table help
is expandable, rate and enabled compact, copy/paste and weighted JSON
side by side, totals and reset together. No native table writer changes.

Source table fields remain editable, with a smaller direct row, inline
raw ID disclosure, two compact navigation tools, and a one-strip footer.
Both exact stock Emerald and exact Emerald Expansion source paths were
exercised through the actual mobile browser with portrait/landscape,
invalid odds, edits, undo/redo, cold reopen, compile/export or source ZIP,
and independent rod totals and reset. Native runtime not changed or retested.

## Named cave report (separate next milestone)
Read-only exact stock Emerald discovery has 124 encounter rows and every
row map key resolves. Names for these maps are generic Map 24.xx, which
explains named search misses. Comparing map keys to the local reviewed
source map group ordering:
- Cave of Origin entrance (24.37) and 1F (24.38): land; 24.39–41 are
  unused R/S-style rooms with land tables, B1F 24.42 has no table.
- Sky Pillar 1F/3F/5F (24.79, 24.81, 24.84): land. Entrance/outside,
  2F/4F/top (24.77/78/80/82/85) have no existing table.
- Altering Cave 24.106 has nine land rows sharing the same key; do not
  treat a first match as an unambiguous variant or enable weights.
These observations are not implementation of a new name resolver or
variant writer; leave that separate.
