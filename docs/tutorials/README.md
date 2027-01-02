# Tutorials

The same tutorials are in the app (Help, then Tutorials) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html). This file is generated from `dist/tutorials.js`, so edit that one.

- [Use a menu template and edit its colours](#menu-studio) (5 min)
- [Create conditional held-item rules](#custom-held-rules) (7 min)
- [Install the app and open your first ROM](#install) (5 min)
- [Change the wild Pokémon on a route](#wild) (7 min)
- [Change which level a Pokémon learns a move](#moves) (5 min)
- [Export movesets, items and moves without changing maps](#export-game-data) (3 min)
- [Create or import a new Pokémon and install it from source](#portable-species) (8 min)
- [Use a saved sprite group in a ROM](#sprite-group-install) (5 min)
- [Import and export an event as JSON](#event-json) (4 min)
- [Safely edit an NPC with lots of dialogue](#npc-dialogue) (5 min)
- [Find game text without opening an event pin](#find-game-text) (4 min)
- [Edit an NPC walking sprite sheet](#npc-sprite-sheet) (4 min)
- [Edit player throwing animations](#player-throwing-sprites) (5 min)
- [Use the offline sprite library](#sprite-library) (4 min)
- [Change the National Pokédex, Safari steps and fishing](#native-engine-settings) (5 min)
- [Recolour badges without changing the Trainer Card](#trainer-badges) (4 min)
- [Show IVs and EVs in Pokémon Summary](#iv-ev-summary) (4 min)
- [Edit a move, its animation or an ability recipe](#battle-editing) (6 min)
- [Set starting options in a FireRed source project](#starting-options) (5 min)
- [Change the Pokémon in Professor Oak’s introduction](#yellow-intro) (5 min)
- [Replace a Pokémon’s cry from source](#yellow-cry) (5 min)
- [Draw a layered GBA title canvas](#title-workshop-canvas) (5 min)
- [Arrange title layers, effects and cues](#title-workshop-timeline) (10 min)
- [Change the title screen name, foreground and background on a compiled ROM](#compiled-title) (10 min)
- [Check save compatibility before exporting a ROM](#save-compatibility) (5 min)
- [Prepare an opening movie from PNG frames](#title-workshop-opening) (10 min)
- [Import a native opening storyboard](#native-opening) (10 min)
- [Change the native title screen](#native-title) (10 min)
- [Set the title confirmation cry and transition](#native-title-confirm) (5 min)
- [Extend grass in the ordinary Map Maker](#yellow-grass) (5 min)
- [Build and test Oak’s scripted catching cutscene](#yellow-catch) (15 min)
- [Use a source project (Heart & Soul, pokefirered, pokeemerald)](#source) (15 min)
- [Why the first build is quick, and what to do if it is not](#starter) (3 min)
- [Update the app and keep your work safe](#update) (2 min)
- [Report a bug so I can actually fix it](#bugs) (2 min)

## Use a menu template and edit its colours
<a id="menu-studio"></a>

Give each menu its own style. A reference and a drawing layout are separate from a verified native edit.

**Why it works this way.** Compatible palettes and window positions are compiled into the target ROM. Different engines may share a look without sharing their native menu code.

1. Open your target ROM, then Interface designer → More → Menu Studio.
2. Choose the menu, load a local donor ROM or use the loaded target. Load a screenshot for a private reference, and toggle the layout overlay.
3. Change palette-bank colours or draft elements. A labelled native action applies only the supported part to playable ROM export.
4. Undo or reset as needed, export layout JSON to keep a reusable design, then export a separate ROM and test it.

- Exact FireRed, LeafGreen and Emerald support battle/party colours and field-menu horizontal position. Stock Emerald also supports Summary, Hoenn Pokédex and male/female Bag colours. Other native layout transfers remain draft only.
- The original ROM and local screenshots are never included in the exported layout JSON.

## Create conditional held-item rules
<a id="custom-held-rules"></a>

Make a Pokémon react to a held item, or define a type effect for a line or every Pokémon.

**Why it works this way.** The ordered rule editor keeps the design separate from source acceptance. First matching rule wins; later assignments within it overwrite the same slot.

1. Open Engine & source, import the reviewed Emerald Expansion 1.17.2 source, and choose Held-item forms.
2. Add a custom rule with a selector and held item. Choose primary, secondary or both type effects, or a supported exact-species substitution.
3. Add and reorder effects if needed, review, and save. Unresolved items/species or unsupported combinations remain drafts.
4. Review and export source ZIP, then compile with the reviewed external source toolchain and test a fresh game.

- Generalized native rules use the external source build, not the in-app compiler. Reviewed native type and temporary form effects preserve the stored species record.
- A complete reviewed hold-only project item can receive a stable native allocation; unsupported recipes or unknown source revisions cannot be compiled.

## Install the app and open your first ROM
<a id="install"></a>

The Android app and the web editor are the same editor. The app works offline once it is installed, the web version needs nothing installed. Pick whichever suits you.

**Why it works this way.** Your ROM never leaves your device. Studio reads your own .gba file, edits a copy in memory and only writes a new file when you export. Your original is never changed.

1. Android: download the APK from the latest release on GitHub, open it and allow installs from your browser when Android asks. Browser: open the web editor link from the README and skip this step.
2. Open the app and choose Open ROM. Pick your own unzipped .gba (FireRed, Emerald, Ruby, Sapphire or a hack built on them).
3. Wait for the maps to load. If a ROM has things Studio does not recognise, it says so rather than guessing.
4. Use the workspace button to switch between maps, sprites, game data and the playtester.

- I do not supply ROMs. You need your own.
- Back up exported projects before clearing app or browser data. Saves are not a cloud account.

## Change the wild Pokémon on a route
<a id="wild"></a>

Pick a route, decide what appears and at what level, and change the relative encounter chances where the engine supports it.

**Why it works this way.** Encounter tables belong to a map or variant and a method. A slot’s percentage is its share of ordinary encounters, not how frequently the game starts an encounter. Studio preserves other tables and only writes supported changes.

1. Open your original ROM and choose Encounters from the workspace hub (or Game data → Wild Pokémon). On a linked map, Encounters for this map takes you straight there.
2. Pick the map or variant, then Grass / cave, Surf / water, Rock Smash or Fishing. Enable the method if needed and set encounter frequency, species and minimum/maximum levels.
3. On the exact stock US FireRed 1.0 and Emerald 1.0 ROMs, a uniquely identified existing table also has Chance % fields. Set whole percentages totalling 100 for the method. Fishing has separate totals of 100 for Old Rod (slots 1–2), Good Rod (3–5) and Super Rod (6–10). Use Reset native percentages to undo custom weights.
4. To reuse a compiled-ROM table without its weights, expand Copy / paste encounter table, choose Copy current table to text, then Paste table into fields on the destination method. This keeps its existing percentages.
5. To share a table including weights, expand Weighted encounter package (JSON), choose Copy table to JSON or Download JSON. At the destination, paste the JSON or Open package file. The checkbox Also replace destination percentages is off by default; tick it only when you want to copy the weights and the destination supports them. Choose Apply package to local fields, check the results, then Save encounters.
6. Export → Save playable ROM (.gba) → Compile & review → Save .gba only. Open the new ROM in your emulator and test the route.
7. For the exact reviewed Emerald Expansion source project, open Engine & source → Wild encounters (or the Encounters workspace and choose Source). Choose the map/variant and method, edit the available fields and choose Queue encounter table. Review & build exports the edited source ZIP and custom weight policy/runtime; build it with the compatible compiler and test the resulting ROM.

- Custom Chance % is unavailable for other compiled-ROM layouts, ambiguous or newly generated tables, and source layouts without the complete reviewed runtime. You can still edit supported species and levels with their native percentages. A 0% slot is excluded from ordinary selection where custom weights are installed; lead abilities and special encounters still follow engine rules.
- Weighted packages are bound to the exact original ROM or reviewed source profile, compatible species identities and the matching method/rod groups. They do not replace the destination map or time variant, and are not a cross-ROM or ROM-to-source converter.
- Source has its own Copy an existing matching encounter table under Table actions & advanced settings. It keeps destination weights unless you choose Also copy the donor percentages. The weighted package is also there. Ordinary Porymap encounter JSON does not carry custom percentages; keep the source export/custom weight policy for those.
- If you saw "Only the verified item table is editable for this layout", that was a bug fixed in 4.74.2 and later. Update the app.

## Change which level a Pokémon learns a move
<a id="moves"></a>

Level-up moves are per species. You can add a move, remove one or move it to a different level.

**Why it works this way.** Each species has its own list of move and level pairs. Studio rewrites that list in place. Lists on the original games must stay in level order, so Studio keeps them sorted when it saves.

1. Workspace hub, then Game data, then the Pokémon tab.
2. Pick the Pokémon you want to change.
3. Choose Level-up moves.
4. Edit the level next to a move, change the move, or add a new row. Levels run up to 100.
5. Save, then export the same way as the wild Pokémon tutorial.

- Expanded engines treat level 0 as an evolution move. Leave those alone unless you know why you are changing them.
- A list that is too long for its slot gets moved by Studio when it exports, so keep an eye on the export review.

## Export movesets, items and moves without changing maps
<a id="export-game-data"></a>

You don’t need all the export boxes ticked. Map artwork options aren’t required for edits to movesets, items, moves or dialogue.

**Why it works this way.** Studio copies your source ROM and applies linked project edits. The artwork options can change colours or freeze tile animations, so leave them off for game-data edits.

1. Save your changes in Game data. Go to Export, then Save playable ROM (.gba).
2. If Studio asks you to export only the linked maps, tick that box only if you’re happy for unlinked or copy maps to stay in the project and out of the ROM. Otherwise, link the maps you meant to include.
3. Leave Use static tiles on edited maps and Prepare shared native palettes off. These are under Map artwork options in current versions; older versions may show them directly in the export dialog. These are artwork options, not switches for writing game data.
4. Choose Compile & review. Open Game data written to this ROM and check for your changes, then choose Save .gba only for a playtest copy. Keep your editable project too.
5. Open the exported ROM in your emulator and check the actual move, item or learnset in-game.

- This exports other pending linked edits too. To export game data alone, use a project without pending map edits.
- If you changed map artwork as well, check the review for palette or animation warnings before saving.

## Create or import a new Pokémon and install it from source
<a id="portable-species"></a>

Create a portable Pokémon from scratch or bring in a JSON/ZIP design, then add it as an independent native species where supported.

**Why it works this way.** Portable Pokémon have stable design keys and their own data and artwork. An ordinary sprite group or New Pokémon design is not automatically converted into a portable species. You still need to install the portable species with a compatible source compiler.

1. Open Pokémon Workshop → Create Pokémon (guided) (or More → New portable Pokémon). Enter its name and a unique stable species key, such as myregion:creature. Choose Create Pokémon, review the draft and choose Import into project. If you already have a portable file, choose Import Pokémon JSON/ZIP instead, review the additions or replacements and import it.
2. Open the portable design, fill the required stats, types, abilities, moves, evolutions and other fields, and choose Save Pokémon. Finish the required artwork in Sprite workshop. Resolve missing art, missing fields and unresolved species references.
3. Save the project. To share or reuse the design, open More → Export Pokémon or line, then choose Export JSON or Export ZIP. This saves the design, not a ROM.
4. Native installation currently requires the exact pristine Emerald Expansion 1.17.2 source archive. Open Engine & source → Import source ZIP (under More if a source is already open). Do not select a compiled .gba.
5. Open Pokémon in Engine & source. Select up to two complete new species and tick the fresh-save confirmation. Choose Review selected Pokémon, check the allocated species IDs and National Dex numbers, then choose Queue native species.
6. Use Export source ZIP in the build tab, or Build ROM here if the pinned compiler pack and your selected features are supported. Some custom abilities and held-item alternates require an external source build.
7. Original encounter locations are preserved. Place the new species using matching source tools after export and rebuild as needed. Start a fresh save in the resulting ROM and test actual gameplay, including battle, Pokédex and save/Continue.

- The native adapter refuses unsupported mechanics, artwork and target revisions. The exact reviewed browser app-originated ROM passed native diagnostic encounter, capture, evolution, National Dex, save and cold Continue. Physical Android deployment, arbitrary binary ROMs and other source targets are not certified.
- For a reviewed custom held-item alternate, select the new base and its alternate in Engine & source → Pokémon, choose the reviewed held item and review the shared Dex and reversible rule. Export source for an external build. A successful project import does not imply native support.

## Use a saved sprite group in a ROM
<a id="sprite-group-install"></a>

A saved sprite group is your artwork. Pick whether you want to replace an existing sprite, place an NPC or add a supported native form.

**Why it works this way.** Creating a group is not the same as allocating a native species or character. Trainer portraits and walking sprites also have different purposes.

1. For existing artwork, open a verified ROM, select the existing Pokémon, trainer portrait or overworld sprite in Sprite workshop, edit it and save the project. You are changing images for an existing ID.
2. For a custom NPC, create a Character group with walking poses and choose Save group to project. In the target map, use Events → Add a character, choose the saved custom appearance, Use this NPC and save the event. Review the native placement checks.
3. For a new form, open Pokémon Workshop from your custom Pokémon group or choose New Pokémon. Set the parent/template and complete its data and art. Save Pokémon.
4. On the reviewed Heart & Soul 2.0.6 or Team Rocket Edition 3.04 binary only, choose Add native form to ROM export, review the spare native species slot and shared parent Pokédex entry, then Add to ROM export. Place a gift of this form if you want an obtainable test Pokémon. If no supported slot is available, stop here.
5. For these supported binary edits, choose Export → Save playable ROM → Compile & review. Save a separate .gba and test the edited artwork, NPC or gift in-game. If you want an independent Pokémon with a new Pokédex entry, follow the portable species tutorial instead.

- A native form uses a new species slot but shares its parent’s National Dex entry and seen/caught flags. Do not confuse it with the independent source species importer.
- For a supported source artwork replacement, use Engine & source → Sprites, choose the source graphics file and matching group, view and normal or shiny variant, then Bind file. Export source and rebuild.
- Custom groups can be kept or exported for reuse without changing a ROM. Unsupported revisions or layouts must stay drafts.

## Import and export an event as JSON
<a id="event-json"></a>

Move an authored event between projects without retyping its dialogue and actions.

**Why it works this way.** Portable JSON makes the event editable, and target validation prevents overwriting native scripts or silently ignoring unsupported fields.

1. Open the target map, then Events → Manage / import JSON → Import event JSON. Choose your version 1 event file.
2. Set the placement, review actions and named progress flags, then Add new event.
3. Reopen Events → Manage / import JSON and use Export JSON beside the event. Save the editable project as a separate backup.
4. Export → Save playable ROM → Compile & review. Test the event in an emulator, including each branch and cold reload after a save if the event records progress.

- Native choice, item reward and persistent branch verified on the exact reviewed US FireRed 1.0, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2 ROMs. Other game/source support depends on the selected adapter.
- Numeric target IDs must match; linked art and project records are not bundled. Existing events cannot be replaced through this import.

## Safely edit an NPC with lots of dialogue
<a id="npc-dialogue"></a>

Change the words without replacing what the NPC does. Start with one message and try it in-game before rewriting the whole conversation.

**Why it works this way.** An NPC script can contain different messages for different conditions, as well as movement, rewards and flags. The original dialogue editor changes decoded text rather than replacing that script.

1. Keep a clean copy of the source ROM and back up your editable project.
2. Open the matching ROM and the imported map. Open the NPC pin and choose Edit original dialogue (keep script behaviour).
3. Choose the message and type normally. Use New line, New page, Scroll line or Player name to insert controls. Existing effects stay as labelled chips.
4. Use the preview’s Next and Scroll line buttons to read the conversation in order. The preview uses an example name and is a layout guide, not a screenshot of the game.
5. Do not enable Use this text as in-game dialogue (press A) on the pin. That replaces the imported interaction instead of editing its original text.
6. Choose Save messages, then Export, Save playable ROM (.gba) and Compile & review. Leave the artwork options off if you only changed text.
7. Save a separate .gba and speak to the NPC in-game. Read every page and test the other branches you expect, such as talking again after finishing the quest.

- Some decoded messages are shared, so test other interactions that use the same text. Keep long sentences short enough for the text box.
- If Edit original dialogue is missing, first reopen the matching ROM. The event may not have editable decoded text. Don’t replace the interaction as a workaround.
- On a matching ROM, pin settings only show fields that belong to that event: NPC visibility or movement, a trigger condition, or a hidden-item reward. Scripted conditions, movement and rewards stay untouched when you edit dialogue.

## Find game text without opening an event pin
<a id="find-game-text"></a>

Use ROM dialogue when you know the words but not the map or pin. Use Menu text for supported interface labels.

**Why it works this way.** ROM dialogue searches decoded scripts, including map-entry messages. It is not a whole-ROM text editor: unindexed text and unsupported menu labels are not editable here.

1. Open the matching ROM. Go to Projects, then Game text and rules, then ROM dialogue.
2. Search for a line and pick a result. Review the maps and decoded references that will use it, then edit. Use the visual composer to keep existing text controls in place.
3. For supported interface labels, go back to Projects, then Game text and rules, then Menu text. This uses a separate editor for verified slots.
4. Save your edit, compile and review a separate .gba, then check the relevant conversation or menu in-game.

## Edit an NPC walking sprite sheet
<a id="npc-sprite-sheet"></a>

From 4.74.8, you can switch between all nine walking poses on one canvas and a single frame for close work.

**Why it works this way.** Both views edit the same frames. Importing a nine-frame sheet into a custom group splits it into poses instead of shrinking it onto one frame.

1. Open Sprite workshop, then create a Character group or pick an existing group. Open its Overworld view.
2. To move selected pixels, choose Select and drag a box, then drag inside it. Open Tools for Copy, Cut, Paste or Paste as layer; tap or drag to place a paste. Drawing layers flatten on game export.
3. Choose Sheet. The rows are down, up and side. Each shows standing, step 1 and step 2. Tap a pose to work on it directly.
4. Choose Single frame for a closer view. Use the Overworld frame list to pick the pose and Ghost previous to see the preceding pose in that direction. The ghost does not export.
5. To import a whole sheet, open File, then Import / resize picture. For 16 × 32 poses, use a 144 × 32 strip or a 48 × 96 grid with no gutters. Choose Standing poses first if the first three poses are standing down, up and sideways. Choose Grouped directions if each direction starts with its standing pose, followed by its steps. Check the preview before you choose Replace nine frames.
6. Choose Save group to project. This saves the artwork; assigning it to an in-game NPC is a separate step. For assignment and native export, follow Use a saved sprite group in a ROM.

- Whole-sheet import is for custom groups. For an existing ROM sprite, use a custom copy for sheet import or replace its frames individually. Locked or layered frames are not overwritten by whole-sheet import.
- Choose Keep the current overworld palette to match existing colours, or Extract a new palette for Overworld only to use the image colours in this view and normal or shiny variant only. All overworld poses in that variant still share one palette. This does not change a portrait or battle view.

## Edit player throwing animations
<a id="player-throwing-sprites"></a>

Edit the player’s original battle send-out sequence, not a Pokémon battle back sprite or an overworld walking sprite.

**Why it works this way.** Each supported ROM slot keeps its native frame count and timing. Your trace ghost is a guide only and does not appear in exported artwork.

1. Open a compatible ROM and go to Sprite workshop. Choose ROM · Player throwing animations, or go to Player & custom characters, and select a throwing slot.
2. Use the pose arrows or pose selector to edit individual 64 × 64 frames. You can change pixels and the sequence palette.
3. Open Trace on a phone or Throwing pose template on a desktop. Choose a compatible template, enable the ghost and adjust the opacity.
4. Choose Blank current frame & trace, Copy template pose to current frame, or Use template as base for all poses. The last option replaces the whole sequence and its palette after you confirm.
5. Choose Animate to preview the original frame timing. Save your edits to the project, compile a separate ROM and test the send-out in a battle.

- Checked layouts: FireRed US 1.0/1.1, LeafGreen US 1.1, Emerald US 1.0, Ruby US 1.1 and Sapphire US 1.2. Other revisions and unsupported custom layouts are not enabled.
- The frame count, animation script, coordinates and other trainer slots stay unchanged. This is a sprite editor, not a new animation engine.

## Use the offline sprite library
<a id="sprite-library"></a>

Start from a Studio template or a supported sprite from a GBA game you own. The library stays on this device and does not switch the project ROM.

**Why it works this way.** The library keeps editable copies separate from your current project and checks the source layout before decoding artwork.

1. Open Sprite workshop and choose Sprite library. Choose Add GBA games and select a compatible, unzipped GBA file if you want to browse its decoded sprites. No game artwork or ROMs are bundled.
2. Select a game and artwork type. Search by name or exact #number, or use Manage selected game to rename an import on this device. Add the same GBA file again to refresh an older library entry.
3. Choose a sprite and make an editable copy. Trainer portraits are portrait-only, not walking sprites. For an NPC, open Choose NPC appearance and use suitable walking artwork.

- Only verified artwork tables can be imported. The library does not extract arbitrary assets or every sprite from every ROM.

## Change the National Pokédex, Safari steps and fishing
<a id="native-engine-settings"></a>

These options change verified native game code in an exported ROM. You do not need the original source project for them.

**Why it works this way.** Studio checks each code layout before enabling a setting. Pick the option you want, save, compile a separate ROM and test it.

1. Open a compatible ROM and choose Engine settings from Game workshop Overview (or More). Search or expand a setting by its name.
2. National Pokédex from the start: choose On and save the setting. Start a new save in the exported ROM. This does not give you the Pokédex early or change unrelated story requirements.
3. Safari Zone step limit: enter a number from 1 to 65,535 and save. It applies on a new Safari visit, not while already playing. The admission fee, ball count and entrance text are unchanged.
4. Simplified fishing: on supported Hoenn ROMs choose On and save. Good Rod and Super Rod no longer require repeated successful hook rounds, but the bite and timing still matter.
5. Compile and review a separate .gba. Reopen it to inspect the saved setting or change back to the original values. The source ROM stays untouched.

- National Mode and Safari steps were checked on original US FireRed 1.0/1.1, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2. Fishing supports the checked Emerald, Ruby and Sapphire layouts; FireRed/LeafGreen are unchanged. Other versions and hacks are not assumed to work.
- National Mode was tested in New Game on all six layouts, and cold Save/Continue on FireRed 1.0 and Emerald 1.0. Safari expiry and the Super Rod one-hook battle were tested in Emerald. Ruby/Sapphire fishing gameplay is not claimed.

## Recolour badges without changing the Trainer Card
<a id="trainer-badges"></a>

Edit the original eight native badges and empty recesses in a verified English GBA game.

**Why it works this way.** All eight earned badges share their own native 16-colour palette, distinct from the Trainer Card background. Empty recesses use the original card palette, which is kept read-only while drawing.

1. Open your compatible GBA ROM and go to Interface designer, then More and Trainer Card (or choose Game card on a Trainer Card layout). Choose Edit badges. Ruby and Sapphire open the badge editor directly because these games use a different card window layout.
2. Select the badge to draw on. To recolour only that badge, choose a palette slot which says none currently, set its RGB colour, then paint the parts of the selected badge you want to change.
3. The usage label tells you which badges already use each colour. If you edit a colour already in use, all badge pixels using that index will change; use an unused slot for a single badge. If there are no free slots, reuse an existing colour or first free one by repainting the pixels that use it.
4. Switch to Empty recess to draw the unearned artwork using the existing card palette. Match recess to badge silhouette replaces the selected numbered box with an outline matching the current badge artwork. Use Undo/Redo and the reset controls to review your work. Save to the project, then Save ROM copy or compile a new game ROM. Reopen that ROM and check the badge art on the native Trainer Card after obtaining the appropriate badge.

- Reviewed native revisions: stock US Emerald 1.0, FireRed 1.0, LeafGreen 1.1, Ruby 1.1 and Sapphire 1.2. Other revisions or unsupported modified layouts remain unavailable.
- Index 0 is transparency and cannot be recoloured. This does not award badges or change story progression. The original Trainer Card palette and nonselected badge art are left unchanged. Changing a shared earned-badge colour still affects each badge using it.

## Show IVs and EVs in Pokémon Summary
<a id="iv-ev-summary"></a>

Enable numeric IVs and EVs in the native Pokémon Summary of a supported GBA game.

**Why it works this way.** Studio only exposes the engine setting on an independently reviewed ROM revision or compatible source project.

1. For a verified compiled GBA ROM: open Game data → More → Engine settings. Search IV, expand Numeric IV/EV summary (native), set On and save.
2. Compile a separate ROM and open it in your emulator. Select a Pokémon from the party or PC, open Summary, then Skills. Press A to cycle Stats, IVs and EVs; the heading and prompt show the current view.
3. For a reviewed Emerald Expansion source project: Engine & source → Features → Interface → Numeric IV/EV summary. Enable the switch, use Review & build to export, then rebuild using its original toolchain.

- Native party and boxed summary verified on exact English Emerald 1.0, FireRed 1.0, LeafGreen 1.1, Ruby 1.1 and Sapphire 1.2. Unknown or incompatible revisions are refused.
- The native Emerald Expansion source renderer is verified. The reviewed stock Emerald decomp source option remains experimental.
- This displays existing values only; it does not edit IVs, EVs or saves.

## Edit a move, its animation or an ability recipe
<a id="battle-editing"></a>

Start with an existing move slot. Studio only shows native controls that it knows how to export for the opened ROM.

**Why it works this way.** A supported native preset can reuse existing game logic. A new rule needs an engine which knows how to run it.

1. Open Game data, then Moves and the move slot. Choose Start from another move to copy supported settings or, where available, just its battle behaviour. The move slot, name and animation stay the same.
2. Built-in battle behaviour writes verified engine presets, such as recharge or recoil, on supported stock FireRed, LeafGreen, Ruby, Sapphire and Emerald ROMs. Verified stock FireRed 1.0 and Emerald can also use Flail’s low-HP power bands.
3. On Heart & Soul 2.0.6, choose Physical or Special for a damaging move and toggle Makes contact separately. The damage category applies in Modern mode; Classic keeps type-based damage categories.
4. On supported stock ROMs, Scratch has a Battle animation control. Try Thunderbolt’s animation, or keep Default to edit impact strength. Stock US Emerald and FireRed 1.0 also expose Impact steps and Frames between shifts for the default shake. This does not draw a new animation.
5. On original US Emerald and FireRed 1.0, open Scratch or Tackle and press Preview animation next to the picker. On original US LeafGreen, Ruby and Sapphire 1.0, open Scratch to preview its own animation or Thunderbolt. This plays the current selection in a temporary demo battle, before you save. Stop cancels the preview. It does not touch saves or simulate your edited damage. For Scratch in Emerald or FireRed, Sprite workshop → Move animation timing gives you an impact timeline, the same real preview, and a separate timing-only save.
6. Save the change, compile and review a separate ROM, then test it in a battle.

- Plan extra effects stores ordered If/Then notes in the project. It does not export new move logic. This screen does not add a new move slot.
- Use Ability Studio to build and reuse editable rule recipes. Only recognised Shattered ROMs support direct ROM export of the allowed rules; unsupported recipes are planning data. For reviewed Emerald Expansion source and exact Heart & Soul 2.0.6 source, Engine & source → Ability rules can bind incoming damage recipes to Fluffy. H&S supports only this existing ability; new ability IDs and switch-in effects remain unavailable. Export the source ZIP and rebuild using its H&S build helper (studio/build-source-project.py --build). The Fire/Water plus contact/non-contact conditions have compiler and host-runtime tests, not an emulator battle check.

## Set starting options in a FireRed source project
<a id="starting-options"></a>

These switches change compatible pokefirered source. They do not modify a loaded .gba file.

**Why it works this way.** Changing these mechanics needs a source build. The editor does not guess where to patch an arbitrary ROM.

1. Import compatible pokefirered source. Open Engine & source, then Features and Starting options.
2. Turn on the options you want: National Mode for new saves, original held trade items as direct-use evolution items, the Link Cable for plain trade evolutions, or the one-hour day/night gameplay clock.
3. Review the build and rebuild the source. Start a new test save for National Mode. For trade evolutions, test the item on the intended Pokémon and make sure it does not work on the wrong species.

- The source Features screen also recognises compatible FireRed and Emerald Safari step limits, and compatible Emerald simplified fishing and National Mode. Source changes require rebuilding; source text export and reset are checked, but native playthroughs of these new source recipes are not yet verified.
- National Mode does not hand out an early Pokédex or add species. The clock only drives Eevee’s day/night friendship evolutions. It does not change lighting or timed encounters and does not use phone time. The options are not available on unsupported source projects.

## Change the Pokémon in Professor Oak’s introduction
<a id="yellow-intro"></a>

For Yellow Heart & Soul, I want Oak to release Pikachu in the introduction rather than Nidoran. Here’s how to do that from source.

**Why it works this way.** The Pokémon released in the opening and your actual starter are two separate things. Studio queues a reviewed source change and keeps the original source intact.

1. Create or open your Studio project. Open Engine & source and choose Import ZIP to attach the source project.
2. Under Features, find Intro Pokémon. Select Pikachu (or another supported Pokémon). It will use that Pokémon’s native cry.
3. Tap Review & build, check the intended change to src/oak_speech.c, then Export source project ZIP. Keep an original source backup and an editable project backup as well.
4. Reopen the project and check the selection is still there. For the screenshots and more detail, see the Yellow Heart & Soul chapter in the training manual: https://xbaconator9000x.github.io/pokebacon-studio/manual.html#yellow-intro

- This control appears only on reviewed source versions. A compiled ROM workflow is different.
- The custom Yellow Heart & Soul build target is not yet supported by the in-app compiler, so this example verifies the source edit and export, not a playable ROM. The original Yellow voice clip is a separate cry edit.

## Replace a Pokémon’s cry from source
<a id="yellow-cry"></a>

For Yellow Heart & Soul, I want Pikachu to use a different cry throughout the game, including Oak’s introduction.

**Why it works this way.** Changing the native cry WAV keeps the game’s own cry system. A cry slot may be used by multiple forms, so check the shared list first.

1. Open Engine & source → Tools, search for cry, and choose Pokémon cries. Search for the Pokémon.
2. Preview the original, then Import WAV (mono/stereo 8 or 16-bit PCM, up to 3 seconds). Preview or adjust the clip, and Apply audio edits if needed.
3. Check whether forms share the cry slot, confirm if required, and Queue cry replacement.
4. Under Review & build, verify the WAV path and Export source project ZIP. Back up the editable project and reopen it to verify Replacement queued.
5. For the screenshots and a more detailed walkthrough, see https://xbaconator9000x.github.io/pokebacon-studio/manual.html#yellow-cry

- The source editor converts the sample to mono at 10,512 Hz for this reviewed profile. It does not change the battle engine’s pitch and envelope logic.
- The combined Yellow Heart & Soul build target is not yet supported by the in-app compiler. The example verifies export and reopening, not native playback.

## Draw a layered GBA title canvas
<a id="title-workshop-canvas"></a>

Use the title-sized 240 × 160 canvas in Sprite Workshop.

**Why it works this way.** Title artwork uses a different canvas from battle sprites. A drawing group has one 16-colour indexed palette, including transparency; a title composition can use separate imported artwork.

1. Open Sprite Workshop → New group → Title canvas.
2. Draw the background, logo or other artwork on separate layers. Use native pixels and avoid partial alpha.
3. Open Title Workshop → Use a Sprite Workshop title canvas to bring the visible merged frame into the scene, or export separate transparent PNGs for independent motion.

- The drawing canvas is not a native title runtime. The original group and layers remain editable.

## Arrange title layers, effects and cues
<a id="title-workshop-timeline"></a>

Build a 240 × 160 composition without changing the original source.

**Why it works this way.** A timeline separates foreground art, logos, effects, text and sound references from the engine-specific runtime.

1. Open Title Workshop from Workspaces. Import a PNG layer as background, foreground, logo, subtitle, effect or text. Choose several PNG frames for animation.
2. Select a layer; set X/Y and end X/Y to animate movement. Set show/hide VBlanks, blink interval or image frame hold. Tap the preview to set position fields, then Apply layer.
3. Raise, lower, replace or hide a layer. Preview the timeline. Choose existing source song references or enter cue symbols; use the native Music tools to bind reviewed slots.
4. Export design JSON for the editable timeline. Export native background pack or queue the background only if the source supports the existing reviewed title adapter.

- Title timing runs at approximately 59.7275 VBlanks per second. The preview text font is a layout reference, not the hardware game font.
- FRLG fire/effects, movable native foreground, arbitrary text/cue schedules, boot splash and unrecognised title code are not yet native-write adapters. The design does not remove or replace them in a ROM.
- Art and songs come from your own source/imports. No bundled ROM assets.

## Change the title screen name, foreground and background on a compiled ROM
<a id="compiled-title"></a>

Edit a static title layer without a source compiler on a reviewed original ROM.

**Why it works this way.** Native title graphics have engine-specific tile, palette and compressed-data limits. This adapter preserves the other layers rather than rewriting the title code.

[Illustrated, printable title screen guide](../../dist/title-workshop-guide.html)

1. Open your own supported original ROM, then Workspaces → Title Workshop. Scroll to Compiled ROM and check the recognised build. FireRed US 1.0 and 1.1 support all three roles.
2. For the visible game name, choose logo under Original native artwork and Import original layer. Export selected layer PNG if you want to keep the existing logo and change the words in a drawing tool. Import the edited PNG into a logo layer (240 × 160). This is not the internal GBA header name.
3. To change only the words in Studio, add an empty text layer, enter the new words and colour, set the same X/Y and end X/Y (or tap the canvas), and Apply layer. Select the logo again, open Change visible logo text in Studio, choose that text layer, drag a tight erase rectangle over old wording, Review baked logo, and Apply baked logo to design. This is an undoable design change; you still need to review and queue the native layer.
4. For Charizard, import or draw a single transparent foreground PNG. For the native FireRed background, use the background role with its existing shared palette and simple repeated art. Import the original background as a colour reference.
5. Select the layer, keep it static and visible for the whole timeline, then Review selected static native layer. Check the converted preview; Queue reviewed ROM layer. Repeat for each role you intend to change.
6. Export → Save playable ROM (.gba) → Compile & review, then save a new ROM or BPS. Test the complete native title and START in an emulator. Keep your original ROM.

- FireRed logo: 207 visible BGR555 colours plus transparency, 256 tiles including blank, fixed LZ slots. Foreground: 15 visible colours plus transparency; 135 tiles including blank. Background: four tiles including blank, original palette shared with other graphics. It cannot replace native animated flames, Press Start, copyright or title timing.
- Emerald US and Heart & Soul 2.0.6 support the static background only. The exact Yellow C27 Flash-fixed BPYE/BPEE and reviewed BPEE cave revision background uses up to 254 non-white colours plus white, 161 tiles and synchronises its final opening frames. Original layer import is currently reviewed for FireRed only.
- When data does not fit the original compressed or raw slots, simplify the artwork. Unknown builds are locked. No silent relocation or ROM expansion. No bundled game art.
- Illustrated, printable walkthrough: title-workshop-guide.html (in the Studio website files).
- The in-app static logo bake is reviewed only for FireRed US 1.0/1.1. It uses the existing 10px title text font, opaque GBA pixels and a transparent erase area. The native 207 visible colour, 256 tile and compressed-space limits still apply.

## Check save compatibility before exporting a ROM
<a id="save-compatibility"></a>

I want the game to save properly in the emulator people actually use, without changing the save system or sacrificing functionality.

**Why it works this way.** A GBA ROM has an internal four-letter game code. Some emulators use it when choosing save memory. A save-driver marker can give a clue, but it does not prove what memory an emulator will provide.

1. Open your original ROM in Studio. Go to Export → Save playable ROM (.gba). The Save compatibility section shows the game code, header checksum and recognised save-driver markers.
2. Keep the original header unless a reviewed option applies. If you opened the exact older Yellow C27 BPYE build, choose the reviewed BPEE compatibility option only if you want the canonical Yellow identity. This changes the letter and header checksum, not the game or its 128 KiB Flash save driver.
3. If you built from source, check the Save compatibility section before Save ROM file. The build keeps its configured source header. For a custom game code, verify the source game's intended save hardware instead of assuming the marker tells the whole story.
4. Save a separate ROM copy. Back up your existing saves, launch the exported ROM normally in the intended emulator, make an in-game save, close the game and cold Continue. Do not use only an old save state for this test.

- Yellow's exact BPYE C27 build had the same FLASH1M marker as BPEE, but PizzaBoy supplied 64 KiB to BPYE. The user-tested BPEE build keeps 128 KiB and is canonical. Unknown hacks are never silently rewritten to BPEE.
- A marker is evidence only. Mixed or missing markers cannot confirm save type. A valid header does not guarantee emulator support. If a compatibility option is unavailable, inspect the native source and target emulator before changing identifiers.
- External link or Mystery Gift compatibility can depend on the game code; the reviewed correction applies only to the exact legacy Yellow C27 ROM. Keep the original ROM and saves.

## Prepare an opening movie from PNG frames
<a id="title-workshop-opening"></a>

Make a native storyboard pack, keep the current opening, or prepare a one-frame skip candidate.

**Why it works this way.** The GBA uploads tile graphics, not MP4 movies; whole-screen video can easily exceed VRAM and ROM data budgets.

1. Open Title Workshop → Opening movie. Choose PNG frames at 240 × 160, named in playback order.
2. Choose hold in 20 fps ticks. Import and preview frames. Export the validated storyboard ZIP or queue it on a reviewed opening profile.
3. Use the existing storyboard pack option to import a compatible user-supplied donor pack. Choose the number of playback frames.
4. Keep original when no edit is intended. Skip candidate generates a one-frame blank storyboard; direct bypass is not implemented. Review & build and test on an emulator.

- Maximum 540 playback frames, 128 distinct assets, 512 KiB total graphics, 16 KiB tiles per image, and 8bpp palette index 241 reserved. Alpha is binary. No arbitrary ROM-to-ROM movie transplant or MP4 converter.
- The actual Yellow C27 custom opening and title handoff are still write-locked. Read-only artwork and pack export are safe.

## Import a native opening storyboard
<a id="native-opening"></a>

The opening cinematic is separate from Oak’s introduction and the title screen. Work from a backed-up source ZIP.

**Why it works this way.** A reviewed storyboard import queues a source edit. It does not replace unrelated source or automatically compile an unsupported engine target.

1. Open Engine & source → Features and find Native opening · storyboard. If the source compatibility notice appears, stop and preserve the existing custom opening.
2. Prepare a storyboard ZIP with storyboard.json and compatible graphics. Use the pack format and limits panel to check hardware sizes, palette indices and cues. Maximum 540 frames at 20 fps.
3. Select the ZIP and choose Import & queue opening. Review & build, export the source project ZIP and keep an editable project backup.
4. Open the exported project again, check that the storyboard remains available, then build with the project’s supported external toolchain and test the opening, skip buttons and title transition.
5. See the detailed manual: https://xbaconator9000x.github.io/pokebacon-studio/manual.html#native-opening-prefix

- The storyboard import is not a video importer. Do not strip generated markers to bypass the source compatibility check. The recovered Yellow project is a confirmed example where the current guard refuses a modified block.

## Change the native title screen
<a id="native-title"></a>

Replace the title background and animated portrait without changing the opening cinematic or Oak’s introduction.

**Why it works this way.** Title graphics use hardware tiles, a map and a palette. For an existing version 2 title, Studio can convert a PNG into the background portion of the pack.

1. Open Engine & source → Features → Native title screen · graphics pack. If it is unavailable because the custom title is not recognised, keep the imported source unchanged. If Export imported title graphics is available, download the existing graphics ZIP first. For a version 2 title, choose a 240 × 160 PNG under Replace background PNG and download the updated graphics ZIP; it keeps your portrait and settings.
2. Prepare the title graphics ZIP using the Pack format panel: Title.4bpp or Title.8bpp, Title.map, Title.gbapal, Portrait.gbapal and the three sets of six portrait pieces. For 8bpp include Title.json version 2 with portraitY.
3. Select the ZIP and choose Import & queue title. Review & build and export the source ZIP. Keep your original and an editable project backup.
4. Build using the target’s supported toolchain, then check the title at 240 × 160, blinking, button response and the opening-to-title handoff.
5. See the detailed manual: https://xbaconator9000x.github.io/pokebacon-studio/manual.html#native-title-graphics

- The earlier boot or copyright splash is a separate screen. PNG conversion requires an existing version 2 pack. It limits the picture to 256 BGR555 colours including white and 512 tiles; it does not make a new portrait or alter source.
- The recovered Yellow source fails the current exact-match checks. Do not overwrite its title to make the control appear. A compatible adapter is required before this project's workflow can be verified end to end.

## Set the title confirmation cry and transition
<a id="native-title-confirm"></a>

Use a native cry when the player presses A or START, and check the transition from the opening to the title.

**Why it works this way.** The confirmation cry, title graphics and opening cues are separate source settings. The engine needs to recognise each supported hook.

1. Open Engine & source → Features → Title button cry · optional. Select an existing cry slot and choose Queue title cry.
2. For a reviewed version 2 title pack, check its confirmDuck setting. For a title song started by the storyboard, check carryTitleMusic; do not also choose musicPCM. Use seamless only when the final opening frame agrees with the title.
3. Review & build, export and build externally if the target is not supported by the in-app compiler. Test A and START, the fade, audio completion and music handoff.
4. See the detailed manual: https://xbaconator9000x.github.io/pokebacon-studio/manual.html#native-title-cry

- A missing control is not proof that the project has no cry or title. The exact source guard may have refused an existing custom block.

## Extend grass in the ordinary Map Maker
<a id="yellow-grass"></a>

Move the northern path edge down by one row, then extend the existing tall grass.

**Why it works this way.** Pick and paint native tiles on the ordinary Map editor; the original source map binding handles the export.

1. With your original Yellow source already attached, open Map editor → Maps → Edit maps in attached source. Search for Pallet Town and tap its map. You can now use the normal Map editor.
2. Zoom in on the north path above the houses. Find the two path caps immediately below the existing tall grass. Tap Paint, then Pick in the Paint tool menu. Tap the left path cap to sample it. Studio switches back to Paint; tap the tile directly below it. Repeat Paint → Pick for the right cap and paint it directly below itself. Moving the two caps first keeps the path edge intact.
3. Use Paint → Pick on the existing tall grass just above the caps. Paint the two original cap cells with that grass. The cap row should now sit immediately below the new grass row. Undo and Redo work normally if you make a mistake.
4. Tap More → Walking rules, choose Encounter grass, scroll to Paint rules and tap it. Tap both newly painted grass cells. Check the walking-rule overlay. Both new cells should be marked as encounter grass. The selected native tiles already carry the verified grass behaviour, so the artwork stays the same.
5. Tap Maps → Save native map changes. Open Review & build source, inspect the review, then Export source project ZIP. Keep the original source and editable project backup. Illustrated lesson: https://xbaconator9000x.github.io/pokebacon-studio/manual.html#yellow-grass

- Actual Yellow source editor acceptance: exactly four changed map block words; all unrelated source files unchanged. No rebuilt-ROM or gameplay test.
- The land encounter table and Oak’s coordinate triggers are separate.

## Build and test Oak’s scripted catching cutscene
<a id="yellow-catch"></a>

Build Oak’s catching demonstration after preparing the visual grass and walking rule.

**Why it works this way.** The tile, coordinate trigger, movements, dialogue and battle each serve a distinct purpose.

1. Move the two coordinate triggers one tile north, then adjust the six movement sequences and queue dialogue using Source movements and Source dialogue.
2. Make a Character sprite group and Add battle back. Import the exact four original-size 64 × 64 frames in one palette.
3. Open Catching demonstration, adjust the delays and stand-back dialogue, preview both actor movements, then choose the sprite group and four animation poses.
4. Queue, review and export the source. Build with the reviewed custom target and test both grass entrance tiles in a new game. Check the real battle uses Sleep Powder and the native Poké Ball catch works.
5. The detailed illustrated manual is at https://xbaconator9000x.github.io/pokebacon-studio/manual.html#yellow-catch

- This reviewed recipe is specific to the combined campaign. The lab starter handoff is a separate native verification.

## Use a source project (Heart & Soul, pokefirered, pokeemerald)
<a id="source"></a>

Some hacks are built from source rather than patched from a ROM. Studio can take the source, let you edit it, compile it on the device and give you a ROM. Nothing is uploaded.

**Why it works this way.** Source projects compile into a ROM. A ROM edit changes the finished game, a source edit changes what the game is built from. Source is the better route for big hacks because everything stays in the files the project already uses.

1. Download the project as a ZIP. For Heart & Soul that is https://github.com/PokemonHnS-Development/pokemonhns/archive/refs/heads/main.zip
2. In Studio, open Engine & source and choose Import source ZIP. Pick the ZIP you just downloaded.
3. Studio works out which project it is (pokeemerald, pokefirered, pokeemerald-expansion or Heart & Soul).
4. Make your edits. Sprites, maps and game data all end up as changes to the source files.
5. Open the Build ROM here tab and start the build. The first time, the app downloads the compiler and a ready-made build of the matching game, then only compiles what you changed.
6. When it finishes you get a ROM. Save it, or open it straight in the playtester.
7. You can also export the edited source as a ZIP from the same screen to keep or share.

- The first build needs internet for the compiler (about 41 MB) and the starter build (up to about 51 MB). After that it works offline.
- Only the compiler and starter builds are downloaded, and only from the published page. Nothing else goes out.

## Why the first build is quick, and what to do if it is not
<a id="starter"></a>

A full build of a decomp project from nothing can take hours on a phone. The starter build is how I avoid that.

**Why it works this way.** A starter is a finished build of the same game. Studio compares your files to it and only recompiles what is different. Change one sprite and it rebuilds a handful of files instead of thousands.

1. Start the build and watch the status line. You should see "Starting from the … build" with a match percentage near 100%.
2. If the starter cannot be downloaded or is damaged, the build stops with a message saying so. That is on purpose.
3. Check your connection and try again.
4. Only choose Build from scratch if you really want a full compile and can leave the device plugged in for a long time.

- Before 4.74.3 a missing starter quietly turned into a full build. If you saw a build running for twenty minutes or more on a one sprite change, that was probably why.
- Phone build speed is the part I have least real-world data on. Tell me your device and the time it took.

## Update the app and keep your work safe
<a id="update"></a>

Updating is a normal APK install over the top. Your projects stay where they are.

**Why it works this way.** Projects are stored on the device, not on a server, so there is nothing to sync. That also means a backup is your job.

1. When Studio starts, it quietly checks the latest stable release. Dismiss the update notice to keep working; it will not reappear during that launch. You can still open Projects → Check for updates. Check the installed version and its release date, then review the latest release. Choose Official release to view GitHub or Download update on Android. Android asks for installation permission if needed, then confirms the update. You can also download the APK manually.
2. Before you do anything risky, export your project from the project menu and keep the file somewhere else.
3. If the web editor looks out of date, close and reopen it once so it picks up the new version.

- Clearing app or browser data deletes saved projects.

## Report a bug so I can actually fix it
<a id="bugs"></a>

Most bugs I have fixed lately came from someone telling me exactly what they did.

**Why it works this way.** I can only fix what I can reproduce. The version and the exact steps matter more than a long description.

1. Note your app version (it is on the main screen and in the release name), your device and which ROM or source you used.
2. Write down the steps, and copy any error text exactly.
3. Take a screenshot or a short screen recording.
4. Open an issue on GitHub with all of that.

- Do not post ROMs. Say which game and version you used instead.
