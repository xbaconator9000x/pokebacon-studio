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

## Portable custom alternate-form candidate

Open Pokémon & forms and import a portable JSON/ZIP containing one complete new base Pokémon and its complete alternate form (kind `alternate`, parent equal to the base stable key). In Engine & source, attach the exact reviewed Emerald Expansion 1.17.2 source, open Import Pokémon, select both, choose an explicit reviewed held item (Snag, Leftovers, Oran Berry or Sitrus Berry), confirm a fresh game and review. The review names the If/Then transformation and shared National Dex number. Open Held-item forms to change the custom rule later, then Review & build to export source. An external native source build is required for this combination initially; the ordinary in-app compiler is guarded against an unverified combination.

This bounded adapter creates two native species IDs with the same canonical National Dex entry and form family; both use the original game's held-item form and reversion handler. It preserves growth and breeding identity, requires compatible ability slots, rejects unrelated species, level evolutions in the same pair, unsupported items, missing art, malformed references, source drift and combined overrides rather than silently dropping them. Snag uses only the approved existing bag icon and a new appended item ID874. Other games, compiled ROMs, existing saves and arbitrary new items/forms remain unsupported.

The actual exact-source fixture passed allocation of IDs1573/1574 with shared Dex1026, reversible native form tables, distinct appended Snag item/art and seven refusal checks. A real 412×915 Chromium import, review, save/reopen, landscape-to-portrait rotation, rule edit and source ZIP export passed; the custom rule card was corrected so the complete item name and reversal text are readable. The in-app compiler correctly refuses this new combination for now.

A clean external ARM source build succeeded (32 MiB ROM SHA-256 `701d750be88ca6a101bdf896263e7f6179b4e9b8bf14809f6b0873b82a5a4527`). An independent native mGBA test began from a new fictional save and used the built-in debug menu only to seed one Lv5 PB Seed and one Snag; it did not alter ROM bytes or Flash directly. Ordinary Bag **Give** transformed species1573 into alternate1574 holding item874, with the bag quantity moving 1→0 and the summary reading PB Seed / PB Snag, National Dex1026. Ordinary Save and a fresh-process Continue retained an identical 128 KiB Flash image. Ordinary party **Item → Take** restored species1573, item0 and bag quantity1; Save and a second cold Continue again matched its full Flash image. The independent read-only parser verified native section/mon checksums, the exact original 100-byte party record on reversion, unchanged personality/OT, IVs, EVs, level, moves and met data, and the expected native stat recalculation and restoration (21→23→21 HP). The final bag UI showed Snag ×1 and summary showed PB Seed / PB Seed. Screenshots are genuine native LCD frames with deliberately simple fictional fixture art, not production Olliwat assets. Other games, arbitrary held rules and in-app compilation of this custom combination remain unverified/unsupported.
