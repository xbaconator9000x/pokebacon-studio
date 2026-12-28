# Native source line brush

**Draft R159, PokéBacon Studio displayed version 4.79.3.** This adds a
touch-friendly straight-line tool to the existing native source map painter,
not an automated smart/path autotile algorithm.

1. Open **Engine & source → Tools → Source maps** and choose a map.
2. Tap **Show source graphics**, sample a tile using **Eyedropper** or the
   assigned palette, then select **Line**.
3. Tap the start of the line. A gold outline marks that tile. Tap the end.
   By default the line snaps to the dominant horizontal or vertical axis.
   **Allow diagonal lines** uses a deterministic grid line instead.
4. Leave **Copy sampled collision and elevation too** unticked to preserve the
   destination metadata. Inspect and set walking rules separately if needed.
   Cancel a half-finished line with **Cancel line** or choose another tool.
5. **Queue map changes**; normal undo/redo, save, reopen and source ZIP export
   are the same as for the single-cell paint tool.

A multi-cell operation is validated before changing the grid. The existing
native assigned-bank brush identity must match, every changed cell is in
bounds, and any line that would change an existing or locally moved declared
warp is refused in its entirety. The user can review that cell individually.
Events, connections, source tileset art/behaviours, collision and elevation
are not overwritten by default. Diagonal mode does not imply a walkable
four-neighbour route; check movement separately.

Focused tests cover horizontal/vertical snap, reverse and diagonal endpoints,
single cell, out-of-bounds, incompatible brush, explicit metadata copying,
target metadata preservation, original and moved warp refusal and source
immutability. Synthetic actual mobile acceptance at 412×915 covers the
two-tap line, warp refusal before any partial edit, queue, undo/redo, cold
reopen, rotation and exact exported block words. The actual synthetic fixture
contains no game art and all existing warp/event/other source files remained
unchanged. Screenshot evidence is version-captioned in the private proof.

A separate actual mobile test used a disposable copy of the authorised
R157 Yellow Heart & Soul source. It sampled the native Pallet Town tile
0x28E, painted a horizontal line between x4 and x8 at y8, queued changes and
exported the reviewed source ZIP. Independent decompression compared all
37,191 original files. Exactly one file changed
(`data/layouts/PalletTown_Frlg/map.bin`, 1,360 bytes), and exactly three
cell words within the five-cell line changed; every destination collision
and elevation bit matched the original. The changed map file SHA256 was
`524d1eb454c7acff750e9ba832442761c1f15e9f6211652b930999c8e3a774f0`.
The original project, actual game story and all other 37,190 source files
were untouched. This was an editor export acceptance, not in-game testing
or a creative Pallet Town revision.

## Bulk warp safety extension (draft R161)

Line, bucket fill, rectangle transforms and Porymap prefab stamps construct a complete local candidate before changing the map. Compare native block words at original warp coordinates, locally moved warp coordinates, and other map owners referencing the same physical map binary, including queued peer event moves. A change at any protected position refuses the entire operation. A matching word is allowed; explicit single-cell and reviewed doorway operations remain available. Shared-layout acknowledgement remains required for valid ordinary bulk edits. This does not assert all script-driven transitions or every native tile behaviour have been detected.

Actual mobile test uses two synthetic maps sharing a 5×4 map binary. The shared warp blocks a line and rectangle, the original warp blocks an all-map fill and prefab, and a safe two-cell prefab queues, undoes, redoes, cold reopens and exports exactly two native words. Every other original file remains byte-identical. No campaign source edited.

## Local draft protection (R162)

A map preview has its own baseline (cells, borders, header flags, existing events, connections and staged native duplicates/warp destinations). Changing the map selector, opening another source tool or Review & build, or closing the source map dialog checks that baseline. If the preview differs, the current editor remains open and the attempted navigation is refused. Queue commits through the existing validated project history. Discard unqueued reloads the previously queued map edits, not the original source or whole project. A browser reload/power loss can still discard edits that were only in the local preview; queue early and back up your project.
