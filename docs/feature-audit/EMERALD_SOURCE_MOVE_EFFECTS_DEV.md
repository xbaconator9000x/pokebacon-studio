# Executable ordered move effects on Emerald Expansion source

Open **Engine & source**, attach the audited Emerald Expansion source, then open **Move effects**. Search a move, add up to three **If → Then** effects, set each chance from 1 to 100%, and drag-free reorder with **Move earlier**. Select **Queue native effects**. **Review & build** lists the changed source table. Build a new ROM to play the changes. Removing the queued move restores the original source on the next export.

This writes the engine’s existing typed `ADDITIONAL_EFFECTS` array in order. It supports applying burn, paralysis, poison, confusion, or flinch when the move hits, optionally only if the target raised stats that turn. Ordinary immunity, protection, and secondary effect rules still apply. This is separate from the binary Move Editor’s project-only planning rows; it is not a free-form scripting tool.

The adapter checks the battle runtime and effect headers against the audited [Expansion revision 4da9230](https://github.com/rh-hideout/pokeemerald-expansion/tree/4da9230cf7c1f1d7b0d47b45783b202666fffece), or the exact [Expansion 1.17.2 revision 79dd4369](https://github.com/rh-hideout/pokeemerald-expansion/tree/79dd436920845ebc145577649de624f65298c209), then admits unambiguous plain single-target damaging records without existing effect arrays or preprocessor branches. Both reference tables expose 65 candidates. Z and Max moves stay out of the ordinary move list even if their table rows look like plain attacks. Previously queued rules for a now-excluded move must be removed before export. Moves with native special scripts, status moves, multihit moves and moves that already have secondary effects are not offered. Moving the rows does not change damage, PP, category, contact, type, animation or move ID. Binary ROM installation, other engines and charge-turn scripting are outside this adapter. For adding effects to a new move, use the separate [New move editor](EMERALD_CUSTOM_MOVE_EDITOR.md#optional-ordered-effects).

## Reproduce

- `node --test tests/source-move-effects.test.js tests/source-project.test.js`
- `node scripts/verify-emerald-source-move-effects.mjs CLEAN_EXPANSION`: verifies an ordered conditional burn and unconditional confusion export for Scratch. Exactly one source table changes. Untouched, incompatible and already scripted targets are covered.
- `PB_EMERALD_EXPANSION_SOURCE=CLEAN_EXPANSION MAP_STUDIO_QA_RUNTIME=NODE_MODULES node scripts/test-source-move-effects-ui.mjs`: exercises the actual Studio source workspace: choose, add, reorder, queue, reload, review, export and remove.
- For native game testing, pass a second disposable checkout as the verifier script’s output, copy `qa/native/emerald-ordered-move-effects.c` into that checkout’s `test/battle/move_effect_secondary/`, then run `make check TESTS="PokeBacon ordered Scratch"` with the Expansion toolchain and mGBA test runner. The included fixture checks that Scratch burns only after Harden, confuses either way, and retains its own animation. No ROMs, saves or external art are bundled.

## Additional 1.17.2 fixture

On the reviewed 1.17.2 source, queue these changes and export once:

| Move | Rule |
| --- | --- |
| Scratch | Burn 100% if the target raised stats this turn, then confuse 100% on hit |
| Water Gun | Poison 100% on hit |
| Pound | Paralyse 25% on hit |
| Cut | Flinch 100% on hit |
| Ash Claw (new) | Fire, 40 power, 20 PP, Scratch animation, Charmander at level 7 |

The test-only learnset patch and Ash Claw fixture are described in
[New move creation](EMERALD_CUSTOM_MOVE_EDITOR.md). Copy
`qa/native/emerald-ordered-move-effects.c`,
`qa/native/emerald-1172-move-effect-coverage.c` and
`qa/native/emerald-custom-move-learner.c` into `test/battle/ability/` in the
disposable engine checkout. Run `make check TESTS=PokeBacon` with the normal
Expansion toolchain and mGBA runner. The editor test can compare all four
files with that build when `PB_NATIVE_1172_EFFECT_FIXTURE` names the
disposable checkout and `PB_EMERALD_EXPANSION_SOURCE` names the clean source.
This verifies effects on existing moves beside a new move, not new effects
on the newly allocated move itself.
