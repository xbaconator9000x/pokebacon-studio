# Progression access: locking maps until an event happens

**PokéBacon Studio 4.91.0 development draft.** All images show the actual 412 × 915 mobile editor, using the real Yellow Heart & Soul map data.

## Yellow Heart & Soul: check the actual Warehouse gate first

The goal is to keep the later Kanto and Johto maps unavailable until the player really defeats Team Rocket at the Warehouse in the Sevii Islands. The current Yellow source already has this condition; we should not install a second identical rule.

1. Open New Bark Town, then **Maps → Map availability**. The current native map is already chosen.
2. Read **Existing source access**. Choose **Use existing condition and group** to copy the actual Warehouse victory condition and the group of later maps into your editable project. Nothing is changed in the game.

![Open the actual New Bark Town map](../../dist/manual-img/yellow-progression-01-current-map-4.91.0-draft.png)
*New Bark Town is selected. The source already identifies the Warehouse victory and the later era.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

3. Check the two copied records. Edit the named condition to see the event it refers to and the required **Set / complete** state. Open the existing later era map group to see its 561 selected maps, including New Bark Town and its buildings.

![Check the existing Warehouse condition](../../dist/manual-img/yellow-progression-02-condition-4.91.0-draft.png)
*The real victory condition is selected and requires Set / complete. Search by meaning; no flag number needs to be entered.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

![Check the complete later-era map group](../../dist/manual-img/yellow-progression-03-group-4.91.0-draft.png)
*561 maps are selected, including New Bark Town and its buildings.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

4. Scroll to **Preview**. Find New Bark Town and change the Warehouse condition to **Clear**. The original source rule shows the map is blocked. Change the same condition to **Set** and it becomes allowed.

![New Bark Town before the Warehouse victory](../../dist/manual-img/yellow-progression-05-blocked-4.91.0-draft.png)
*Clear: the original source blocks entry. No additional gate is necessary.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

![New Bark Town after the Warehouse victory](../../dist/manual-img/yellow-progression-06-allowed-4.91.0-draft.png)
*Set: the original source allows entry. This is a preview, not a modified save.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

5. Search for later Pallet Town and repeat the preview. The same real condition blocks later Kanto before the victory and allows it after.

![Later Pallet Town before the Warehouse victory](../../dist/manual-img/yellow-progression-07-pallet-blocked-4.91.0-draft.png)
*The same existing rule applies to the later Kanto map: Clear is blocked.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

![Later Pallet Town after the Warehouse victory](../../dist/manual-img/yellow-progression-08-pallet-allowed-4.91.0-draft.png)
*Set is allowed in later Kanto too. The rule is shared across the existing later map group.*

_Capture: Studio v4.91.0 development draft, actual Yellow Heart & Soul mobile UI._

6. The original rule already does what we wanted, so do not create an extra gate. The source has no declared static early-to-later travel connection; opening access alone does not build the actual journey. Add and test the real travel event separately.

These are editor previews of the actual source map permissions, not gameplay recordings or changes to a saved game.

## Separate example: create a genuinely new map gate

The following optional-house exercise shows how to author a new rule. It uses a real Pewter City map from Yellow, but the extra house lock is only an example. We're not adding this restriction to Yellow's storyline. Use the same tools when you genuinely need a new condition, group, or gate.

## 1. Decide what opens the area

A condition is the thing that must have happened before someone can enter. For example, the existing Rocket Warehouse victory flag is not the same as a badge, a visit to the island, or the Sapphire being recovered. Pick the actual event flag. Do not invent a number, reuse a random flag, or mark the flag yourself.

1. Open your map, then **Maps → Map availability**. The current map is preselected when you create a group. With a matching native source attached, a source-imported map links to the known native map; otherwise you can design the same portable rule. You can also open **Walls & world rules → Progression access**.
2. Read the existing source access summary first. In the reviewed Yellow campaign the original early/later map split is already present. Pick **Use existing condition and group** to copy that actual condition and later group into the editable project. This alone does not install an additional gate.
3. Otherwise choose **New condition**. Give it a meaningful name, choose **Existing game flag**, search by name/symbol, select the flag, and leave the required state set to **Set / complete**. Another group can reuse this same condition without inventing a second flag.


![Map availability from the map editor](../../dist/manual-img/progression-access-practice-01-current-map-4.91.0-draft.png)
*The current imported house is already identified. Begin with New condition.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._

![Name and select the actual condition](../../dist/manual-img/progression-access-practice-02-condition-4.91.0-draft.png)
*Search by its meaning. The example selects the existing victory flag and requires it to be set.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._

## 2. Choose which maps it applies to

1. Choose **New map group** and name it.
2. Search for maps, tick the ones you want together and check the selection count. If you want the entire existing later era, use the group selection button instead of selecting hundreds by hand.
3. Save the group. The native adapter currently supports the complete existing later era or individually audited optional house interiors. A map is not eligible just because it is indoors; shops, quest writers, starting maps and other hubs may be important to progression.

## 3. Create the access rule

1. Choose **New access gate**, give it a name, choose **Enter a map (all reviewed entrances)**, select the group, and tick each condition required.
2. Save. All selected conditions must be met. Gates that overlap also combine, not override each other.
3. If you are experimenting with a design, disable it until it can be reviewed. A portable door-only, connection-only, scene-based or clear-state gate is not yet a verified native feature.


![Connect the condition to a map group](../../dist/manual-img/progression-access-practice-04-gate-4.91.0-draft.png)
*Choose the named group and condition, enable the rule, then Save to project.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._

## 4. Preview both states

Find a target map under **Preview**. Set the relevant conditions to Clear and then Set. It should show whether the target is blocked, allowed or unknown. The preview also includes the existing source rule and declared incoming/outgoing routes; unknown is not a pass.

A region being allowed is not the same thing as having a route into it. The reviewed Yellow source has no declared static early-to-later connection, so define a separate actual travel link when designing the story. Scripted/native travel can have further paths that the static audit cannot prove. The editor does not silently create a ferry.


![Preview before victory](../../dist/manual-img/progression-access-practice-05-blocked-4.91.0-draft.png)
*Clear: the house shows BLOCKED. The map itself is unchanged.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._

![Preview after victory](../../dist/manual-img/progression-access-practice-06-allowed-4.91.0-draft.png)
*Set: the same house now shows ALLOWED. Check both states.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._

## 5. Review and export

Choose **Review native gates**. Only reviewed flags, map groups and source profiles are accepted; no changes are written for a failed review. An enabled unsupported rule blocks export until disabled or reviewed. Build using the project source toolchain. Reattach the exported source to adjust the same policy. Editing dependencies may require first exporting the map/script change separately, then reattaching.

Test an entry before the actual event, through the actual event, and then after it. Save normally, cold-load, and try the route again. Test the return route as well. Native gate review is a source-level check, not a replacement for an emulator playtest. This first adapter controls ordinary native map entrance/connection checks; it does not create map variants, force players out of an existing save, or certify every dynamic script travel path.

![Review native access before exporting](../../dist/manual-img/progression-access-practice-07-review-4.91.0-draft.png)
*Choose Review native gates. The separate native review checks source support and dependencies.*

_Capture: Studio v4.91.0 development draft (actual mobile UI)._
