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

**Snag (new item)** adds item ID 874, a description, and the approved
[Gondara bag icon](https://github.com/xbaconator9000x/Pokemon-Opal/tree/355a673fe05532ddaff2d41a9bcc0c8754d6e57e/assets/sprites/items/olliwat-snag).
Choose it on either supported row to include it in the source export.
Existing item IDs stay in place, and the item flag array stays the same size
on this pinned build. Clearing every Snag rule from an export against the
unmodified source removes the new item from that export. Use a fresh test save
when trying the new item; do not remove it from a build while relying on a
save that holds it.

The editor does not add a shop, gift or other way of obtaining Snag. It does
not yet make arbitrary new items or forms, change a species into an unrelated
species, edit a compiled ROM, or enable the rule on Heart & Soul. The two
supported form pairs are testable examples; they are not an Olliwat
implementation.

The prototype was built from exported tables with a test-only boot probe.
mGBA returned the expected results for both new triggers, the old Dialga
item no longer triggering, retaining Origin Forme while the new item is held,
and reverting both entries when the item is removed. This probe calls the
native resolver; it is not a party menu, battle or save/reload playtest.

Snag also passed a separate ARM build and mGBA boot probe on the same
source revision. The probe checks that the appended item resolves to an
Items-pocket entry, that giving it to Dialga triggers Origin Forme through
the native held-item handler, and that removing it restores Dialga. The
build converted the approved indexed PNG and matching palette with the
engine tools. This does not test the Bag UI, battle, or save/reopen.


The integrated 4.75.2 candidate also reran this test with the new move and
ability changes present. Three fresh emulator boots verified held Snag and
Origin Forme, item removal and return to base, and a final cold re-open of
the same 128 KiB native Flash save. This remained a test-only native boot
probe, not a Bag UI walkthrough. See the [combined acceptance](feature-audit/BATTLE_AUTHORING_INTEGRATION.md).

A later full player-facing regression also exercised genuine Bag Give,
party Item Take, normal in-game Save and two fresh Continue sessions.
Both forms and item custody survived as expected. The fixture started a
fresh fictional game and never used a real player save. See the combined
acceptance note for the exact replay and limits.
