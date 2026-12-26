# Source map prefab capture

Capture a named rectangular selection from the existing source map canvas into
the project's portable Porymap prefab library. The selected cell is the
top-left, and width/height are bounded by the map and format limits. Each cell
retains its exact metatile, collision and elevation fields and both original
tileset identities. No tile or palette mappings are guessed. Existing imported
prefab rows (including unknown fields, escapes and formatting) are kept
verbatim. Duplicate names and malformed libraries refuse capture rather than
overwrite.

Capture can use the visible local draft, but never queues or writes those map
changes on its own. The prefab library is retained by the existing project
history/store, downloaded as Porymap JSON, and stamps through the existing
reviewed grid transaction. The attached source library file is not overwritten;
download the portable JSON to import into Porymap or another compatible project.

No claim of arbitrary cross-tileset migration, arbitrary sparse capture,
native gameplay traversal or full Porymap parity.
