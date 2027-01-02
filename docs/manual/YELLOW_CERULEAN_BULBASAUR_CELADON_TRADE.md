# Yellow Heart & Soul: the Cerulean Bulbasaur house and Jynx trade relocation

**Development guide, not yet a complete authoring walkthrough.** The following describes the actual existing Yellow Heart & Soul maps and the behaviours verified in their source. Studio v4.91.0 development draft can open the native maps in the normal Map Maker. An ordinary Events authoring adapter for new source Pokémon gifts/trades has been drafted separately; validation and editing the already-installed gift or relocated existing trade remain outstanding before the full step-by-step tutorial is published. No manual source editing is required of the reader.

## 1. Making room for Bulbasaur in Cerulean City

I wanted the Pokémon Yellow gift back without losing the existing Jynx trade. In my early Kanto map, the existing house at Cerulean City (15,17) is the home of the caretaker and Bulbasaur.

1. Attach the matching project source once. In Map Maker → Maps, open Cerulean City and its existing house (House 3, early Kanto).
2. Inspect the existing doorway and interior mat. The normal Connections tool links the outside door to the interior, and the existing return links remain intact. This house reuses the original room layout.
![The actual Bulbasaur caretaker's room](../../dist/manual-img/yellow-cerulean-bulbasaur-room-4.91.0-draft.png)

_The caretaker, Bulbasaur, Oddish and Sandshrew; the three existing return mat markers are visible. Capture: Studio v4.91.0 development draft, actual Yellow source editor 412 × 915, shared-layout map-view draft bdb2205. The map was opened without editing its shared layout or events; the shared-view fix is still pending merge._

3. In the house, the caretaker stands at (2,2); Bulbasaur is beside her at (3,2). Oddish and Sandshrew are also there as roaming Pokémon, not gift events. They display their cries and can be marked seen. Check that their walking ranges stay within the room.
4. The actual gift is a **level 10 Bulbasaur**, once per save, unlocked when any Pokémon in the player's party has maximum happiness (255). If the player isn't eligible, the caretaker explains why. An eligible player can accept or decline. If the party is full, it goes to the PC when there is room; if both are full, they must make room and try again. The displayed Bulbasaur disappears only after a successful gift. After claiming it, the 1% Viridian Forest encounter becomes available.
5. **Current authoring gap:** Ordinary Events has a gift option, but the current integrated draft does not expose the verified source-backed party happiness condition there. The full authoring sequence, including selecting the recipient Pokémon, the happiness condition, the once-only reward, and the after-gift display state, is pending a native export and playtest. Do not use player friendship/base species friendship as a substitute for the party condition.

**Validation required before completing the tutorial:** the actual Cerulean interior has been captured with the separate shared-layout view repair, but the exterior and editing the installed caretaker gift remain to be captured and verified; preview failure at 254, success at 255, decline, full party/PC and successful claim; verify display disappearance and repeat visit after native Save/Continue. Keep this exercise in a practice project.

## 2. A separate Cerulean house for the Jynx trade

**Correction to the plan:** the original trader belongs in Cerulean. The completed Bulbasaur house stays where it is, and the original Dontae and his wife should move into an otherwise inaccessible Cerulean house near the Slowbro lady, in both eras. The existing new Celadon interiors and their links should remain available for a future NPC; no replacement NPC is planned yet. This revised move has not been made or native-tested. The following captures show the actual spare Cerulean houses and the existing Celadon arrangement *before* relocation. The updated ordinary Map Maker room and character-transfer workflow has now been drafted separately; actual editor interaction, native compilation and gameplay remain to be tested.

![Early Cerulean spare house immediately east of the Poké Mart](../../dist/manual-img/yellow-cerulean-early-spare-house-4.91.0-draft.png)

_Early Kanto. Door candidate (34,28), directly east of the Mart, keeping the lady and Slowbro untouched. Capture: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915, before any changes._

![Later Cerulean spare house behind Slowbro and the lady](../../dist/manual-img/yellow-cerulean-later-spare-house-4.91.0-draft.png)

_Later Kanto. The left house of the two east of the Mart. The corrected door candidate (31,40) is one tile right of centre so the original pair of windows remains intact. Capture: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915, before any changes._

For each exterior, ordinary Map Maker Pick/Paint can sample the compatible blue-grey native door and right window cap from the same map. Early paint the cap at (33,28) and door at (34,28); later cap at (30,40) and door at (31,40). This keeps the original blocked wall and native door heights. The source-model check verified both reciprocal links to the central native mat (early 4,7, later 4,8). This is not yet the finished in-game walkthrough.

1. Open the actual early Celadon City and locate the new front entrance at (45,29). In the actual Map Maker test, tapping that existing native warp opened the event inspector and confirmed it leads to the Celadon trade house (arrival warp 1). The ordinary New map and Connections controls are the map workspace; the current native map already has the new doorway and a return mat linked.
![Actual southeast of Celadon in Map Maker](../../dist/manual-img/yellow-celadon-early-door-overview-4.91.0-draft.png)

_Existing southeast street and houses, with native warp markers visible. The original imported map also displays the 18/13 palette warning; no artwork or palette changes were made for this capture. Capture: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915._

2. Open the early Celadon trade room. The original trainer Dontae is at (2,2); his wife is at (7,5). The later Kanto counterpart uses its own interior and the wife is at (8,5), retaining Dontae at (2,2). The return door goes back to the appropriate version of Celadon City.
![Actual early Celadon room](../../dist/manual-img/yellow-celadon-early-room-4.91.0-draft.png)

_The two relocated NPCs and original three-tile return mat in the actual early trade house. Capture: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915._

3. The original NPC offers a Jynx named **ZYNX** in exchange for a Poliwhirl. It retains its original trade metadata including the held Fab Mail. Declining or selecting another species does not complete the trade. The story uses the same completion flag in both eras, so the player cannot collect a second trade just because the city changed.
4. **Current authoring gap:** Ordinary Events' Trade step in the integrated draft exchanges items, not Pokémon. A separate draft exposes new native creature services, but moving these pre-existing scripted NPCs across native maps still needs a reusable preservation-aware relocation action. Moving an existing NPC should preserve the original trade, dialogue and completion state. Do not make it a new item trade or a second independent Pokémon trade.

![Existing later Celadon room in the actual project](../../dist/manual-img/yellow-state-01-before-4.91.0-draft.png)

_The actual later Celadon trade house, shown in the existing map-state tutorial. Capture: Studio v4.91.0 · development draft · actual 412 × 915 Yellow Heart & Soul source editor._

**Validation required before completing the tutorial:** the early Celadon exterior and interior have been captured, and the intended doorway destination was verified in the event inspector. Next identify the unused Cerulean entrance and create its matching linked interiors, then move the two original NPC events by reference without changing either script, trade-table identity or the shared completion flag. Preserve the existing Celadon room and its existing door/return links but remove its two NPCs. After a successful ordinary Map Maker export, verify both eras; decline and wrong species leave inventory intact, successful Poliwhirl trade gives ZYNX once, both map versions share completion and persist after cold Continue.

## Related map tools

[Connect a door or side exit in Map Maker](README.md#source-side-warp) and [Change a room after an event](README.md#map-states) explain the ordinary map and connection controls. Those steps are useful for this example, but do not yet teach a complete native Pokémon gift or trade.

