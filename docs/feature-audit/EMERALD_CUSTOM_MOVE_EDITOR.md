# New move in the Emerald Expansion source workshop

On a reviewed Emerald Expansion source (rh-hideout commits `4da9230cf7c1f1d7b0d47b45783b202666fffece` or `79dd436920845ebc145577649de624f65298c209`, the 1.17.2 pin), open **Engine & source → New move** after attaching the original source. Set the name, type, power, PP, accuracy (1–100%), damage category (Physical or Special) and whether it makes contact. Then choose Pound, Scratch or Tackle's existing animation. Queue it, then use **Review & build → Export source project ZIP**. Rebuild the export; the original source files are unchanged.

This supports one new, single-target damaging move per project. Contact is independent of damage category. Existing saved Stone Tap recipes still build as physical contact with 100% accuracy and emit the same engine bytes. Choose Bulbasaur, Charmander or Squirtle and a level from 1 to 100 in the pinned Gen 9 learnset. Older projects still default to Bulbasaur at level 2. The new entry goes after any stock moves at the same level, preserving their order. The ID is appended after Max Moves; it doesn't replace or renumber an existing move. The app locks this option for other engines, incompatible source or conflicting learnset configuration. Keep the original source attached to edit the backed-up Studio project; the modified output ZIP is for rebuilding.

The actual editor ZIP's default-template engine files match the [native Stone Tap proof](https://github.com/xbaconator9000x/pokebacon-studio/pull/197) byte-for-byte. That proof used mGBA to verify learning, selecting and naming the move, playing Pound's animation and dealing damage, and reloading boxed Pokémon bytes with the ID intact. The default template also passed a private cold Flash Save/Continue with the exact same 600 party bytes and 20 PP. The editor checks the alternative Ash Claw fixture (Fire, 70 power, 12 PP, 75% accuracy, Special, no contact, Scratch animation) with queue/reopen and a byte-for-byte source ZIP comparison. Learners outside these three starters, editing animation frames, contests, linking and ROM binary support are not established. The later ordered-effect section below covers the supported new move effects.

These profiles differ only in the reviewed fingerprint for `src/pokemon.c`; editing or swapping that source after attaching a project is refused. The separate [ordered move-effects compiler](EMERALD_SOURCE_MOVE_EFFECTS_DEV.md) supports both reviewed runtimes for eligible existing moves. New-move and new-ability creation can export together on either of these pins. Other games, Emerald Expansion versions, and patched binary ROMs are not accepted by this source editor.

Run the editor check once per reviewed source with the repository's JSDOM test environment:

```sh
PB_EMERALD_EXPANSION_SOURCE=/path/to/pokeemerald-expansion \
MAP_STUDIO_QA_RUNTIME=/path/to/npm-project-with-jsdom \
node scripts/test-custom-source-move-ui.mjs
```

## Native profile fixture

Export the Ash Claw settings above, rebuild against the exact reviewed Emerald
Expansion source, and copy `qa/native/emerald-custom-move-profile.c` into its
`test/battle/ability/` directory. In that disposable engine checkout, apply
`qa/native/emerald-custom-move-learnset-fixture.patch` with `patch -p1` first.
The test-only patch restores the real learnset in the battle harness, which
otherwise strips learned moves and refuses non-stock numeric IDs. The game
code is unchanged by the fixture. With that engine's normal test toolchain:

```sh
make check 'TESTS=PokeBacon Ash Claw' \
  'TEST_SRCS=test/test_test_runner.c test/test_runner_battle.c test/test_runner_args.c test/test_runner.c test/battle/ability/emerald-custom-move-profile.c'
```

Both tests passed in the engine's mGBA runner. The actual level-2 move slot
played Scratch's donor animation, landed on 75 of 100 controlled accuracy
rolls, dealt greater damage with higher Special Attack despite lower Attack,
and did not trigger the target's Rocky Helmet. This is not a playthrough or
a second Flash check.

## Native starter/level fixture

Create Ash Claw with Fire type, 40 power, 20 PP and Scratch's animation.
Leave accuracy, category and contact at their defaults. Select Charmander as
the learner at level 7. After exporting, apply the same test-only patch used
above and copy `qa/native/emerald-custom-move-learner.c` into
`test/battle/ability/` in the disposable engine checkout:

```sh
make check 'TESTS=PokeBacon starter selection' \
  'TEST_SRCS=test/test_test_runner.c test/test_runner_battle.c test/test_runner_args.c test/test_runner.c test/battle/ability/emerald-custom-move-learner.c'
```

The fixture tests the engine's level-up learning routine at levels 6 and 7 and
uses Charmander's learned move slot in battle. This is not a second Flash test.

## Optional ordered effects

In **Engine & source → New move**, choose **Add effect** to add up to three
If → Then rows to the new move itself. Choose a condition, an effect and a
whole chance from 1 to 100%. **Move earlier** changes the application order.
Remove every row if you want a plain attack. Then queue the move and export
from **Review & build**. Existing move edits are still in the separate
**Move effects** tab and can be exported alongside the new move.

The two reviewed Emerald Expansion revisions use the same list: burn,
paralysis, poison, confusion and flinch. A row can run on a hit or only on
a hit after the target raised a stat that turn. This uses the engine's
ordinary secondary-effect and immunity rules. A changed battle runtime
cannot export the extra rows; an otherwise supported source can still
queue a plain move. Existing projects without effects export unchanged.

For a native example, queue Ash Claw (Fire, 40 power, 20 PP, Scratch
animation, Charmander at level 7). Add **burn at 100% if the target raised
stats**, then **confusion at 100% on hit**. In **Move effects**, separately
queue **Scratch → flinch on hit at 100%**. Export into a disposable 1.17.2
checkout, apply the test-only `qa/native/emerald-custom-move-learnset-fixture.patch`,
then copy `qa/native/emerald-new-move-effects.c` into `test/battle/ability/`.
Run `make check TESTS="PokeBacon learned Ash Claw"` in the Expansion test
runner. The two cases use the move from Charmander's actual learned slot:
after Harden it burns before confusing; after Celebrate it only confuses.

`PB_NATIVE_NEW_MOVE_RULES_FIXTURE` can point the actual-workshop regression
script `scripts/test-custom-source-move-ui.mjs` at the exported fixture to
compare the four modified source files byte for byte. The script also
covers adding, reordering, clearing, project reload, a changed runtime,
unchanged plain exports, and co-export with an independent ability.
