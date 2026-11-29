# Exports that do not stop to ask

Status: implemented and unit tested; not released. Not yet exercised on a real project that overflows palettes (no such fixture available), so the palette path is verified by tests of the decision logic and by code review only.

1. Source exits. When a map tile stores zero behaviour on top of a source ROM exit and no decision was recorded, export no longer opens "Review JSON exit behavior". The source behaviour is kept (other height, collision and layer settings are unchanged), the choice is recorded in `nativeExitHistory` with `auto: true`, and a toast says how many exits were kept. To switch an exit off, remove the warp. Earlier explicit decisions are respected and now stay respected after the tile is edited again (they used to expire whenever the tile's settings changed, which re-asked on every export; the Shattered project had 8 such JSON decisions).
2. Palettes and tile space. Failures that used to tell the user to tick "static tiles" or "prepare shared palettes" now retry once with both on. The export review carries a warning saying so, and the saved export preferences keep the user's own choices, so one tight export does not turn animation off for later ones. Static artwork is also switched on automatically when palette preparation is ticked.

Limits: colour conversion on a real overflow still loses colours because the GBA allows 13 background palettes of 15 colours; the review preview shows the result. A live palette meter while painting would prevent overflow earlier and is the next step.
Files: dist/export-escalation.js, dist/native-exit-review.js (`keepNativeExitsActive`), dist/app.js, tests/export-never-blocks.test.js.
