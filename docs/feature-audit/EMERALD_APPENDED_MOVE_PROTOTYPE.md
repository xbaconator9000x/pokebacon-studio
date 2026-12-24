# Emerald Expansion: appended move engine proof

Developer-only, source-only experiment on `rh-hideout/pokeemerald-expansion` commit `4da9230cf7c1f1d7b0d47b45783b202666fffece`. PokéBacon does not expose this in the app. It adds Stock-independent Stone Tap at the first ID after the Max Move range; no former move is moved or repurposed. It borrows Pound's animation, not its ID or table entry.

## Reproduce

Use a clean checkout of the pinned source and the usual upstream ARM build tools. This patch is independent from the ordered Scratch effect example.

```sh
git apply --check /path/to/pokebacon-studio/qa/native/emerald-appended-move-stone-tap.patch
git apply /path/to/pokebacon-studio/qa/native/emerald-appended-move-stone-tap.patch
make -j8 check TESTS='PokeBacon Stone Tap' \
  TEST_SRCS='test/test_test_runner.c test/test_runner_battle.c test/test_runner_args.c test/test_runner.c test/battle/move_effect_secondary/pokebacon_new_move.c'
```

The mGBA tests check that the stock Gen 9 initializer teaches level 2 Bulbasaur Stone Tap in move slot 3 with 20 PP, and that the ID and PP survive copying the serialized BoxPokémon bytes, clearing the original and deserializing to a new Pokémon. In battle, the test turns the stock initializer back on after the test harness clears its generated Pokémon's moves. It selects that real slot, checks the battle string and animation event, verifies Pound's animation pointer is retained and sees HP damage.

This is **not** a Flash save/Continue test, an editor exporter, a contest or link compatibility proof, or support for arbitrary moves. Existing ordinary-move table loops deliberately remain bounded to stock IDs, as do debug pickers, random move lists and external metadata. The small name-rule exception is specific to this move; it doesn't classify every appended ID as normal. Trying to remove those remaining limits by changing `MOVES_COUNT` would shift Z/Max IDs or change sentinel meanings.

The next scoped exporter milestone is one move per exact source project, source signatures required, a bounded donor animation list and confirmed Gen 9 Bulbasaur learnset, with conservative name/power/type/PP inputs. Its exported bytes must be editable and rebuildable without overwriting the source or shifting existing IDs. Prove JSON reopen and a real Flash Save/Continue before calling the complete workflow verified.
