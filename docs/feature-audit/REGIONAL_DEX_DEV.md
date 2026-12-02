# Regional dex and spawn planner (dev notes)

Files: `dist/regional-dex.js` (pure logic), `dist/regional-dex-ui.js` (Game data > Regional dex tab), `tests/regional-dex.test.js`.

- The dex is `project.regionalDex = { name, ids[] }`: a project-side list of species ids, ordered by the author. It does not yet rewrite the in-game Pokédex order in the ROM.
- Fill by biome (`suggestDex`) ranks species by type affinity (outback, rainforest, woodland, reef, wetland, alpine, urban, cave).
- Spawn planner (`planEncounter`) proposes a table per encounter kind using the dex only: evolution stage gated by game progress, strength near a progress target, rarer slots get stronger species, levels rise with progress. Deterministic per seed; Re-roll changes the seed.
- Applying a plan writes the same `encounters` edit the Wild Pokémon editor writes, after validating with `applyGameDataEdits`. Needs a verified encounter adapter; otherwise plans can only be previewed.
- Coverage (`coverage`) lists dex entries that appear nowhere, or in only one place.

Verified: unit tests; UI driven headlessly with stub data (suggest, preview). Not verified against a real ROM: the experimental Shattered ROM has no verified Pokémon table in this app, so the tab shows an explanatory message there. Needs a FireRed or Emerald ROM with a verified table.

Also: Maps screen now has a "Generate region" button that opens the existing Region builder (it was only in Projects).

## Import from a spreadsheet

Game data > Regional dex > Import from a spreadsheet reads a CSV with a `name` column (optional `regional_no` for order, `habitat` for the planner). Rows are matched to the ROM's species by name, because species ids differ between engines. Names not in the ROM (for example regional forms) are listed, not guessed.

Habitat labels map to planner biomes (`HABITAT_BIOMES`), so imported dexes steer the spawn planner on land: a Pokémon whose habitat is "Outback & savanna" is only proposed for outback maps. Habitats are stored in `project.regionalDex.habitats`.

Checked against Pokemon-Opal `data/dex/Australian_Regional_Dex_343.csv` with its master species sheet standing in for a ROM: 337 of 343 entries matched; the 6 misses are regional forms ("Hisuian Growlithe" and so on).
