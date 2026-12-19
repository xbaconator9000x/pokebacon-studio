# Starting options and Dex expansion

The editor should expose the same goal across engines, but apply only the implementation verified for that target. Availability needs to say why an option is not offered: source required, expansion required, or not verified for this layout. A preset should preview the specific changes before the user builds.

| Area | What exists | Next verification |
|---|---|---|
| Starting options | **Enable National Mode (native)** on the supported pret FireRed source shape. Calls the existing native routine for a new game. Oak's Pokédex gift remains normal. | Verified stock-ROM binary profile if a safe hook can be proven; no generic hex write. |
| Modern battle rules | The supported Emerald Expansion source exposes its native Physical/Special split. FireRed can start from the existing expanded FireRed pack. | Verify modern abilities, Fairy typing and modern movesets separately; they are not part of the split. |
| Dex and species | The Emerald Expansion prototype exposes the existing Lillipup/Herdier/Stoutland family independently of its Gen 5 group. It does not add Dex numbers. | Extend the verified pattern to a roster picker, then build a separate importer for entirely new species or forms. |
| Evolution | Verified existing methods and slot counts vary by engine. A Link Cable or a held-item substitute needs an actual evolution rule on the target. | Prove one Link Cable evolution and one held-item evolution with ownership, consumption and cancellation tests. |
| Hard mode | Existing engine flags and variables are not universal game rules. | Offer level cap and trainer-Bag limits only where supported and verify defaults, boundary and exception cases. |
| Interface | Existing source window layout editing is not cross-engine screen import. | Use verified native features/templates for each target. Do not copy Emerald code directly into FireRed. |

## FireRed source contract

Only the verified shape of pret/pokefirered's new-game routine, native National Dex helper and declaration is edited. The original ROM and imported project are not modified. The editor applies this on source export or build. The original RSE compatibility call and map initialisation remain intact. Other gates, including badge and story restrictions and cross-game trade requirements, are not force-completed. Existing saves are not modified.

Test reference: pret/pokefirered commit ce6406d8c2eaf46d543c8a2606de0c3cb1951982. Source export tests check opt-in, point of insertion, original source preservation, restored defaults on re-import, and refusal of nearby unsupported cases.

Open **Engine & source → Features → Starting options**, enable **Enable National Mode (native)**, then rebuild. Use **New Game** to try the setting. If the option is missing, the attached source did not match the supported FireRed startup code; do not apply the change to the compiled ROM by guessing addresses.

### Native acceptance

Matched local builds of the pinned FireRed source with the option off and on were played in mGBA from blank Flash to the Pallet Town bedroom. Both retained the normal Pokédex gift gate. With the option on, the live save data held all three National Mode fields the native routine checks; the baseline held none. Both saves were written using the in-game Save menu. After a fresh emulator process, Continue on the modified ROM still enabled National Mode for the new opt-in save and did not enable it for the existing baseline save. Evolution, trading, Oak's full gift scene, physical devices and the browser's on-device compiler were not played in this test.

## Trade-free evolutions and one-hour clock

**Engine & source → Features → Evolution options** on the pinned FireRed/LeafGreen source layout:

- **Use trade items from the Bag**: directly use King's Rock, Deep Sea Tooth, Deep Sea Scale, Metal Coat, Dragon Scale or Up-Grade on the same eligible species as before. The original held effects and the National Dex restrictions still apply.
- **Add Linking Cord item**: use one to evolve Kadabra, Machoke, Graveler or Haunter without trading. It costs 2,100 at Viridian Mart after Oak's Parcel. It has its own 24×24 Bag icon. The VS Seeker keeps its original icon. The verified empty item slot is used without renumbering existing items. Do not remove the option and continue from a save that owns a cable.
- These switches are independent. They replace the corresponding trade method rather than making every trade item a universal evolution item. Turning them off before building from the original source keeps the stock methods. Hacked layouts with different affected files do not expose the controls; the editor does not replace an existing Link Cable feature by guessing its slot.

**Engine & source → Features → Starting options → One-hour day/night cycle** restores Eevee's normal 220-friendship level-up split: day 06:00–17:59, night 18:00–05:59. The saved play-time counter supplies the phase, starting at 08:00 on a new file and cycling once in 60 active GBA play minutes. No realtime clock or save-format addition is required. The stock play-time cap freezes the phase at roughly 07:59 after 999:59:59. Fast-forward advances the clock faster. This switch on its own does not change wild encounters or outdoor lighting, and does not add a clock-setting screen or phone time. The ROM still keeps its National Dex evolution gate.

The combined source options built successfully with the pinned pret FireRed source. In a private mGBA fixture the real engine routines passed day, night, the 17:59 boundary, 219 vs. 220 friendship, Everstone, both correct item targets and both mismatched-item refusals. In separate replays I used the Link Cable and Metal Coat from the in-game Bag and saw Kadabra evolve into Alakazam and Onix evolve into Steelix. The fixture is not part of the project. The new Mart purchase, LeafGreen runtime and outdoor lighting are not verified.


### Route 1 night encounters

Enable **One-hour day/night cycle**, then **Route 1 night encounters**. In Route 1 grass, Hoothoot takes Pidgey's slots from 18:00 until just before 06:00. Pidgey returns at 06:00. Rattata, levels and odds stay the same. The standard encounter, Sweet Scent and local grass lookup use the same selected table. Other maps and non-grass methods keep their original tables.

The option is off by default. The source builder refuses it without the clock or when the relevant encounter files differ from the supported revision. This is a single-route option, not a general encounter editor or a whole-region rebalance.

In the private FireRed mGBA fixture, the native encounter generator produced Pidgey and Rattata at 17:59, Hoothoot and Rattata at 18:00 and 05:59, and Pidgey and Rattata again at 06:00. The Route 2 grass table and Pallet Town fishing availability and water cooldown stayed on the original path. The fixture sets the boundary times directly rather than waiting through the complete play-time cycle. LeafGreen has not been tested in the emulator.


## Emerald Expansion Physical/Special split

In **Engine & source → Features → Battle & progression**, attach a supported
Emerald Expansion source project and look for **Physical/Special split**. It
reflects the imported setting. On means each move has its own category
(for example, Dark-type Bite is Physical); off means damaging moves use
their type's category, as in Gen 3 (Dark-type Bite is Special). Status moves
remain Status. Export and rebuild to apply it. This does not change abilities,
typing, learnsets, other battle rules or the save layout.

The source export writes only `B_PHYSICAL_SPECIAL_SPLIT` in
`include/config/battle.h`: `GEN_LATEST` for on, `GEN_3` for off. Conditional,
duplicate and custom directives aren't automatically rewritten. There is no
stock FireRed or Emerald ROM patch here. Expansion validation target:
`rh-hideout/pokeemerald-expansion@4da9230cf7c1f1d7b0d47b45783b202666fffece`.

To reproduce the native check, copy `qa/native/emerald-physical-special-split.c`
to `test/battle/pokebacon_split.c` in each exported, disposable Emerald Expansion
checkout. Run `make -j4 check TESTS="PokeBacon split"` with its normal ARM
toolchain. The tests check Bite's battle category and damage against a fixed
opponent under the exported setting. Growl is the unaffected Status control.
Do not ship the test ROM.


## Emerald Expansion family selection

Open **Engine & source → Features → Pokédex families** in the supported Emerald
Expansion source project. **Lillipup, Herdier & Stoutland** reflects whether
the family is enabled; if the imported header inherits the generation setting,
PokéBacon leaves that inheritance intact until you change the switch.
The export modifies only `P_FAMILY_LILLIPUP` in
`include/config/species_enabled.h`. It does not rewrite the generation setting,
species IDs, maps, encounter tables or any other family. Restore imported
settings to leave the native declaration alone.

This is one existing upstream family, not a new Dex slot or a general importer.
The three National Dex numbers are 506, 507 and 508. Enable or remove content on
a fresh test save first. Do not open an existing save that contains a family
you have disabled. Enabling the family makes its data available; you still
need to place the species in an encounter, gift or other event in your own game.
