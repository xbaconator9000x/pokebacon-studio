# Map Maker: edit a game's source maps (4.91.0 development candidate)

1. Attach your original source ZIP in Engine & source. Keep your backup.
2. Open Map Maker → Maps → **Edit maps in attached source**. Search for the game map and tap its name. This opens its real native cells, not a portable design copy.
3. The game artwork loads automatically. Use Eyedropper or the native tile sheet, Paint and Line. Rules lets you paint walkable, blocked or supported encounter grass. Height and collision can be edited for the selected tile. Tile layering creates a reviewed native variant rather than changing every use of the old tile; unsupported artwork or metadata is refused.
4. Tap **Save map changes**. Undo/Redo refers to the last saved project change. Discard unqueued only clears the current unsaved preview. Unqueued changes prevent leaving the editor.
5. Open **Review & build**. The review lists changed source files. Export source or build using the supported compiler profile. The original archive is untouched. Existing map geometry, events, links, and shared banks are kept unless deliberately changed by their reviewed editors.
6. Open the same map after saving/reopening the project. The same exact original source must be attached. A different revision cannot silently inherit the native binding.

**Copy source maps for design only** is deliberately separate: use it for freeform artwork or ordinary portable map planning; those edits are not automatically native source changes. Unsupported native layouts, shared map edits, missing artwork and unsafe warp behaviour remain subject to the existing source adapter guards. A visual copy is never promoted to a native map without validation.
