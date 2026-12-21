# Held-item forms (source preview)

In **Engine & source**, attach the reviewed pokeemerald-expansion 1.17.2 source
(`79dd436920845ebc145577649de624f65298c209`), then open **Held-item forms**.
Choose the item in an **If … holds** row, save the rules, review the changed
source in **Review & build**, then export and rebuild. Choose the form's
original item to clear an override.

This preview changes the trigger for the existing Dialga and Palkia form pairs.
The changed rule uses the engine's normal held-item form check and existing
return-to-base rule. The item keeps its own effect. For example, if an Oran Berry
is consumed, the Pokémon no longer holds it. Other items and Pokémon are unchanged.
Source that differs in the reviewed files is rejected rather than patched.

This does not add a new item or form, change a species into an unrelated species,
modify a compiled GBA ROM, or enable the rule on Heart & Soul. Olliwat holding
Snag remains a target for a future source adapter with both records available.

The prototype was built from exported tables with a test-only boot probe.
mGBA returned the expected results for both new triggers, the old Dialga
item no longer triggering, retaining Origin Forme while the new item is held,
and reverting both entries when the item is removed. This probe calls the
native resolver; it is not a party menu, battle or save/reload playtest.
