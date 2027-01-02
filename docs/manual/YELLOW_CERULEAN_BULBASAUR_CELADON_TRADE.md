# Yellow Heart & Soul: the Cerulean Bulbasaur house and Jynx trade relocation

**Development guide.** The Cerulean room creation/relocation example below is now verified in the actual Studio v4.91.0 development draft, including the normal source ZIP export. The installed Bulbasaur gift is source-verified; editing and re-exporting that existing gift remains pending. The early Cerulean room was also compiled and tested through the actual native doorway: entry, decline, wrong Pokémon, wife dialogue, reciprocal exit, re-entry and ordinary save passed. Completing the trade and later-era native gameplay remain unverified. No manual source editing is required of the reader.

## 1. Making room for Bulbasaur in Cerulean City

I wanted the Pokémon Yellow gift back without losing the existing Jynx trade. In my early Kanto map, the existing house at Cerulean City (15,17) is the home of the caretaker and Bulbasaur.

1. Attach the matching project source once. In Map Maker → Maps, open Cerulean City and its existing house (House 3, early Kanto).
2. Inspect the existing doorway and interior mat. The normal Connections tool links the outside door to the interior, and the existing return links remain intact. This house reuses the original room layout.
![The actual Bulbasaur caretaker's room](../../dist/manual-img/yellow-cerulean-bulbasaur-room-4.91.0-draft.png)

_The caretaker, Bulbasaur, Oddish and Sandshrew; the three existing return mat markers are visible. Capture: Studio v4.91.0 development draft, actual Yellow source editor 412 × 915, shared-layout map-view draft bdb2205. The map was opened without editing its shared layout or events; the original shared layout and actors were preserved._

3. In the house, the caretaker stands at (2,2); Bulbasaur is beside her at (3,2). Oddish and Sandshrew are also there as roaming Pokémon, not gift events. They display their cries and can be marked seen. Check that their walking ranges stay within the room.
4. The actual gift is a **level 10 Bulbasaur**, once per save, unlocked when any Pokémon in the player's party has maximum happiness (255). If the player isn't eligible, the caretaker explains why. An eligible player can accept or decline. If the party is full, it goes to the PC when there is room; if both are full, they must make room and try again. The displayed Bulbasaur disappears only after a successful gift. After claiming it, the 1% Viridian Forest encounter becomes available.
5. **Current authoring gap:** Ordinary Events has a gift option, but the current integrated draft does not expose the verified source-backed party happiness condition there. The full authoring sequence, including selecting the recipient Pokémon, the happiness condition, the once-only reward, and the after-gift display state, is pending a native export and playtest. Do not use player friendship/base species friendship as a substitute for the party condition.

**Validation required before completing the tutorial:** the actual Cerulean interior has been captured with the separate shared-layout view repair, but the exterior and editing the installed caretaker gift remain to be captured and verified; preview failure at 254, success at 255, decline, full party/PC and successful claim; verify display disappearance and repeat visit after native Save/Continue. Keep this exercise in a practice project.

## 2. Moving the original Jynx trade into a separate Cerulean house

I wanted Bulbasaur's caretaker to stay in her house without losing the original Jynx trade. There is already a spare house behind the Slowbro lady in Cerulean, so there is no reason to move the trade to another town. The old Celadon rooms will stay intact, but empty, so I can use them for something else later.

This example uses the ordinary **Maps**, **Events**, **Paint** and **Connections** tools. You do not need to edit the game's source files yourself. It is an attached-native-source exercise, so start with a practice copy of the same Yellow Heart & Soul source.

### Step 1. Identify the buildings

Early Kanto's house is immediately east of the Poké Mart. Later Kanto's equivalent house is the left of the two spare houses east of the Mart. Leave the Slowbro lady and Slowbro where they are.

![Early Cerulean spare house immediately east of the Poké Mart](../../dist/manual-img/yellow-cerulean-early-spare-house-4.91.0-draft.png)

_Early Kanto, before the edit: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915._

![Later Cerulean spare house behind Slowbro and the lady](../../dist/manual-img/yellow-cerulean-later-spare-house-4.91.0-draft.png)

_Later Kanto, before the edit: Studio v4.91.0 development draft, actual Yellow source editor, 412 × 915._

### Step 2. Make the new rooms

1. Open **Maps → Edit maps in attached source** and search for the early Celadon trade house. Open it.
2. Open **Maps → New native room**.
3. Give your room the name `CeruleanTradeHouse`. Choose the **Celadon Trade House · early Kanto** as the visual template and **Cerulean City House1 · early Kanto** under Location (region and era). The latter only tells the game which town/era the new room belongs to. It does not replace House1.
4. Review the room preview. Click **Create native room**. This creates an independent copy of the tiles, collision and layers, without copying NPCs, events or exits.
5. Do the same for later Kanto, this time using **Celadon Trade House · later Kanto** as the visual template and **Cerulean City House3 · later Kanto** as the location. Use the same room name. The two eras get separate native map identities.

![The actual New native room dialog](../../dist/manual-img/yellow-cerulean-new-room-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 editor. The early room is copied with its native art and rules, but contains no copied NPCs or warps._

**Important:** Create both rooms and move the old room characters first. Paint and link the doors afterwards. The newly queued rooms are already available under Maps; you don't need to export and import them halfway through.

### Step 3. Move the original characters

1. Open the early Celadon trade room again. Select the **Events** tool and tap either existing NPC or its numbered/native event pin.
2. Choose **Move room characters to another map**. Choose **Cerulean Trade House · early Kanto** as the destination.
3. Under **Choose character**, select each of the two characters, then tap their intended floor position. For this room I used (2,2) and (7,5). The numbers on the room preview tell you which character is where.
4. Click **Move original characters**. This preserves both existing interactions and the trader's saved completion flag. We aren't creating a second trade or copying their old scripts.
5. Open **Maps → Edit maps in attached source** and find the new room. Confirm both NPCs are there. Open the old Celadon room and confirm they are gone. Repeat for later Kanto using (2,2) and (8,5).

![The actual room character placement dialog](../../dist/manual-img/yellow-cerulean-transfer-selection-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft at 412 × 915. The placement numbers mark the original NPCs, not extra NPCs._

![The new room after actor transfer](../../dist/manual-img/yellow-cerulean-after-transfer-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual source editor at 412 × 915. N pins show the two native NPC event positions; this practice fixture omits their sprite previews._

![The later Kanto room after actor transfer](../../dist/manual-img/yellow-cerulean-later-after-transfer-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 source editor. Later Kanto uses its own room layout and two native event pins._

### Step 4. Paint matching doors

1. Open early Cerulean City under Maps. Select **Paint**, then its **Pick** subtool. Tap an existing native doorway. In this example the door sample is at (10,11).
2. Tap the spare house's right-hand window position (34,28) to paint the door.
3. Select **Pick** again, tap the matching existing right window end-cap (40,10), then paint it at (33,28). This preserves a complete window pair instead of leaving a half-window next to the new door.
4. In later Cerulean, follow the same process. Pick the native door at (21,15), paint it at (31,40); pick the right window end-cap at (38,40), paint it at (30,40).
5. Keep the original walking metadata on the new wall art. The original native doors use a blocked doorway cell at height 0 and the path in front is walkable at height 3. We sampled existing native artwork and didn't paint the surrounding ground or move the NPCs.
6. Open **Maps → Save native map changes** after editing each exterior.

![Saving native map artwork](../../dist/manual-img/yellow-cerulean-paint-save-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 editor. The Maps drawer covers the southern facade in this capture; the important part here is the native map save confirmation._

### Step 5. Connect the doors

1. Open the new early room under Maps so the connection tool can list it, then return to early Cerulean.
2. Open **Connections → Link two tiles**, then tap the new door at (34,28).
3. Under Arrival map, choose **PB Cerulean Trade House (early Kanto)**. Keep Return journey as **Two-way**, Door direction as **Use doorway as placed** and Door artwork as **Keep current doorway**. Click **Pick arrival on map**.
4. In the interior, tap the centre of the red mat at (4,7). Click **Link here**. The tool writes the entrance and the matching return link together.
5. Repeat for later Kanto: outside (31,40), interior mat centre (4,8).

![Choose the arrival map and two-way return](../../dist/manual-img/yellow-cerulean-link-selection-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 source editor. Early Kanto's exact exterior door is selected._

![The central native return mat selected](../../dist/manual-img/yellow-cerulean-link-review-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 source editor. Select the centre of the red mat, then Link here. N pins show the existing transferred actor events._

![Later Kanto return mat connection](../../dist/manual-img/yellow-cerulean-later-link-review-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 source editor. The later room's arrival mat is at (4,8), rather than (4,7)._

**Why the centre?** The early mat has artwork on either side, but the actual native south-exit behaviour is on its middle tile. Don't assume every decorative mat tile automatically acts as a doorway.

### Step 6. Review and export the source

Use the normal top-bar **Export → Review and export source project ZIP**. Review the native changes and export the project. The original attachment is unchanged.

![Actual source review reached through the normal Export menu](../../dist/manual-img/yellow-cerulean-source-review-4.91.0-draft.png)

_Capture: Studio v4.91.0 development draft, actual 412 × 915 editor. The reviewed practice source ZIP has 18 source file changes. The PikaYellow campaign is an external native build target, not a ROM Studio currently compiles directly on the phone._

**Verified in the actual mobile editor:** both rooms were created, both original NPCs moved in each era, both exteriors painted, both two-way doors queued, and the project closed and reopened. The normal Export menu then produced the source ZIP. All 18 expected changed source paths matched byte-for-byte and the unchanged fixture files matched too. No page errors occurred. The source was an authorised practice fixture; this was the source-export stage, not a live game update. The separate compiled early-room test passed the entry/exit and dialogue checks listed above.

### Step 7. Test the trade in the game

The trader should offer the original Jynx named **ZYNX** in exchange for a Poliwhirl, with its original trade metadata including Fab Mail. Decline it and try the wrong Pokémon first; both must leave the party and trade untouched. Then accept with Poliwhirl, save normally and restart the game. The trade must remain complete when visiting the other era too. Speak to his wife in both rooms. Confirm the old Celadon rooms are now empty and their doorways still work, and that the Bulbasaur house remains unchanged.

Early-room entry, decline, wrong Pokémon, wife dialogue, reciprocal exit, re-entry and ordinary save have passed in the compiled practice ROM. Trade acceptance and completion, later-era doorway and cross-era persistence still need native playtesting. Don't use a relocated save as proof of a normal doorway.

## Related map tools

[Connect a door or side exit in Map Maker](README.md#source-side-warp) and [Change a room after an event](README.md#map-states) explain the ordinary map and connection controls. [The native NPC and event guide](../../dist/native-npc-events-guide.html) covers editing an existing character's dialogue and movement.
