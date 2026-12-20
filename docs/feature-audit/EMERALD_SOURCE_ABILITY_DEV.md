# Emerald Expansion source ability binding

Ability maker recipes can now queue executable incoming damage rules for the
existing **Fluffy** ability on compatible Emerald Expansion source. This is
not a ROM patch. It changes every holder of Fluffy, not species assignments,
ability names, descriptions, IDs or other battle modifiers. The source
adapter is checked against rh-hideout/pokeemerald-expansion at
`79dd436920845ebc145577649de624f65298c209`.

1. Save a recipe in **Ability maker** with incoming damage multiplier rules.
2. Attach the matching source in **Engine & source → Ability rules**.
3. Pick the recipe, review the six damage factors, and choose **Queue Fluffy rules**.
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
