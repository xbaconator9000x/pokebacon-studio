# Starting options and Dex expansion

The editor should expose the same goal across engines, but apply only the implementation verified for that target. Availability needs to say why an option is not offered: source required, expansion required, or not verified for this layout. A preset should preview the specific changes before the user builds.

| Area | What exists | Next verification |
|---|---|---|
| Starting options | **Enable National Mode (native)** on the supported pret FireRed source shape. Calls the existing native routine for a new game. Oak's Pokédex gift remains normal. | Verified stock-ROM binary profile if a safe hook can be proven; no generic hex write. |
| Modern battle rules | FireRed can start from the existing expanded FireRed pack. Emerald Expansion has supported upstream generation switches, but the generic Studio scanner does not handle all symbolic values. | One pinned Emerald Expansion Physical/Special switch; check Bite's category and damage with the option off and on. |
| Dex and species | Emerald regional ordering, existing species data editing, and limited compatible custom form slots are separate features. None guarantees more native Dex numbers. | Enable one optional line in Expansion and prove species data, distinct Dex slot, encounter and save. Then add a bulk selection for that revision's supported roster. |
| Evolution | Verified existing methods and slot counts vary by engine. A Link Cable or a held-item substitute needs an actual evolution rule on the target. | Prove one Link Cable evolution and one held-item evolution with ownership, consumption and cancellation tests. |
| Hard mode | Existing engine flags and variables are not universal game rules. | Offer level cap and trainer-Bag limits only where supported and verify defaults, boundary and exception cases. |
| Interface | Existing source window layout editing is not cross-engine screen import. | Use verified native features/templates for each target. Do not copy Emerald code directly into FireRed. |

## FireRed source contract

Only the verified shape of pret/pokefirered's new-game routine, native National Dex helper and declaration is edited. The original ROM and imported project are not modified. The editor applies this on source export or build. The original RSE compatibility call and map initialisation remain intact. Other gates, including badge and story restrictions and cross-game trade requirements, are not force-completed. Existing saves are not modified.

Test reference: pret/pokefirered commit ce6406d8c2eaf46d543c8a2606de0c3cb1951982. Source export tests check opt-in, point of insertion, original source preservation, restored defaults on re-import, and refusal of nearby unsupported cases.

Open **Engine & source → Features → Starting options**, enable **Enable National Mode (native)**, then rebuild. Use **New Game** to try the setting. If the option is missing, the attached source did not match the supported FireRed startup code; do not apply the change to the compiled ROM by guessing addresses.

### Native acceptance

Matched local builds of the pinned FireRed source with the option off and on were played in mGBA from blank Flash to the Pallet Town bedroom. Both retained the normal Pokédex gift gate. With the option on, the live save data held all three National Mode fields the native routine checks; the baseline held none. Both saves were written using the in-game Save menu. After a fresh emulator process, Continue on the modified ROM still enabled National Mode for the new opt-in save and did not enable it for the existing baseline save. Evolution, trading, Oak's full gift scene, physical devices and the browser's on-device compiler were not played in this test.
