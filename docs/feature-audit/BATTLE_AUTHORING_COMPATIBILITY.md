# Battle authoring compatibility

Scope: the GBA battle editor only. A supported move table does not establish support for a new battle effect or animation hook. Read the source ROM first; the corresponding controls appear only when the opened source meets their checks.

| Game or build | Move templates and writable settings | Recharge and recoil presets | Custom ability rules |
| --- | --- | --- | --- |
| Stock English FireRed 1.0 | Classic move settings and behaviour | Exact ROM export and fresh mGBA battle | Portable design recipes, not a native custom install |
| Stock English Emerald | Classic move settings and behaviour | Exact ROM export and mGBA battle (Scratch) verified | Portable design recipes, not a native custom install |
| Heart & Soul 2.0.6 | Type, power, accuracy and PP; also physical/special and contact for damaging moves on the exact 2.0.6 source. Classic style still uses the move type. | No reviewed native preset | Portable design recipes, not a native custom install |
| Stock English LeafGreen 1.0 | Classic move settings and behaviour | Exact ROM export verified against a byte-identical source build | Portable design recipes, not a native custom install |
| Stock English Ruby and Sapphire 1.0 | Classic move fields and templates, wired to separately verified native tables | Both exact ROM exports verified against byte-identical source builds | Portable design recipes, not a native custom install |
| Shattered | Only fields recognised by that game's adapter | No reviewed native preset | The exact guarded profile can install supported rule combinations, including Fire/Water × contact/non-contact |
| Tested Jessie & James English 1.1 and Unbound 2.1.1.1 | Writable move table not recognised; no writes | Not available | Portable design recipes, not a native custom install |

Ordered move **When / If / Then** plans in the ROM editor are project-only. The pinned source adapter below is a separate path. Exporting an ability recipe carries editable conditions and actions, not native assignment IDs or bindings. Ability recipe transfer was exercised with FireRed, LeafGreen, Emerald and Heart & Soul profile fixtures; this does not establish game execution.

LeafGreen proof: build the pinned [pret/pokefirered source](https://github.com/pret/pokefirered/tree/ce6406d8c2eaf46d543c8a2606de0c3cb1951982) with its original compiler using `make compare_leafgreen`. It must match the upstream LeafGreen checksum. Run the private exact-file regression with `PB_STOCK_LEAFGREEN_ROM`. This checks both native exports and rejects zero-power presets. It is not a LeafGreen battle replay. Ruby and Sapphire use pinned [pret/pokeruby source](https://github.com/pret/pokeruby/tree/5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f), with `make compare_ruby` and `make compare_sapphire`. The exact-byte private regressions use `PB_STOCK_RUBY_ROM` and `PB_STOCK_SAPPHIRE_ROM`. These stock source hashes gate the native move table; modified Ruby/Sapphire headers cannot inherit it.

Stock English FireRed, LeafGreen, Ruby, Sapphire and Emerald support Scratch impact strength and the reviewed Scratch → Thunderbolt visual alias. These exact source adapters check both script pointers before writing, plus the expected shake command when changing the shake. The move name, power and other battle mechanics remain unchanged. See the exact-ROM animation tests for byte-delta verification. A general battle-animation timeline or arbitrary native scripts are not implemented.

### Heart & Soul battle style and contact

See [native category/contact evidence](HNS206_MOVE_CATEGORY_DEV.md). The Cherrygrove mGBA replay confirmed that Special Tackle changes damage with power, type and animation untouched. Contact is a separate verified export bit; its battle interactions were not replayed.

### Compound ability conditions

The Shattered adapter compiles the four Fire/Water × contact/non-contact conditions into its existing damage multiplier matrix. The editor preview uses the same condition matcher as the compiler. A guarded synthetic installer/reimport fixture and the host C runtime calculations verify the new combinations; this is not an emulator battle or a new stock-game hook.

### Scratch impact phase timing

On exact stock US Emerald and FireRed 1.0, Game Data → Moves → Scratch → Battle animation also lets you change impact step count (4, 6, 8, 10, or 12) and the frames between shifts (2–5). The stock values are 6 steps / 2 frames. The controls are unavailable when using a donor animation. Returning both values to stock leaves the native timing unchanged.

Timing writes only the two existing arguments of the anchored Scratch impact task. It does not modify animation pointers, the slash art, or battle mechanics. The [pret Emerald implementation](https://github.com/pret/pokeemerald/blob/master/src/battle_anim_mon_movement.c) alternates the target offset and resets it before destroying the task. The engine counts through zero, so the native frame delay is one less than the editor's interval.

In an mGBA Route 103 replay against the same Wingull, 4 steps / 2 frames produced one visible two-frame shift, stock 6 / 2 produced two, and 12 / 5 produced six longer visible shifts. The slower option delays the damage display, but the final target HP bar and critical-hit message matched exactly in all three replays. Actual editor integration checks save, cold reopen, donor clearing, exact native bytes and a byte-identical reset. Run `scripts/test-stock-impact-timing.mjs` with `PBS_STOCK_EMERALD_ROM` and the QA runtime variables to reproduce the editor check. No ROM, save, or emulator frame is bundled.


On FireRed, the phone-width Sprite Workshop plays Scratch's visuals in the isolated native Tackle demo. A 12-step, 5-frame, 7-pixel edit changed only ROM offsets `0x1cd99e`, `0x1cd9a2` and `0x1cd9a4`. Preview did not change the project; saving, reopening the workshop and resetting to stock restored a byte-identical ROM. Use `node scripts/test-native-impact-studio.mjs --firered` with `PBS_STOCK_FIRERED_ROM`, `MAP_STUDIO_QA_RUNTIME` and Playwright Chromium. This is not an animation scripting or drawing tool.

### Low-HP move rule

Exact stock English FireRed 1.0 and Emerald can apply **Power rises as the user’s HP falls** under Built-in battle behaviour. This reuses Flail’s six fixed 20–200 base-power bands, not a custom percentage or general If/Then script. The ROM's power field is set to the original marker (1); type, contact and animation stay independent. Both exports passed exact native tests. In Emerald's private Route 103 mGBA replay, the same edited Scratch left the same wild Poochyena alive from full HP and knocked it out from 1 HP. FireRed's low-HP behavior was verified at native export level only.

### Expanded animation choices on exact FireRed and Emerald

The move editor distinguishes animation export from in-app playback. On exact original US LeafGreen, Ruby and Sapphire 1.0, Scratch can preview its default visuals or Thunderbolt in an isolated native demo. Tackle and timing controls are unavailable there. Emerald and FireRed keep native Scratch and Tackle previews. Unsupported ROMs and slots get no new animation writes.

Sapphire proof: build [pret/pokeruby](https://github.com/pret/pokeruby/tree/5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f) using [pret/agbcc](https://github.com/pret/agbcc/tree/da598c1d918402c42c0c0d7128ba14567f3175e9) and `make compare_sapphire`. With `PBS_STOCK_SAPPHIRE_ROM` set to that file, run `node scripts/test-ruby-move-preview-native.mjs --sapphire` and `node scripts/test-native-move-preview.mjs --sapphire` (the latter also needs `MAP_STUDIO_QA_RUNTIME` and Chromium). The Ruby inputs independently reached Sapphire’s exact Scratch menu. The native replay compared stock Scratch, Thunderbolt visuals and a stronger impact shake using the same restored encounter: Scratch kept the same move ID, PP cost, damage and settled HP. The ROM copy changed only Scratch’s visual pointer or original shake byte. Tackle, timing edits, modified ROMs and non-US/other revisions are not enabled by this profile.

In Game Data → Moves, the original US 1.0 releases of FireRed and Emerald can now choose **Thunderbolt**, **Ember**, or **Water Gun** for **Scratch** and **Tackle** independently. Choosing a visual alias clears Scratch's impact overrides; clicking Default restores that move's own animation. The same move retains its name, damage rules, type, target and contact settings. LeafGreen, Ruby and Sapphire keep their existing Scratch controls; they do not get these new choices. Modified ROMs do not inherit a profile from their header.

This writes only the recipient's word in the original animation script table, not the donor move, script/body, or move data. Export verifies the original ROM digest and exact recipient and donor words before any assignment is staged. Tackle has no editable shake control. This is reviewed visual reuse, not arbitrary script selection or a general timeline.

The exact-stock private checks verify all three donors against both slots on both games, rejection of an invalid second edit without writing the first, and preservation of every unrelated byte. The editor integration verifies menus, Scratch and Tackle saving separately, choosing different donors after cold reopen, clearing one while retaining the other, and full byte-identical reset. Reproduce using `scripts/test-stock-expanded-animation.mjs` with `PBS_STOCK_EMERALD_ROM` and/or `PBS_STOCK_FIRERED_ROM` and the normal QA runtime variables.

## Source build: native secondary effects and Fluffy

The ROM move editor's extra-effect plans and the source editor are separate. An ordinary ROM plan is not executable. With matching Emerald Expansion source, open **Engine & source → Move effects** to attach one to three ordered effects to an eligible existing damaging move. Each row has a chance and either the hit condition or hit plus target raised stats this turn. The supported actions are burn, paralysis, poison, confusion, and flinch. The tool does not replace existing scripted or multi-target behaviour. See [source move effect verification](EMERALD_SOURCE_MOVE_EFFECTS_DEV.md).

In **Ability maker**, build an incoming damage recipe, then use **Engine & source → Ability rules** to bind it to the verified existing Fluffy slot. Multiple matching Fire, Water and contact rules combine. This changes all existing Fluffy users; it does not create or rename an ability, change a species slot, or export immunity or turn triggers on this adapter. See [source ability verification](EMERALD_SOURCE_ABILITY_DEV.md). Stock GBA ROMs and other engine layouts do not inherit either source adapter.

The combined test saves and restores both bindings, exports them to distinct native source files, and verifies that removing either binding leaves the other export intact. Run `PB_COMBINED_EXPANSION=/path/to/audited-4da9230 node --test tests/battle-source-authoring-integration.test.js` privately. The imported files remain unchanged. Rebuild the edited source before playtesting.

### Allocation and in-engine acceptance

The source Ability rules tab can also allocate one new ID with an original name and description, then install it as the primary ability of one of three checked source entries: Bulbasaur, Charmander or Squirtle. It does not overwrite Fluffy, other slots or later evolutions. Native proof is on the exact Emerald Expansion 1.17.2 pin (`79dd4369`) using an instrumented mGBA boot probe, not a full trainer battle. The combined source regression also checked allocation, a separate Fluffy override and edited moves in the same `4da9230` source export. See [the ability note](EMERALD_SOURCE_ABILITY_DEV.md) for scope, guard and proof.

On the two reviewed Emerald Expansion source revisions, a new ability can
also run the stock switch-in rain effect. In Ability maker use the Drizzle
template, give the recipe its own name, then queue it as a **new ability**.
You can keep supported incoming damage rules in the same recipe. Rain is
not available for the Fluffy override. The native weather system decides its
duration, item extension and when other weather blocks it. This does not
compile Rain Cycle's end-of-turn healing or change the direct ROM adapter.


The `4da9230` mGBA engine test exercised both versions of the same Scratch rule: when the foe used Harden, burn applied before confusion; when the foe used Celebrate, only confusion applied. Scratch kept its own animation. The two selected compiler edits also linked together in an uninstrumented `4da9230` production build. This does not add a new move ID or prove unrestricted emitted rules.

Move allocation remains distinct. In the audited engine, appending after the Z/Max ranges can bypass ordinary selection and substitute a type name in battle messages (the native code checks `MOVES_COUNT`); inserting before the ranges would renumber existing IDs. The guarded source workshop now allocates one stable appended move ID without renumbering existing moves on the pinned 4da9230 or Emerald Expansion 1.17.2 (79dd4369) builds. The separate ordered-effect compiler accepts both audited runtimes for eligible existing moves. This does not support a general range or arbitrary engines. See [new move creation](EMERALD_CUSTOM_MOVE_EDITOR.md) for learner, accuracy and category controls and emulator evidence.

The fully combined `4da9230` export (new Squirtle ability, separate Fluffy override, ordered Scratch) linked as an ordinary 32 MiB ROM. In a separate mGBA battle-test build using that exact generated source, the allocated ability halved Scratch’s damage while Scratch still confused the opposing Squirtle, and increased Water Gun damage by 50%. Both tests matched a same-species Rain Dish control. The independent Harden/Celebrate fixture covers the conditional-burn path; the combined Scratch case used Celebrate.

To reproduce the combined test, export a Squirtle primary recipe with incoming contact ×0.5 and incoming Water ×1.5, plus Scratch guaranteed confusion on hit and conditional burn if the target raised stats. Copy `qa/native/emerald-combined-battle-authoring.c` into the exported engine's `test/battle/ability/` directory and run `make check TESTS="PokeBacon combined"` with its normal ARM and mGBA test tools. This is a scripted battle fixture, not a manual campaign or a saved-game migration proof.

Ruby preview proof: the exact Ruby source build replays original input into Torchic’s Scratch menu against Poochyena. The three native variants (original, Thunderbolt visuals, stronger original shake) show distinct effects, with move ID 10, the same damage and 34 PP, and matching settled HP for both battlers. The 412px editor regression uses the same exact ROM and verifies Stop, no preview writes, visual export, reopening and byte-identical reset. Run `scripts/test-ruby-move-preview-native.mjs` and `scripts/test-native-move-preview.mjs --ruby` with `PBS_STOCK_RUBY_ROM` pointing to the exact private build. No ROM, save or state is bundled.
