# Keep Johto animation running while rebuilding artwork

For the exact retail Heart & Soul 2.0.6 ROM, verify the Johto General callback and that the secondary bank has no callback. The exporter preserves primary slots 416–511, including reserved gaps. New artwork using existing colours can use the secondary bank. Static tiles never borrow an animated graphics slot. An animated 8 × 8 quadrant must remain unchanged in the map canvas; painting over the quadrant fails closed rather than silently freezing it.

In **Projects → Animated tiles**, Route 39 exposes **Johto flower animation**. It can substitute colours already in the flower palette across all five native frames, preview them, restore the original and save to the project. The export updates the five frame pointers as needed. It retains the original timing, destinations, callbacks, palette data, shore and waterfall tables. Other maps sharing these native flower graphics receive the same flower recolour; this is not a per-map override. This adapter does **not** provide arbitrary palettes or support callbacks from other ROM revisions. Those remain guarded.

## Reproduction with private inputs

- Run `node scripts/verify-hns206-animated-art.mjs ORIGINAL.gba PRIVATE-OUT.gba --flowers` on the exact original. The test adds one new static graphics tile near the Route 39 flowers, edits all five flower frames, and reimports. It checks all original animated cells' tile and palette references, the primary graphics bank, map events and collision.
- Serve `dist/` locally. Run `scripts/test-hns206-flower-editor-mobile.py ORIGINAL.gba --out PRIVATE_DIR` with Playwright and Chromium. It changes three petal colours using the mobile editor and exports through Compile & review. Run `node scripts/verify-hns206-flower-export.mjs ORIGINAL.gba PRIVATE_DIR/flower-editor.private.gba` to prove only the five expected frame pointer entries and newly allocated frame bytes differ.
- Native visual comparison used mGBA with the same private Route 39 Flash checkpoint for both original and browser-exported builds, captured at the same cadence. The test checkpoint was positioned at (28,17). No save or ROM is included here.

## Route 47: shore water and waterfalls

**Projects → Animated tiles** now selects Flowers, Shore water and edges, or
Waterfalls. A preview uses a palette referenced by the opened map if possible.
Palette selection only affects the preview. The colour substitution edits all
frames of the selected loop without changing its timing. Restore resets just
that loop. Saving on any supported map retains edits to all three shared loops.

The exact Johto General initializer has three active streams: flowers at slot
508, shore tiles at slot 416 and waterfalls at slot 450. Route 47 (0.29)
uses both water streams. The eight waterfall entries are four distinct phases
repeated. They are an interior window of eight 48-tile sheets, so the writer
copies each full sheet and changes only the 12 tiles read by the waterfall
callback. This retains the other graphics in those sheets. The alternate
land-water edge function is not dispatched by this exact executable. Other
primary or secondary callbacks and arbitrary palette rebuilding remain
unsupported.

- `scripts/test-hns206-water-editor-mobile.py` imports Route 47, recolours
  both loops, switches between them, saves, and exports from the touch editor.
- `scripts/verify-hns206-water-export.mjs ORIGINAL.gba EDITED.gba` verifies
  sixteen frame pointer changes, expected bytes and unchanged sheet prefixes,
  suffixes, flowers, map and game code.
- `scripts/test-hns206-johto-loops-mgba.py` compares native frame dispatch
  to exact frame bytes in both VRAM destinations, using a private Route 47
  Flash checkpoint at (48,32) with a fresh map view. For that position the
  expected SaveBlock location prefix is `0500000030002000001d`.
  mGBA verified eight distinct shore phases at 8 ticks, and four distinct
  waterfall phases repeated across eight entries at 16 ticks, before and
  after recolouring. This is not a compatibility claim about other revisions.
