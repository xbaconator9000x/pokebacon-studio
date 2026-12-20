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
