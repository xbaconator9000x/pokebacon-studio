# Porymap source-map bucket fill

The existing Engine & source map grid now supports four-neighbor contiguous
bucket fill and all-matching replacement. Match by metatile, collision,
elevation or entire 16-bit cell. Only the chosen field changes: a metatile
fill preserves permission/elevation bits. Diagonal adjacency and row wrapping
are excluded. Original-layout metatile IDs only; no new palette or tileset
binding is inferred.

The tool changes only the local grid until queued; the existing reviewed source
map transaction retains shared-layout approval, exact before/after cells,
undo/redo, project save/reopen and normal source ZIP export. Source files,
event scripts, map metadata and neighbor layouts are preserved.

This is a bounded source-authoring improvement, not arbitrary-engine or full
Porymap parity. No compiled-ROM or native traversal claim.
