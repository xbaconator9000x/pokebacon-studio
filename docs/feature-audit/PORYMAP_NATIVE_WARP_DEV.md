# Reviewed source warp destination editing

Engine & source → Maps → Existing events → select a native warp → Warp destination. Preview a target map's actual fixed warp rows by native index, landing coordinates and whether the existing return route leads back to the selected source warp. Select the reviewed landing and explicitly confirm changing only the source warp, then queue the map and use ordinary project undo/redo and Review & build ZIP export. The destination and other map rows remain untouched.

Only known fixed destinations with numeric native indices are edited, preserving string vs numeric storage. No indices are allocated/reordered. Missing, dynamic, ambiguous or stale owners/target rows, self-targeting the same warp, and competing edits to the landing row are refused. The tool does not invent reciprocal links or prove runtime accessibility, collision, transition or event behavior. Original source bytes are preserved except reviewed primitive destination tokens.

Acceptance: tests/source-map-porymap.test.js verifies preservation, stale and conflict refusal, history and ZIP reimport. scripts/test-source-warps-mobile.mjs exercises exact Emerald Expansion source 79dd436920845ebc145577649de624f65298c209 using the actual phone-size editor and original mapjson compiler; it requires a local authorised source checkout and runtime dependencies, with no source assets included in this repository.

## Reciprocal pairing

The destination preview also displays its existing outgoing map and warp index. Toggle **Pair both warps (two-way)** and explicitly acknowledge that both displayed routes will be replaced; former destinations are **not** rewritten. The reviewed source and landing are staged together. Selecting an existing forward destination can repair only its return route. Both native rows must have valid fixed original destinations and unchanged identity. The editor refuses any queued edits to the landing or competing writes to either endpoint, including overlap with other pairs. Existing coordinates, indices, metadata, events, binary layouts, scripts and unrelated return routes are untouched. This does not establish terrain passability or verify gameplay traversal.

Run the private native mobile acceptance with the same documented source pin and add `--pair` to test reciprocal authoring, return-route visibility, undo/redo/cold reopen and exact two-map ZIP plus native compiler output.
