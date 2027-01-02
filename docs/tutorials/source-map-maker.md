# Edit a game map in Map Maker (4.91.0 development candidate)

1. Attach your original source ZIP. Keep a backup. Open **Map editor → Maps → Edit maps in attached source**. Search for the game map and tap it. The game map opens on the ordinary canvas; your existing Paint, Pick, Rectangle, Fill, Rules and Undo/Redo controls are used.
2. Choose Paint → Pick to copy a visible native tile, then tap the destination. Paint changes native tiles, not arbitrary bitmap layers. Original collision and elevation stay unless explicitly edited. Use **More → Walking rules** for movement and height; Encounter grass and foreground variants are only accepted where the native tile data supports them.
3. Tap **Maps → Save native map changes**, then Review & build source. Export a source ZIP or use the supported compiler profile. The original archive is untouched. Existing events, map connections and geometry are preserved unless deliberately changed using reviewed tools.
4. Reopen the editable project and reattach the exact original source to continue. A changed source, incompatible tile or unsupported art must be reviewed; the app will not silently ignore your work. **Copy source maps for design only** remains separate.

See the [actual illustrated Yellow Pallet Town exercise](../manual/README.md#yellow-grass). Screenshots were captured at 412 × 915 in the v4.91.0 unreleased native Map Maker candidate. Four native block words changed in the verified source ZIP; no native game runtime test was performed.
