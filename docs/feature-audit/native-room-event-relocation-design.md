# Ordinary Map Maker: new native room and move existing events

Status: design / verified source inspection only. No implemented workflow, export, release, or native gameplay claim. This covers routine moves of original NPCs between any supported native maps, with a separate reviewed map-creation adapter for each native engine. It does not expose source text or toolchain menus to ordinary users.

## Intended workspace

1. In Map Maker, open **Maps → New room**. Choose an existing native interior as the template; preview its imported art, layers, collision and dimensions. Select destination region/era and room name, and choose whether to copy terrain only (default) or copy reviewed map-local events. No existing map is replaced.
2. A new room must be a real independent native map before editing. Reserve the next native group slot without shifting existing IDs; allocate a unique native layout and scripts symbol, retain exact tileset ownership and map version, insert engine-appropriate script include and generated map registration. Export/reattach while the archive-bound authoring transaction is still required; do not pretend an editor-only room is native.
3. Select **Connections → Door / warp**, tap the new exterior threshold and its empty interior mat, review travel direction and both return targets. This builds on the existing native portal planner, which validates free native thresholds and walkable approaches. When a mat spans multiple tiles, the ordinary door tool should offer adding a reviewed return link from each valid mat cell, rather than making adjacent mat tiles dead ends.
4. Select **Events → Move existing character**, tap an existing native event, pick the destination map and tile. Offer move (not duplicate) as default, show a clear preview of affected maps and preserve sprite, facing, interaction, original script, persistent flag, and native trade/trainer identity. A reviewed cancellation restores the unchanged project. Multiple NPCs may move together.
5. Review and save/export once; any missing technical support must produce a user-readable blocker and leave the original source and existing map data intact.

## Native safety contract

The initial cross-map event adapter should support stationary, ordinary unflagged NPC object rows with no named local ID, no trainer or berry marker, no local movement dependence, and explicitly reviewed portable script call graph. In particular:

- Bind exact archive ID, source/target maps, object index and whole row identity, source and target object table checksums, destination coordinates/terrain and event occupancy; calculate output entirely from the authoritative original rows. Never permit imported JSON to supply arbitrary executable scripts or replacement object rows.
- Restrict source removal to a contiguous object-table suffix, otherwise refuse (removing an implicit local ID can shift other objects). Reject if map script or native code references affected object IDs or source/destination map-local behavior. Local-ID constants, scripted movements, map-specific flag conditions, trainer scripts, object-copy and warp/trigger events are separate extensions, not silently treated like simple NPCs.
- Destination must be in bounds, walkable, same reviewed elevation, unoccupied; source and target event ownership must be independent. Distinguish shared tile layouts from shared event/script ownership, as they are different.
- Reuse original global script references. Do not copy script text or allocate a new flag when preserving an existing once-only NPC. Prove the active target-specific script and its reviewed call graph are safe, not just a matching dormant label.
- Atomic export changes only intended native map object lists/local coordinate fields, with stale and forged plan rejection; reject concurrent pending edits on affected maps unless composition is proved. Provide review, undo/remove and reattachment/update validation. Source maps and other scripts remain byte-identical when not selected.
- A move and a duplicate are different actions. A duplicate of a once-only trade intentionally shares the old completion flag unless the user chooses a distinct new service with a new reviewed identifier; do not silently offer a duplicate in the first implementation.

## Actual Yellow example: source facts

The desired story is now **all three people remain in Cerulean**: Bulbasaur and its caretaker stay in House3, original Dontae and his wife move to an unused house near Slowbro in both eras. Prior Celadon rooms are kept empty with their existing links for future use.

- Early Kanto Slowbro (32,29), lady (33,29); later Kanto lady (28,41), Slowbro (29,41). Exact vacant doorway subject to visual/coordinate inspection; do not assume a tile from the numbers alone.
- The native early Celadon relocation room has only two ordinary unflagged stationary objects at (2,2) / (7,5), late room has them at (2,2) / (8,5). Their original global scripts are `CeruleanCity_House3_EventScript_Dontae` and `CeruleanCity_House3_EventScript_OldWoman`. Leave both old map headers, layouts, outdoor warps and return mats unchanged.
- The actual PikaYellow active script uses `INGAME_TRADE_JYNX` and `FLAG_PY_FRLG_DID_ZYNX_TRADE` (0xB44), not the dormant base script's zero-valued shared H&S flag. Keep the original labels, donation metadata and native trade table unchanged: ZYNX Jynx for Poliwhirl, DONTAE OT ID 36728, PID 0x498a2e1d, held Fab Mail, IVs 18/17/18/22/25/21. No second independent trade.
- Early indoor group 72 has slots 0–9; late indoor group 14 has slots 0–5. Append distinct new interiors to appropriate groups without changing any existing ID. Choose a reviewed region-native template/header (Cerulean music/section, correct era and game version); native layout metadata and conditional script registration differ from the Emerald-only constructor. Current map creation explicitly refuses Hoenn-incompatible profiles and conditional script includes, so a reviewed H&S/Yellow adapter is needed before this workflow can run.
- Existing Celadon interiors can remain accessible; do not add new NPCs there yet. Existing Bulbasaur house, gift, display/happiness condition and its linked door are untouched.

## Tests before completing the tutorial

Source fixture: confirm exact two-row relocation, no unrelated changes, same scripts and completion identity; reject forged/changed binding, non-suffix actor removals, hidden/trainer/trigger/warped or blocked destination, duplicate object, occupied destination, target-specific script dependency and undo/reopen. New room test: preserve all existing IDs, proper layout and era/game version, include exactly once in each supported build profile, no copied events, independent tile layout, stale IDs rejected. Connect and reattach tests: enter/return through all supported mat cells with correct direction, no silent duplicate warps.

Actual Yellow source: capture both candidate Cerulean outdoor spots, new interiors, selected portal review, existing events → destination, and empty Celadon room, all in the ordinary editor with 4.91.0 development labels. Compile exact source output; before/after native save tests with both eras, decline and wrong species leave party and flag untouched; successful Poliwhirl exchange produces exact original ZYNX and sets 0xB44 once; talk to relocated wife; verify ordinary Save and independent cold Continue, repeat/other-era trade cannot pay again. Recheck original Bulbasaur house and both now-empty Celadon rooms. No native pass until actual emulator checks run.
