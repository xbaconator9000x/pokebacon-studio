# Exports that do not stop to ask

Status: implemented and unit tested; not released. Not yet exercised on a real project that overflows palettes (no such fixture available), so the palette path is verified by tests of the decision logic and by code review only.

1. Source exits. When a map tile stores zero behaviour on top of a source ROM exit and no decision was recorded, export no longer opens "Review JSON exit behavior". The source behaviour is kept (other height, collision and layer settings are unchanged), the choice is recorded in `nativeExitHistory` with `auto: true`, and a toast says how many exits were kept. To switch an exit off, remove the warp. Earlier explicit decisions are respected and now stay respected after the tile is edited again (they used to expire whenever the tile's settings changed, which re-asked on every export; the Shattered project had 8 such JSON decisions).
2. Palettes and tile space. Failures that used to tell the user to tick "static tiles" or "prepare shared palettes" now retry once with both on. The export review carries a warning saying so, and the saved export preferences keep the user's own choices, so one tight export does not turn animation off for later ones. Static artwork is also switched on automatically when palette preparation is ticked.

Limits: colour conversion on a real overflow still loses colours because the GBA allows 13 background palettes of 15 colours; the review preview shows the result. A live palette meter while painting would prevent overflow earlier and is the next step.
Files: dist/export-escalation.js, dist/native-exit-review.js (`keepNativeExitsActive`), dist/app.js, tests/export-never-blocks.test.js.

## ROM refresh never asks (overlap and moved exits)

`refreshProjectFromROM` takes `autoResolveEventCollisions` (default true).

- A new native NPC, sign or trigger that lands on a project-authored event is resolved as keep-json: the native duplicate is archived in `map.refreshArchivedEvents` (recoverable) and its activation suppressed on export. A native warp on an authored gate is kept alongside it (`keep-both`), because exits are never disabled without review.
- A saved exit whose native warp record moved binds automatically when the map has exactly one native warp; otherwise the native link is dropped and the authored endpoints stay. Both are non-blocking `removed-portal-auto` notices.
- Explicit `eventCollisionBindings` still win, and `autoResolveEventCollisions:false` restores the old blocking review.

Verified headlessly against the Shattered project and the experimental Shattered ROM: 41 blocking conflicts before, 0 after (107 notices). There is no unit harness for refresh yet, so this is covered by that manual run only.

## Layer overlaps never block export

- A saved "keep visual masks" layer decision no longer expires when the tile is edited (`auditProjectLayers` ignores the stored state for `visual` choices).
- At export, any still-undecided layer overlap is resolved as `visual` (artwork stays exactly as drawn, movement untouched), recorded in `layerDecisionHistory`, and announced with a toast. Walk-behind and split-ground remain explicit choices in the Layers review.
- Tests: `tests/layer-decisions-stick.test.js`.
