# Emerald Expansion source ability binding

Ability maker recipes can now queue executable incoming damage rules for the
existing **Fluffy** ability on compatible Emerald Expansion source. This is
not a ROM patch. It changes every holder of Fluffy, not species assignments,
ability names, descriptions, IDs or other battle modifiers. The source
adapter is checked against rh-hideout/pokeemerald-expansion at
`79dd436920845ebc145577649de624f65298c209`.

1. Save a recipe in **Ability maker** with incoming damage multiplier rules.
2. Attach the matching source in **Engine & source → Ability rules**.
3. Pick the recipe, review the damage factors, and choose **Queue Fluffy rules**.
4. Build the ROM or export the source ZIP and rebuild externally.

Contact uses the engine’s existing effective-contact helper, including
contact-changing abilities/items as already used by Fluffy. Multiple matching
rules combine multiplicatively; Fire/Water and contact conditions are
supported. Coefficients are quantised to the engine’s unsigned Q4.12 format.
Individual multipliers allow 1% through 400%; below-precision and overflow
combinations are rejected. Switch-in/end-turn effects, true immunity,
outgoing damage, additional ability IDs, other games and custom hooks are
not supported. Clearing the binding preserves imported stock source. An
already-modified export does not masquerade as the stock input hook.

`PB_ABILITY_EXPANSION=/path/to/pinned/checkout node --test tests/emerald-source-ability.test.js`
checks the import shape, source export, multiplier matrix, binding validation
and rejection of already-modified source. Tests without the checkout skip the
pinned-source export assertion.

## New ability ID

A separate action in **Engine & source → Ability rules** creates one distinct
ability from the selected recipe on the verified Expansion source layout. The
recipe name becomes the in-game name; enter a short description and choose
Bulbasaur, Charmander or Squirtle. The action replaces only that species’
primary ability. Hidden slots, evolutions, other species and stock ability IDs
are preserved. Editing Fluffy remains a separate optional action.

The exporter appends `ABILITY_POKEBACON_CUSTOM` (ID 320, with verified stock IDs
through 319) to the packed enum and updates the engine's total, not its Gen 9
sentinel. It adds a UI metadata row and a separate native defender case. It
rejects missing or changed insertion points, a disabled target family, or a source
already containing this generated ability.

The same incoming-damage grammar applies. This is one source ability per project,
not arbitrary ability slots or game support. True immunity and separate event
actions are not implemented. No ROM or save is part of the source export.

Run the pinned-source tests and source-workshop test above to verify source
export, the new species assignment, independent Fluffy editing and clear.

## Ice, Electric and Ground

On the exact reviewed Emerald Expansion 4da9230 and 1.17.2 source, **Ability
maker** also supports incoming Ice, Electric and Ground damage rules. Each
type can match all hits of that type, contact hits only, or non-contact hits
only. Keep the trigger on **Damage calculation**, target **Self**, effect
**Damage multiplier** and parameter `incoming`. A 50% contact rule and a
50% contact Electric rule reduce an Electric contact hit to 25% of its
otherwise calculated damage. An Electric non-contact hit is unaffected.

These conditions work with either **Queue Fluffy rules** or **Queue new
ability**. The new ability replaces only the selected starter's primary
ability, at a distinct ability ID; the hidden ability remains. The added
types are not supported by the direct ROM compiler. The additional source
types are also locked if the reviewed battle code or type definitions have
changed. Existing Fire, Water and contact recipes retain their original
exported code unless a new type is used.

The original **Static Shell** test recipe has contact 50%, Ice 50%, contact
Electric 50% and Ground 150%. Queue it for Squirtle with in-game description
`Softens incoming blows.` and export into a disposable 1.17.2 checkout.
Copy `qa/native/emerald-source-ability-types.c` into `test/battle/ability/`
and run `make check TESTS="PokeBacon allocated ability"` in the native
Expansion test runner. The fixture compares Ice Beam, Thunder Punch,
Thunderbolt, Earthquake and Swift against stock Rain Dish.

`PB_ABILITY_EXPANSION=CLEAN_EXPANSION MAP_STUDIO_QA_RUNTIME=NODE_MODULES
node scripts/test-emerald-source-ability-ui.mjs` tests the actual Ability
maker and source workshop, including project reopen and co-export with
new and existing move edits. Set `PB_NATIVE_ABILITY_TYPES_FIXTURE` to the
disposable build to compare all four authored ability files byte for byte.


## Switch-in rain for a new ability

Use Ability maker’s **Drizzle** template and give the recipe a new name.
Leaving the template’s default amount of 5 selects native rain behaviour;
it is not an editable timer in this source adapter. Choose the recipe in
**Engine & source → Ability rules → Queue new ability**. It can be combined
with the existing incoming damage conditions for that new ability, but cannot
be queued as Fluffy. Extra unsupported triggers (including Rain Cycle’s
end-of-turn healing) are rejected, not dropped.

The export adds the new ability’s label to the existing Drizzle switch-in
case. It retains the stock name and ID for Drizzle, the source's weather
configuration and the other species abilities. It does not import new weather
scripts or guarantee AI or outside-battle interactions for the new ability.
Both the original and staged dispatcher must match the reviewed source.

To reproduce the test recipe, run the same Ability maker/source workshop test
with `PB_RAIN_NATIVE_OUTPUT` set to a separate, clean matching checkout.
That optional step writes the editor-exported source changes to the disposable
checkout, including the co-exported move changes. Copy
`qa/native/emerald-source-ability-rain.c` into `test/battle/ability/` and run
`make check TESTS="PokeBacon"` there. The fixture checks the new ability on a
switch, native rain expiry, an ordinary Rain Dish control, and contact protection
alongside a stock Drizzle control. Do not share the test ROM.
