# Reviewed longer native GBA text (development checkpoint)

The Hex workspace now offers **Relocate longer GBA text** next to equal-size range replacement. Enter the original source offset and exact original text, then the longer replacement. Preview discovers candidate normal aligned and packed little-endian pointers; expressly confirm every candidate before queueing a relocation. No bytes are changed on preview. Changing inputs invalidates confirmation. The review lists the old/new encoded lengths and queued address; it can be removed or undone, and survives saved project JSON.

At export the same tracked ROM allocator used for native tables creates a new text block and relinks confirmed pointer sites. Source text stays in place. Reject stale source bytes, missing/extra direct users, offset and interior references, overlapping plans, overlaps with other compiler writes, and newly introduced compiled references. The table and text relocations share an atomic trial writer, so an allocation failure leaves the original output and metadata untouched. Source-only GBA and IPS exports and full-project compilation use identical reviewed relocation logic.

Scope: plain terminated native GBA text, including line and scroll controls, but no compressed strings, advanced dynamic tokens or computed ownership inference. Raw candidate matching is not semantic proof: builders must inspect each user and test in the target game. Stock revision and physical Android acceptance are still outstanding.

Tests: exact source modules exercised via an isolated JavaScript harness against synthetic bytes (40 assertions passed); focused Node and actual mobile browser regression included for CI. Formal HMA-TXT-03 remains `not_verified`.
