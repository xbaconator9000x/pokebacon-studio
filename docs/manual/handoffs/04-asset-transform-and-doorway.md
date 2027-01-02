# Work packet 4 — Asset Workshop transformations and reusable doorway

Draft branch: `draft/task-first-asset-transforms`. Start from the current main and inspect existing Sprite/Asset Workshop, template and tile/object/plant asset schemas. This is independent of ongoing Map Maker/source warp/state/event, bag, economy and NPC artwork drafts. Do not merge, publish, bump versions, overwrite another draft, or modify the main map UI.

## User goal

From the Asset Workshop or existing asset bank, choose a reusable tile or object, transform its artwork where appropriate, and save it as a reusable asset with default but editable native collision/layer behavior. A sideways doorway is the motivating use case, not a dedicated one-off tool. Do not require direct source editing, raw symbols, or a specialist engine workflow for common asset work.

## Acceptance

- Inspect what is already supported before adding controls. Reuse existing Sprite/Asset Workshop operations and project undo/history. Expose rotate clockwise/counterclockwise and horizontal/vertical mirror where valid; no resampling or unexpected colours; preserve transparent pixels and native dimensions, indexed palette and per-frame geometry. For non-square/multi-cell objects, transform the bounding box and tile coordinates consistently or decline safely with a plain explanation.
- Distinguish artwork-only transforms from directional map/elevation/collision semantics. A transform must not silently turn a walkable doorway into an obstruction or rotate a directional trigger incorrectly. Preserve unaffected metadata, preview compatible transformed native rules, and explicitly review or refuse unsupported directional rules. Do not alter existing map placements automatically.
- Support clone/save-as to the existing tile/object/plant template workflow, not replacement of the original by default. Reuse an actual asset from an authorised local project if available; otherwise test with original synthetic neutral pixel assets. Do not obtain copyrighted music or a ROM externally. An example sideways doorway overlay should be reusable against other compatible wall art, with a transparent background and correct tile limits; keep its warp target separate and editable in the ordinary map connection tool rather than hardcoding a destination.
- Verify actual 412px browser flow from existing assets to transform, preview, save-as, reopen, undo/redo and export/import. Test asymmetric art (so rotation is observable), multi-cell collision/layer mapping, transparent pixels, palette integrity, and deliberate rejection of unsafe native behavior. Include desktop/touch controls where feasible.
- Update only the relevant Asset Workshop/doorway guide with actual version-labelled screenshots. Explain the shortest ordinary workflow with no separate specialist UI. If native import/writeback is unsupported, disclose it; do not claim native gameplay without an actual emulator test.
- Return exact draft PR head, changed files, test output, and specific unverified limits. The main integration reviewer will independently check the code and real source/native behavior. No broad refactor or publication.
