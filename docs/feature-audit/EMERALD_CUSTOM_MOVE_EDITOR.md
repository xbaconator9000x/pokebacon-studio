# New move in the Emerald Expansion source workshop

On the audited Emerald Expansion source (rh-hideout commit `4da9230cf7c1f1d7b0d47b45783b202666fffece`), open **Engine & source → New move** after attaching the original source. Set the name, type, power and PP and choose Pound, Scratch or Tackle's existing animation. Queue it, then use **Review & build → Export source project ZIP**. Rebuild the export; the original source files are unchanged.

This supports one new move per project from the physical single-hit contact template. It is learned by Bulbasaur at level 2 in the pinned Gen 9 learnset. The ID is appended after Max Moves; it doesn't replace or renumber an existing move. The app locks this option for other engines, incompatible source or conflicting learnset configuration. Keep the original source attached to edit the backed-up Studio project; the modified output ZIP is for rebuilding.

The actual editor ZIP's default-template engine files match the [native Stone Tap proof](https://github.com/xbaconator9000x/pokebacon-studio/pull/197) byte-for-byte. That proof used mGBA to verify learning, selecting and naming the move, playing Pound's animation and dealing damage, and reloading boxed Pokémon bytes with the ID intact. Alternate input/animation selection has passed editor/export validation, not individual emulator tests. Cold Flash Save/Continue, wider learner lists, editing animation frames, alternate effects on the new move, contests, linking and ROM binary support are not established.

Run the editor check on the pinned source with the repository's JSDOM test environment:

```sh
PB_EMERALD_EXPANSION_SOURCE=/path/to/pokeemerald-expansion \
MAP_STUDIO_QA_RUNTIME=/path/to/jsdom/node_modules \
node scripts/test-custom-source-move-ui.mjs
```
