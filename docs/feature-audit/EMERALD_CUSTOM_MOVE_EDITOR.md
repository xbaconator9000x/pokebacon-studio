# New move in the Emerald Expansion source workshop

On the audited Emerald Expansion source (rh-hideout commit `4da9230cf7c1f1d7b0d47b45783b202666fffece`), open **Engine & source → New move** after attaching the original source. Set the name, type, power, PP, accuracy (1–100%), damage category (Physical or Special) and whether it makes contact. Then choose Pound, Scratch or Tackle's existing animation. Queue it, then use **Review & build → Export source project ZIP**. Rebuild the export; the original source files are unchanged.

This supports one new, single-target damaging move per project. Contact is independent of damage category. Existing saved Stone Tap recipes still build as physical contact with 100% accuracy and emit the same engine bytes. It is learned by Bulbasaur at level 2 in the pinned Gen 9 learnset. The ID is appended after Max Moves; it doesn't replace or renumber an existing move. The app locks this option for other engines, incompatible source or conflicting learnset configuration. Keep the original source attached to edit the backed-up Studio project; the modified output ZIP is for rebuilding.

The actual editor ZIP's default-template engine files match the [native Stone Tap proof](https://github.com/xbaconator9000x/pokebacon-studio/pull/197) byte-for-byte. That proof used mGBA to verify learning, selecting and naming the move, playing Pound's animation and dealing damage, and reloading boxed Pokémon bytes with the ID intact. The default template also passed a private cold Flash Save/Continue with the exact same 600 party bytes and 20 PP. The editor checks the alternative Ash Claw fixture (Fire, 70 power, 12 PP, 75% accuracy, Special, no contact, Scratch animation) with queue/reopen and a byte-for-byte source ZIP comparison. Wider learner lists, editing animation frames, additional effects on the new move, contests, linking and ROM binary support are not established.

Run the editor check on the pinned source with the repository's JSDOM test environment:

```sh
PB_EMERALD_EXPANSION_SOURCE=/path/to/pokeemerald-expansion \
MAP_STUDIO_QA_RUNTIME=/path/to/npm-project-with-jsdom \
node scripts/test-custom-source-move-ui.mjs
```

## Native profile fixture

Export the Ash Claw settings above, rebuild against the exact reviewed Emerald
Expansion source, and copy `qa/native/emerald-custom-move-profile.c` into its
`test/battle/ability/` directory. With that engine's normal test toolchain:

```sh
make check 'TESTS=PokeBacon Ash Claw' \
  'TEST_SRCS=test/test_test_runner.c test/test_runner_battle.c test/test_runner_args.c test/test_runner.c test/battle/ability/emerald-custom-move-profile.c'
```

The fixture exercises hit/miss frequency, damage with contrasting Attack and
Special Attack, and whether the target's Rocky Helmet damages the user.
It is not a playthrough or a second Flash check.
