# Heart & Soul 2.0.6: export edits on Route 39

On a map linked to an animated source tileset, the normal export leaves its original graphics and animation in place unless the creator explicitly asks for static tiles. Shared palette conversion is disabled when any ordinary linked map in the export scope has an animation callback. The export does not automatically retry by preparing shared palettes in that case. The editor lists the affected map(s) and explains the fallback. This does not add support for repacking animated tilesets with new palettes.

Acceptance with a private, exact retail Heart & Soul 2.0.6 input:

1. Serve `dist/` and run `scripts/test-hns206-animated-route-export.py` with the original ROM and a private output directory. The test edits the original MooMoo Farm sign through the phone-size map pin, then uses Compile & review with the original tiles.
2. Run `node scripts/verify-hns206-animated-route-export.mjs ORIGINAL.gba EDITED.gba`. Both animation slots, both tileset pointers, the map grid and all event records must match the input. Only the selected sign's text and its pointer bytes may differ.
3. Neither test plays the exported ROM. No ROMs, saves, or screenshots are included in the source patches.
