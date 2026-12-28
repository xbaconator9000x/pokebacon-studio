# Safe local source-tile layer copies (draft)

This adds a layer copy workflow to the source-backed map editor, not a new global tileset replacement or binary ROM editor. Show source graphics, tap the cell, expand **Tile layering**, choose drawing order, and copy the tile with that layer. The selected cell is updated and queued atomically with the appended tile; use the ordinary eyedropper and brush to reuse the copy. The source-bank art words and all unrelated native attribute fields are unchanged. Collision and elevation of selected destination cells are preserved. If an identical layer variant already exists it is reused.

The allocator verifies assigned bank, native packing, range, ownership, map and border usage, original byte CRCs and available capacity. Unreviewed mixed-layout decoders, partial aliases, shared physical layout, stale bytes, conflicting BVD changes, existing out-of-range references and a full bank fail closed. A reviewed mixed Heart & Soul FRLG lab compact attribute decoder is supported along with reviewed ordinary RSE/FRLG source profiles. No claim is made for arbitrary mixed-layout banks. Compiled ROM editor paths are unchanged.

## Acceptance (development draft, not released)

- 34 focused source map / assigned metatile / BVD / layer-copy regressions passed, including immutable art and native bits, static map-owner guards, stale/refusal paths, full-bank refusal, ordinary project history and JSON restoration.
- Actual Chromium mobile 412×915: imported the authorised local Yellow source ZIP, used eight graphical layer-copy actions to produce IDs 815–822, reused two of them through normal eyedropper/brush for seven further cells, queued and exported source ZIP. All 15 replacements matched the independent exact source diagnostic. Manifest comparison confirmed only the two intended bank files and corresponding one map binary changed, alongside Studio editor JSON and report. Original bank prefix and map cell collision/elevation bits were byte-identical. No raw game assets are included in this repository or fixture tests.
- Earlier native diagnostic proved that changing the affected compact layer attribute from NORMAL/SPLIT to COVERED removes the counter clipping; the entire rival is visible on the same coordinate, with save unchanged. The append-only allocation itself compiled in an isolated native build. **Fresh native traversal of the actual UI export and roaming aides remains pending**. The old save's `LoadSavedMapView` can restore pre-edit map IDs until leaving/re-entering the map; there is no automatic old-save rewrite. Existing save files are never modified by the editor.
- Source integrity gate passed (2176 deployed fingerprints). No release, source port beyond the reviewed scope, Android/device or all-game runtime claims.

## Follow-up: selected South exit / warp rule

Source maps → Show source graphics → Rules → South exit / warp; tap the existing exit cell. Studio verifies a unique existing walkable source warp with matching elevation, a concrete reciprocal destination, and a blocked southern threshold or map edge. It then reuses or appends a copy with only native behavior 0x65 (south arrow warp) changed. The art, layer, flags, collision, elevation, event and destination stay unchanged. The rule is not a general warp creator. The variant is included in normal project history and source export. New queued warp-copy IDs are refused on non-warp cells in the same bank; changed destination binding and stale source bytes are refused.

All seven source maps assigned to the reviewed Lab_Frlg bank contain 14 declared warps. Six center exits already use native south-arrow behavior. Three exit cells in the early Pallet laboratory were normal-floor behavior despite valid destinations. Two Cinnabar laboratory side aprons are normal but have an adjacent functioning center exit, so they are not silently changed. Three Cinnabar interior entrances share a normal-behavior tile at their northern threshold and merit a separate matching entrance rule/native test, not a southern-arrow substitution. This change does not automatically reclassify any of those maps.

Mobile Chromium 412×915 acceptance: the three existing Pallet Lab exit cells were tapped under the actual South exit rule, producing IDs 823–825. Source ZIP manifest comparison confirmed only the same three source files changed (plus Studio editor JSON/report). All three added compact attributes are 0x0065; graphic words match the original IDs 656–658 and all map cell collision/elevation bits remain unchanged. Exported source delta is private; no game data is committed. Native fresh traversal of this new UI export remains pending. The broader source regression suite passed 37 focused tests; source and feature-audit gates passed.


## Native non-animated doorway rule (draft, not a release)

Rules → Non-animated doorway / warp operates on a selected existing source
event, not on an arbitrary tile. The source must be an ordinary walkable
threshold with exactly one same-elevation open approach, no local competing
coordinate/tile/warp script, and a concrete reciprocal native return tile with
reviewed existing behavior. The native 0x60 behavior must be declared by the
source engine. Existing art, collision, elevation and drawing layer are
preserved. The allocator reuses a verified exact-art native variant or appends
one without changing shared original metatiles. Every selected cell saves a
separate source/return identity even when all three share one appended ID.
Stale bindings, unrelated ordinary brush copies, endpoint or approach edits,
or simultaneous map resizing fail closed. Remove map changes or repaint back
to the original to discard the associated per-cell rule.

Rules → Review declared warp tiles is an explicit, read-only per-map check.
Normal tiles, unsupported native banks and out-of-layout declarations require
review; nearby ordinary apron tiles may intentionally remain inactive. This is
not a full gameplay certification or an auto-fix. The mixed compact lab bank
is now read using its separately reviewed 16-bit decoder in this catalogue.

Synthetic regression tests cover exact variant reuse, undo/project save and
reopen support, stale or missing per-cell identity, unsupported behaviors,
scripted/blocked thresholds, ambiguous return, approach changes and return
cell changes. Actual Cinnabar source acceptance is separate: one native tile
826, three local source cell replacements and three separate doorway identities;
the result requires native gameplay replay before claiming runtime success.
