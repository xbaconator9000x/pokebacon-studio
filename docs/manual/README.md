# PokéBacon Studio training manual

A step by step guide to making your own ROM hack with PokéBacon Studio. The same manual is in the app (Help, then Open training manual) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). This file is generated from `dist/manual.js`, so edit that one.

## Contents

- **Part 1. Before you start**
  - [The big picture](#big-picture)
  - [Install, open and find your way around](#setup)
  - [Projects, saving and backups](#projects)
- **Part 2. Build the world**
  - [The Map editor, tool by tool](#map-basics)
  - [Layers, walking rules and collision](#layers-collision)
  - [Stamps, brushes and the asset library](#objects-brushes)
  - [New maps, ROM maps, crop and reference](#new-maps)
  - [Connecting maps, doors and gates](#connections)
  - [Generators: towns, interiors and whole regions](#generators)
  - [Big ROMs: your map working set](#working-set)
  - [World map and Town Map](#world-map)
- **Part 3. Make it a game**
  - [Events, NPCs and dialogue](#events)
  - [Game maker](#game-maker)
  - [Story workspace and quests](#story-flow)
  - [Interface designer and Bag](#interface)
- **Part 4. Pokémon, data and art**
  - [Game data](#game-data)
  - [Wild Pokémon](#wild)
  - [Pokémon, moves and trainers](#pokemon-moves)
  - [Making a new Pokémon or form](#new-pokemon)
  - [Sprite maker](#sprites)
  - [Music](#music)
- **Part 5. Source, playtest and export**
  - [Source projects and building on the phone](#source-build)
  - [Yellow Heart & Soul: import source and change Oak’s intro Pokémon](#yellow-intro)
  - [Yellow Heart & Soul: change a Pokémon’s cry](#yellow-cry)
  - [Yellow Heart & Soul: extend the tall grass by one tile](#yellow-grass)
  - [Yellow Heart & Soul: catching demonstration (first prototype)](#yellow-catch)
  - [Playtesting](#playtest)
  - [Exporting your ROM](#export)
- **Part 6. When things go wrong, and one full walkthrough**
  - [Troubleshooting](#troubleshoot)
  - [Walkthrough: your first hack in an afternoon](#walkthrough)
  - [Glossary](#glossary)

# Part 1. Before you start

## The big picture
<a id="big-picture"></a>

PokéBacon Studio is a ROM hack editor that runs on your phone. You open a game you own, change it, and export a separate playable ROM. This chapter explains the pieces so the rest of the manual makes sense.


### Three things people mix up

A ROM is the finished game file (.gba). Editing a ROM changes the game as it is. A source project is the folder of code and art the game was built from (a decomp such as pokefirered, pokeemerald or Heart & Soul). A Studio project is your own work in progress inside the app: maps, connections, events, notes.

Your original ROM is never changed. Studio reads it, keeps your edits in a project, and only writes a new file when you export.


### The road from idea to hack

1. Make or open a project, and open your base ROM (or import a source project).
2. Build the world in the Map editor: maps, connections, doors, interiors.
3. Fill it in: NPCs, dialogue, scenes, quests, shops, items.
4. Change the game data: Pokémon, moves, trainers, wild encounters.
5. Make the art and the music: sprites, then tracks.
6. Playtest in the built-in emulator.
7. Export a ROM (or build from source), then test it again in your own emulator.

### What I can and cannot promise

Native features switch on only after Studio has checked the tables and pointers in your ROM. If it cannot be sure, it says so rather than guessing. New battle mechanics, arbitrary script code and unknown save layouts need a compatible source adapter.

Parity with HexManiac Advance is the long term goal. It is not claimed yet. Where a feature has not been verified from edit to export to in-game, I say so.


> Use a clean copy of your ROM as the base. Keep it somewhere safe.
>
> Export a project backup before every big change.

## Install, open and find your way around
<a id="setup"></a>

The Android app and the web editor are the same editor. The app works offline once installed. To check updates, open Projects → Check for updates. It shows your installed version and release date, and lets you open the GitHub release or choose a verified APK update; Android asks for confirmation.


### Install and open Studio

1. Android: download the APK from the latest release on GitHub, open it and allow installs from your browser when Android asks. Web: open the published editor link from the README.
2. Open the app. Tap the workspace button at the top (it shows the name of where you are, such as "Map editor").

![Workspace tour](../../dist/manual-img/workspace-tour.gif)
*A quick tour: map editor, hub, Pokémon and sprites, Game maker, Story, Interface designer, Engine and source, build and export.*


### Find the tools you need

3. The hub lists everything. Under World: Map editor and Story. Under Pokémon & items: Pokémon & sprites and Game data. Under Rules & interface: Game maker, Interface designer and Bag. Then Engine & source and Playtest.
4. The top row of the hub has Open GBA ROM, New project and Import project. Export is the green button at the top right of every screen.
5. The three-line menu at the top right opens Projects: saved projects, import, rename, Build a region, Import Cartographer region, World map, ROM dialogue, Menu text, Game rules, Animated tiles, Asset usage, Help and Credits.

![The workspace hub](../../dist/manual-img/workspace-hub.png)
*The hub. Everything starts here: open a ROM, switch workspace, export.*

![The map editor](../../dist/manual-img/map-editor.png)
*The Map editor with the tool column on the left and panels along the bottom.*


> Help, then Open tutorials, gives short guides inside the app. Open the training manual and choose Print full manual / PDF to print all chapters.
>
> Back up exported projects before clearing app or browser data. Saves are on the device, not in a cloud account.

## Projects, saving and backups
<a id="projects"></a>

Studio autosaves your project on the device. A backup is a file you keep yourself.


### Name and manage your project

1. Open the three-line menu to see Projects. The top card shows your map count, connections and imported images.
2. New blank project starts clean. Your old one stays under Open a saved project.
3. Rename project changes the name only.

![The Projects menu](../../dist/manual-img/projects-menu.png)
*The Projects menu.*


### Keep an editable backup

4. Export, then Editable project (.pokebacon.json) saves a backup you can reopen on any device.
5. Import a project reads one of those files back in.
6. Share pack exports a pack for showing someone the changes you want.


> If you used the older separate Studio app, use Bring projects from the older app. It explains how to export from the old one and import here.
>
> After reopening a backup, open the matching source ROM again before exporting a ROM.

# Part 2. Build the world

## The Map editor, tool by tool
<a id="map-basics"></a>

This is where you will spend most of your time.


### The tool column

1. Paint draws tiles from the source tileset onto the active layer.
2. Stamp places whole objects (houses, trees, furniture, buildings) instead of single tiles.
3. Select picks objects. Then Edit object, or Footprint to set which cells block walking or let the player walk behind.
4. Events places NPCs, triggers and other pins.
5. Connections links maps together.
6. More holds the rest, including customising the toolbar order.
![Map editor](../../dist/manual-img/map-editor.png)
*Tools down the left, layer and zoom controls at the bottom.*

![Drawing and stamping](../../dist/manual-img/map-workspace.gif)
*Painting paths and placing whole objects.*


### The bottom panels

1. Tiles has three tabs. Objects lists everything you can stamp (search, filter by pack, favourites, recent). Brushes groups paths, textures, trees, walls and ledges. Source tiles is the raw tileset.
2. Maps lists your maps, with New map, Generate region and Open a GBA ROM. Unload maps removes finished maps from the project.
3. Layers shows Overhead, Objects, Details and Ground. Untick one to hide it while you work. Exports include every layer.
4. Connections lists links between maps (see the Connections chapter).
![Tiles panel](../../dist/manual-img/tiles-panel.png)
*Tiles: Objects, Brushes and Source tiles.*


### Everyday controls

1. Two fingers pan and pinch to zoom. The minus, plus and fit buttons are in the canvas corner.
2. Undo and redo are at the top. Every edit is one undoable step.
3. Grid and Events toggles are under the three dots menu at the top of the map, along with Map settings, Trace reference, Map notes, Crop / resize and Help.
4. On a keyboard: B paint, E erase, V move, I pick, G fill, N pin, Ctrl Z undo, Ctrl Shift Z redo, Ctrl S export project.

> Paint the ground first, then use the other layers for details, objects and overhead pieces.
>
> Objects use transparent cutouts. That is why a house looks right on any ground.

## Layers, walking rules and collision
<a id="layers-collision"></a>

Looking right and behaving right are separate. A tree can look fine and still let you walk through it.


### Separate the artwork from the walking rules

1. Ground, Details, Objects and Overhead each take painted tiles. Overhead draws over the player, which is how you walk behind roofs and treetops.
2. Stamped objects get sensible movement defaults. Water, trees, buildings and props block as you would expect. Ledges are one-way.
3. To change it, use the walking rule options: Walkable, Blocked, Walk behind and Water. Use Collision to paint, fill or inspect native collision, height and behaviour.
4. For one object, choose Select, tap it, then Footprint. Mark each cell blocked, walk behind or walkable.
5. If you opened an older project, reopen the matching source ROM so the native layers appear.

![Layers panel](../../dist/manual-img/layers-panel.png)
*Layers and visibility.*


> Imported ROM maps keep their own layers and movement data. If a layout cannot be decoded safely, Studio shows it as a planning map instead of flattening it.
>
> Check collision with the playtester before exporting.

## Stamps, brushes and the asset library
<a id="objects-brushes"></a>

Stamps and brushes are how you build quickly without losing control.


### Place and make objects

1. Open Stamp. Browse Objects by pack or category. Search by name. Star your favourites.
2. Tap an object, then tap the map to place it. Place it again for more.
3. To make your own: Create / import in the Objects list, or save a piece from the map. Your library carries across projects. Export it to move devices.

![Placing whole objects](../../dist/manual-img/asset-library.gif)
*Buildings, a laboratory and trees stamped in one go.*


### Paint with brushes

4. Open Tiles, then Brushes for paths, textures, trees, walls and fences, and jump ledges. Drag to draw. The brush handles matching edges and corners.
5. The building brush paints rows of solid background buildings for dense city blocks. Use normal stamps for buildings with working doors.
6. ROM objects lists objects found in your ROM. Reconstruct map objects finds exact matches to known templates and lets you review and group them without changing the map.

![Brushes](../../dist/manual-img/brush-tools.gif)
*Path corners and a junction, with undo and redo.*


> You can always edit single tiles after a brush.
>
> Objects tied to events or scripts stay fixed when reconstructing.

## New maps, ROM maps, crop and reference
<a id="new-maps"></a>

Four ways to get a map to work on.

1. New map: Maps panel, then New map. Set the size and name. It can link a preselected inside arrival to an outdoor tile you tap.
2. ROM maps: Open a GBA ROM, then import maps with their own artwork, links and optional event pins. They stay editable.
3. Crop or grow: three dots menu, then Crop / resize, or Map settings, then Drag crop / resize. Drag edges or corners, drag inside to reposition. Apply previews what leaves the map. Undo restores it.
4. Trace reference: three dots menu, then Trace reference. Overlay an image and draw over it.
5. Map notes: a scratch pad for each map.

> Move protected exits and native events before cropping if they would fall outside.

## Connecting maps, doors and gates
<a id="connections"></a>

Maps are not a game until you can walk between them.


### Connect maps and tiles

1. Open the Connections view. Your maps appear as cards. Drag to arrange them.
2. Link two tiles: choose Link two tiles, pick the departure tile, the destination map and the exact arrival tile. Confirm the marked tile.
3. Continuous map edge makes two outdoor maps scroll into each other. Edges must match in width.
4. To change one later, tap the connection and move either end with Move, or tap a pin.

![Connections](../../dist/manual-img/connections-panel.png)
*Link map tiles, continuous map edges and the connection list.*


### Doors and gates

5. Doors: building entrances follow the building. Link a door to an interior from the building options, and set the arrival point.
6. Gates: place an opening gate, choose existing artwork or make your own (horizontal or vertical).

![Gates](../../dist/manual-img/gates.jpg)
*Opening gates and customisation.*


> Compass marks show continuous edges. An arrow mark is a two-way portal. OUT and IN mark one-way portals.
>
> Use the project check before export to find broken links.

## Generators: towns, interiors and whole regions
<a id="generators"></a>

A generated layout is a starting point. You can edit all of it.


### Town and interior generator

1. Pick a village, town or city and a biome.
2. Choose buildings and exits. Include Pokémon Centres, marts, gyms or a department store if you want them.
3. Change the seed and generate again until it looks right.
4. Turn on interiors to create and link them.
5. Check it, then add it. Edit freely afterwards.
![Town generator](../../dist/manual-img/town-tools.gif)
*Generating a coastal city and its interiors.*


### Region builder

1. Menu, then Projects, then Build a region. No ROM is needed to plan.
2. Choose 6 to 20 outdoor maps and 2 to 6 settlements. Keep at least two routes.
3. Pick woodland, countryside or both, and village or town layouts.
4. Change the seed for a new layout. The same seed and settings give the same region.
5. Select a location to rename it or change its terrain, then Update location.
6. Adjust connections. A change that would disconnect the region is rejected.
7. Pick terrain and building sources and whether to create interiors.
8. Build & check region, read the results, then Add region. Nothing is added until that last step, and Undo removes it.
![Region route](../../dist/manual-img/region-route.png)
*A generated route.*

![Region settlement](../../dist/manual-img/region-settlement.png)
*A generated settlement.*


### Cartographer import

1. Generate a region in Cartographer on a computer.
2. Projects, then Import Cartographer region, and choose its project ZIP.
3. Read the review. It lists anything that needs manual conversion.
4. Import. The maps come in as editable GBA maps.

> The region builder does not make encounters, trainers or story. You add those.
>
> Your ROM may not have room for every generated map. Export checks capacity.

## Big ROMs: your map working set
<a id="working-set"></a>

Some games have hundreds of maps. Heart & Soul has 981. A phone cannot keep all of them open and editable at once, so a project holds up to 300 maps and you choose which ones. The rest stay exactly as they are in your ROM.

**Why it works this way.** Every edit and autosave works on the whole project. I measured it: 300 maps from Heart & Soul is about 77 MB of project data. All 981 would be about 241 MB, which a phone cannot undo and redo comfortably.


### Import the maps you need

1. Open your ROM and open the map list (Maps panel, then Browse loaded ROM).
2. Pick the maps for the area you are working on. Select linked maps grabs the ones connected to the map you have highlighted.
3. If you choose more than the limit, the screen tells you and the import button stays off until you are under it.
4. To add more later, untick Import into a new project and import again. The new maps join your project and your edits stay.


### Unload finished areas

5. When you finish an area, open the Maps panel and choose Unload maps. Tick the ones you are done with and unload them.
6. Export as normal. Maps you never loaded, and maps you unloaded, stay as they were in the ROM.

![Unload maps](../../dist/manual-img/unload-maps.png)
*Unload maps takes finished maps out of the project.*


> Unloading throws away that map's edits in this project, so export first if you want to keep them in a ROM.
>
> Doors and route links between two maps reconnect when both are loaded.
>
> Source projects keep maps as files, so this limit matters less there.

## World map and Town Map
<a id="world-map"></a>

The World map arranges your maps visually and edits supported Town Map artwork and location bounds.

1. Projects, then World map. A ROM must be open.
2. Arrange locations, edit the artwork and bounds, and save the picture if you want one.
3. Regional dex, Menu text, Game rules, Animated tiles and Asset usage live in the same menu and appear when your ROM exposes the matching table.

> The region builder diagram is a layout preview. It is not the in-game Town Map.

# Part 3. Make it a game

## Events, NPCs and dialogue
<a id="events"></a>

Events are what make a map alive: people to talk to, things to trigger, shops, puzzles.


### Add an event and its behaviour

1. In the Map editor, choose Events and tap the map to place a pin.
2. Choose what it is: an NPC, a trigger, a sign, a shop, an interactive object. Start from a preset if one fits.
3. Write the dialogue. Add movement paths if the NPC walks.
4. Add conditions using flags and counters so the event only happens at the right time, or only once.
5. Preview it in the playtester.

![Event tools](../../dist/manual-img/script-tools.gif)
*Visual scenes, quest templates and the event editor.*


### Import or share an authored event as JSON

Portable JSON imports editable event data rather than raw native scripts. Linked art and other project references are not bundled. Native choice, reward and saved progress were verified on the exact reviewed US FireRed 1.0, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2 ROMs; compatibility is checked separately for each target.

1. Open the target map, then Events → Manage / import JSON → Import event JSON. Choose a version 1 PokéBacon event JSON file.
2. Confirm the destination map and coordinates, review the actions and named progress flags, then Add new event. Existing events are not replaced.
3. Find the added event in Events & triggers and choose Export JSON to share or reuse it. Save an editable project too.
4. Compile a separate playable ROM, read the compatibility review, and test the event in your emulator. Numeric species, item and trainer IDs must match the target game.

> Turn Events on in the three dots menu to see outlines.
>
> Dialogue in the ROM can be changed from Projects, then ROM dialogue.

## Game maker
<a id="game-maker"></a>

Game maker holds the reusable definitions that your maps link to. NPC Workshop lets you create an ordinary NPC or trainer, reuse the head/body creator, configure conditional teams and place the character on the current map. Tile Workshop lets you draw or import tiles, props and animated sheets, then add a frame or sheet to your map library. Native export still checks the source profile.


### Open the Game maker

1. Open Game maker from the hub.
2. Overview shows how many scenes, characters, items and music tracks you have.
3. Scenes: build action sequences. State: flags and counters.
4. NPCs and Dialogue: define people and what they say.

![Game maker](../../dist/manual-img/game-maker.png)
*Game maker overview.*


### Configure your game rules

5. Items: make your own. Music: the tracks your project uses.
6. Abilities and HM rules: change how each HM is unlocked (badges, items, possession, events or quest progress), and set persistent cleared obstacles.
7. Options and Opening configure game options and the opening.
8. Check runs the project check. Engine & source shows what the opened engine supports.


> Everything works on project drafts. Linking a definition to a map or scene is a separate step.

## Story workspace and quests
<a id="story-flow"></a>

Story is a board for the shape of your game.


### Create and link your story cards

1. Open Story from the hub and choose Add card.
2. Link a card to a real map or scene.
3. Connect two cards. A connection can optionally enforce a saved prerequisite.
4. Import the scenes you already have with the import option if the board is empty.
5. Use quest templates in Events to create stages and prerequisites quickly.

![Story](../../dist/manual-img/story.png)
*Story cards linked to real maps and scenes.*


> Quest progress needs space reserved in the save. The expanded FireRed pack reserves its own.

## Interface designer and Bag
<a id="interface"></a>

Change how menus and boxes look.


### Design screens and menus

1. Open Interface designer and pick a screen from the list at the top. Dialogue is the first one.
2. Select a window and edit its position and style. Undo and redo are at the top.
3. Open Bag for the screen and pocket pictures.
4. In Interface designer → More → Menu Studio, choose a menu and load an exact local donor ROM or screenshot. Switch between reference and layout overlay, edit elements and palette banks, and export portable layout JSON. Only labelled native actions change the ROM. On exact FireRed, LeafGreen and Emerald, battle/party templates and field menu horizontal position are verified. Exact Emerald also supports Summary, Hoenn Dex and male/female Bag colours; other layouts stay drafts.

![Interface designer](../../dist/manual-img/interface-designer.png)
*Editing a dialogue window.*


> Only layouts Studio recognises can be edited here.

# Part 4. Pokémon, data and art

## Game data
<a id="game-data"></a>

Game data reads the tables in your ROM: Pokémon, moves, items, trainers, encounters and more.


### Load your game data and make changes

1. Open Game data, then Choose GBA ROM and pick the ROM the project uses.
2. Tabs run along the top: Overview, Pokémon, Moves, Items, Trainers, Wild Pokémon, and, where the ROM supports them, Abilities, Regional dex, Engine settings and Sprites.
3. Overview shows what Studio recognised, such as how many Pokémon, moves and trainers.
4. Change things and save. Nothing is written to a ROM until you export.

![Game data before a ROM is open](../../dist/manual-img/game-data-open-rom.png)
*Game data needs a ROM. Choose GBA ROM first.*


> If a tab is missing, your ROM layout is not recognised for it yet. Heart & Soul builds are recognised for Pokémon, moves, trainers and wild encounters.
>
> Abilities, base experience, EV yield, held items and growth rate are not editable on Heart & Soul yet.

## Wild Pokémon
<a id="wild"></a>

Choose which Pokémon appear where, at what level and, on reviewed engines, how often each slot is selected.

1. Open your original ROM. Choose Encounters from the workspace hub, Game data → Wild Pokémon, or Encounters for this map on a linked map. Pick a map, variant and method.
2. Set encounter frequency, species, minimum level and maximum level. Encounter frequency is separate from the relative chance of each slot.
3. Exact stock US FireRed 1.0 and Emerald 1.0 support Chance % for uniquely identified existing tables. Each method must total 100; fishing requires 100 each for Old Rod (slots 1–2), Good Rod (3–5) and Super Rod (6–10). Reset native percentages restores the source odds.
4. Reuse a normal ROM table using Copy / paste encounter table. Copy current table to text and Paste table into fields keep the destination percentages unchanged.
5. For a portable table, expand Weighted encounter package (JSON). Copy table to JSON or Download JSON, then paste JSON or Open package file in a matching destination table. Also replace destination percentages is off by default and only available where supported. Tick it to include weights, choose Apply package to local fields, review and Save encounters. Export a separate ROM and test.
6. For reviewed Emerald Expansion source, open Engine & source → Wild encounters or Encounters → Source. Choose the map or variant and method. Edit available fields, Queue encounter table, then use Review & build to export the changed source ZIP. Build and test it using the compatible toolchain.

> Other compiled ROMs, ambiguous/new tables and source layouts without the complete reviewed runtime retain native slot percentages. A 0% custom slot is excluded from ordinary rolls; lead abilities and special encounters still follow engine rules.
>
> Weighted packages require the exact original ROM or reviewed source profile, matching method/rod groups and compatible species identities. They do not move a map or time variant, and do not convert between ROMs and source.
>
> In source Table actions & advanced settings, Copy an existing matching encounter table keeps destination weights unless you tick Also copy the donor percentages. Weighted encounter package (JSON) is there too. Ordinary Porymap encounter JSON cannot carry custom percentages; the source ZIP carries the policy and runtime instead.

## Pokémon, moves and trainers
<a id="pokemon-moves"></a>

The rest of the data works in the same way: pick it, change it, save.


### A Pokémon

1. Pokémon tab, then pick a species.
2. Edit the base stats and the other fields shown. Breeding and rewards are under their own heading.
3. Level-up moves opens the move list. Add, remove or change the level of a move. Levels run up to 100 and several moves can share a level.
4. Evolutions edits what it evolves into and how.
5. Paint sprite opens the sprite tools.

### Moves

Use Plan extra effects to save up to eight rules in this project. Pick when a rule is checked, what has to be true and what it should do. Move rules up or down to change their order, then Save planned effects. These rules do not run in game and are not included in ROM exports. On verified stock English FireRed, LeafGreen, Ruby, Sapphire and Emerald sources, Built-in battle behaviour is separate: a verified recharge or recoil preset does go into the ROM when you save the move. Stock English FireRed 1.0 and Emerald can also use Flail’s built-in rule: the user’s remaining HP selects one of six base-power bands (20–200). The editor does not add move slots. Animation controls appear only where the opened ROM and move are supported. On Heart & Soul 2.0.6, damaging moves can switch between Physical and Special and toggle Makes contact independently. Modern uses the move category; Classic uses the type. Status moves keep their existing effect.

1. Open Moves and pick the slot you want to edit. Existing learnsets and trainer teams still point to it.
2. Open Start from another move. On classic move tables, Copy move settings takes stats and behaviour; Copy battle behaviour only leaves type, power, accuracy, PP and priority alone. Makes contact can be switched separately. On expanded tables such as Heart & Soul 2.0.6, Copy move settings takes only the editable settings shown. Both keep the slot’s name and animation.
3. Check the fields, then Save move and compile. Test the move in battle. Some charge, recharge, recoil and damage effects depend on the original move ID.

### Import a custom Pokémon or evolution line

A custom held-item alternate form can be selected with its new base in Import Pokémon, then choose the held item and review the If/Then rule. The same native National Dex number is shared. This combination is source-export-only initially. The initial native adapter has a bounded supported subset. It refuses unsupported fields and other source targets rather than silently dropping mechanics. The ordinary mobile browser app-originated ROM passed actual native encounter, capture, evolution, National Dex and save/cold Continue on the reviewed source. Encounter placement was diagnostic using the original engine outbreak controls; no general encounter-editor or physical Android acceptance is claimed.

1. Open Pokémon Workshop → More → New portable Pokémon to create a design with a unique stable species key, or choose Import Pokémon JSON/ZIP. Choose Import into project after reviewing species keys, stats, moves, evolutions, breeding and sprite views. Complete the new or imported design and choose Save Pokémon.
2. Save the editable project and export the portable JSON/ZIP to reuse the designs elsewhere.
3. For reviewed pristine Emerald Expansion 1.17.2 only: open Engine & source → Import source ZIP, attach the exact source ZIP, choose Pokémon, select up to two new species and confirm a fresh game. Choose Review selected Pokémon, then Queue native species after checking the native allocation.
4. Export the reviewed source ZIP or use Build ROM here when the exact compiler pack is present. Test a fresh game. The saved project draft is not an automatic ROM installation.

### Native source battle authoring

These advanced source controls are limited to reviewed Emerald Expansion layouts. On the exact Heart & Soul 2.0.6 source, Ability rules also supports replacing the incoming damage rules for Fluffy, with Fire, Water, Ice, Electric, Ground and contact conditions. This affects every Pokémon with Fluffy. H&S new abilities, switch-in effects and new move authoring are not enabled. Export the source ZIP and run the included build helper with --build to select the original H&S target. Use a copied save. The different ROM editor still keeps unrestricted effect plans as project notes. Existing game IDs are not renumbered; this adapter allocates one new move and one new ability, not an unlimited list. Unsupported source, effects and species remain unavailable.

1. Import matching Emerald Expansion source in Engine & source. Open New move to queue one new stable ID, select a starter and level, and set type, power, accuracy, PP, physical or special and contact. Pick a supported animation.
2. Move effects adds one to three ordered chance-based burn, paralysis, poison, confusion or flinch effects to eligible attacks. A condition can require the target to have raised stats this turn. The New move tab supports those same ordered rows.
3. In Ability maker, create a recipe, then queue it under Engine & source, Ability rules. Use supported incoming damage conditions or switch-in rain for a new primary ability on one checked starter.
4. Held-item forms has legacy paired rules and a generalized editor. Choose an exact Pokémon or form, a native evolutionary line, or all Pokémon; then choose a native item, reviewed Snag or complete project hold-only item, and up to four ordered effects. First matching rule wins. The reviewed source adapter accepts type effects and constrained exact-species temporary substitution. Removing the item restores native behavior. Generalized rules require reviewed external compilation; unsupported selections are saved as drafts and cannot be exported.
5. Save the project, review the queued changes, export the source ZIP and rebuild. Open the new ROM separately. Always use a copied save or new test save first.

### Native engine settings

Verified original US layouts for National Mode and Safari steps: FireRed 1.0/1.1, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2. Fishing is only available on the checked three Hoenn layouts. No arbitrary hacks or revisions are presumed compatible.

1. Open Game workshop → Engine settings from Overview (or More). Search by a plain name such as Safari, shiny, badges or IV. Expand a verified setting to edit it; unavailable settings explain the compatible-ROM/source requirement.
2. Switch National Pokédex from the start Off or On for a new game. The Pokédex is still handed out at the normal story event.
3. Set Safari Zone step limit between 1 and 65,535 for new visits, and on supported Hoenn ROMs choose On for Good Rod or Super Rod fishing.
4. On the five reviewed stock games, the native Summary controls can enable an A-button IV/EV viewer and optional red/blue nature-stat highlights. Neither changes Pokémon data. Save the individual setting, compile a separate ROM, and test. Reopen the exported ROM to inspect the value or restore the original settings.

### Animations and abilities

On verified stock ROMs, Scratch can borrow Thunderbolt’s animation or adjust its original impact strength. Stock US Emerald and FireRed 1.0 also let you edit its original Impact steps and Frames between shifts. You are changing an existing animation, not drawing a new one.

On original US Emerald and FireRed 1.0, Scratch and Tackle have a Preview animation button beside the picker. On original US LeafGreen, Ruby and Sapphire 1.0, Scratch can preview its own animation or Thunderbolt. It plays the current selection in an isolated demo battle before you save. The first preview prepares the battle; Stop cancels it. The preview only shows the animation, not changes to damage or effects. With original US Emerald or FireRed 1.0 open, the Sprite workshop also has Move animation timing in the sprite group menu. Use it to see Scratch’s impact steps and spacing, preview without saving, then save just the timing. This does not edit animation artwork or other moves.

Ability Studio saves reusable rule recipes in the project. Only the recognised Shattered profile can compile the supported rules into the ROM. The Fire/Water and contact combinations have compiler and host-runtime verification, not an emulator battle test.


### Trainers

1. Trainers tab, then pick a trainer.
2. Edit the party: species, level and moves.
3. New trainer parties use the move list from the species when custom moves are off.

> Lists that must stay sorted are kept sorted when you save.
>
> Edit one thing, export, and test before you do a hundred more.

## Making a new Pokémon or form
<a id="new-pokemon"></a>

A sprite group is a reusable set of artwork for one Pokémon, character or object. Saving a group does not automatically add a species to a game. Decide which of the following you are trying to do before you start.

**Why it works this way.** Replacing an existing sprite, adding a form with a shared Pokédex entry, and adding a new species with its own entry are different jobs. The available native paths depend on the game and version.


### Replace artwork or place an NPC

1. Open a compatible ROM. In Sprite workshop, select the existing ROM Pokémon, trainer portrait or overworld person you want to edit. Edit the image and save the changes to the project. This replaces artwork, not the species or character ID.
2. For reusable NPC artwork, create a Character group and draw or import the walking poses. Choose Save group to project. On the intended map, open Events, choose Add a character, select the custom appearance and Use this NPC, then save the event. Review the native placement and sprite checks.
3. For supported binary edits, choose Export → Save playable ROM → Compile & review, then save and test the separate .gba. For a reviewed source graphics replacement, use Engine & source → Sprites, select the source graphics file, matching group, view and palette variant, then Bind file. Export the source ZIP and rebuild.
![Pokémon and sprites](../../dist/manual-img/pokemon-sprites.png)
*Create a Pokémon group with its sprites and data.*


### Add a native form to a supported ROM

This path uses a spare native species slot but shares its parent’s National Pokédex number and seen/caught flags. It is not a separate new Pokédex entry. Native form installation is verified for the reviewed Heart & Soul 2.0.6 and Team Rocket Edition 3.04 binaries. Other revisions are not assumed compatible.

1. Open Pokémon Workshop and choose New sprite group (or More → Use a ROM Pokémon as template), or open the Pokémon design from your existing custom Pokémon sprite group. Set its parent or template, types, stats, abilities, moves and evolutions.
2. Open Sprite workshop and finish the front, back, menu icon and walking sprites, with compatible normal and shiny palettes. Save the artwork and choose Save Pokémon in the design editor.
3. Choose Add native form to ROM export. Review the available native species slot and the shared Pokédex entry, then choose Add to ROM export. If there is no verified unused slot or the button is unavailable, this path is not supported for the open ROM.
4. To make it obtainable, choose Place a gift of this form, select a suitable map tile and save the event. Choose Export → Save playable ROM → Compile & review and test the exported ROM in an emulator. Check the gift, summary, party icon and battle.

### Create a completely new species with its own Pokédex entry

Use the guided Pokémon Workshop, or register an existing ordinary sprite group as a portable species. Registration is explicit, not automatic. The independent native installer currently supports up to two complete new Pokémon on the exact reviewed pristine Emerald Expansion 1.17.2 source, not arbitrary compiled ROMs.

1. Open Pokémon Workshop → Create Pokémon (guided). Enter the name and a unique stable species key such as myregion:creature, then create the design. Alternatively, open an existing ordinary sprite group in Pokémon Workshop and use More → Register as portable Pokémon, or import a Pokémon JSON/ZIP.
2. Work through Sprites, Identity & stats, Evolution & forms, EVs & item drops, Learnsets, Breeding & Pokédex, and Review & install. Use the shared Sprite Workshop for required normal/shiny artwork; resolve missing fields or external species references. Keep a project backup or export the portable species JSON/ZIP for reuse.
3. Open Engine & source and choose Import source ZIP (under More if a source is already open). Attach the exact pristine Emerald Expansion 1.17.2 source archive, not a .gba file. Open Pokémon, select up to two complete new designs, and tick the confirmation that you will start a new save.
4. Choose Review selected Pokémon, check the new native species IDs and National Dex numbers, then choose Queue native species. In the build tab, use Export source ZIP or Build ROM here if the exact compiler pack and selections are supported. Some custom abilities and held-item alternates require an external source build.
5. The default source encounter locations are unchanged. Place the new species using matching source tools after export, rebuild as needed and test the ROM with a fresh save. Check that you can obtain the Pokémon, use it in battle and see its own Pokédex entry. For an evolution line, test evolution and save/Continue too.

> Artwork, portable designs and native installation are separate steps. A successful JSON import is not proof of native compatibility. The compiler refuses unsupported targets or fields rather than silently losing data.
>
> In-game proof of an edited Fakemon on Heart & Soul (battle, party icon, follower) is still being tested. The reviewed Emerald Expansion source has passed native diagnostic encounter, capture, evolution, National Dex, save and cold Continue. Those tests do not certify every base ROM or physical Android device.

## Sprite maker
<a id="sprites"></a>

Pixel art tools with the palette rules built in.


### Open and import sprite artwork

1. Open Sprite Workshop from the hub. Pokémon, NPC and Tile Workshops reuse its artwork tools.
2. Open a compatible ROM to use its sprites as a template, or start from a blank canvas.
3. Browse Sprite library for original Studio templates and supported artwork from your own GBA games. Trainer portraits are portrait-only. Imports stay local and do not change the project ROM. Draw, fill, add highlights and shadows. Undo a pixel edit.
4. When importing art into a custom group, keep the existing palette or extract a new one for the selected view and normal or shiny variant only. An overworld import does not recolour the portrait or battle sprite. Frames within the same overworld variant share their palette.

![Sprite maker](../../dist/manual-img/sprite-maker.gif)
*Drawing, filling, recolouring and undoing.*


### Edit and save the full sprite group

5. Switch between front, back, menu and walking sprites. For supported nine-pose overworld groups, choose Sheet to draw on all nine poses on one canvas, or Single frame to work up close. Ghost previous shows the preceding pose without changing the art.
6. Select pixels by dragging a box, then drag inside the box to move them. In Tools, Copy or Cut, choose Paste and tap or drag where the pixels should go. Paste as layer creates a separate drawing layer. Transparent copied pixels preserve artwork underneath. Undo reverses an edit; exported sprites flatten visible layers.
7. Choose Save group to project for reusable artwork, or save edits to the verified ROM slot you are editing. Then use the correct assignment and export route in Making a new Pokémon or form. Saving custom art alone does not add an in-game character or species.


### Player throwing animations

The original native sequence isn’t the same as a Pokémon back sprite or NPC walking sprite. Checked US originals: FireRed 1.0/1.1, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2. Unsupported custom layouts and new animation IDs are not enabled.

1. Choose a throwing slot and the pose you want to work on. Frame count and timing stay as they are in the game.
2. Under Trace or Throwing pose template, pick a compatible reference and set ghost opacity. The guide never exports. You can blank a frame to trace it, copy a single pose, or confirm replacing the whole sequence with the reference and its palette.
3. Choose Animate to preview the native timing. Save the project and export a separate ROM, then test a send-out in the game.

### Build a personal sprite library

Coverage depends on the game’s tables. Sprite workshop can also browse verified trainer portraits. Select Trainer portraits under Type and choose a result to make an editable portrait. Portraits are separate from walking sprites and do not appear in Choose NPC appearance. If you imported a game before this option was added, add the same GBA file again to refresh its artwork. Copies are not automatically installed into another ROM.

1. Open Sprite library from Sprite workshop or Choose NPC appearance.
2. Choose Add GBA games and select one or more compatible, unzipped .gba files. Each game is scanned locally. The app keeps verified sprite art, not the input ROM.
3. Filter by game and type, then search by sprite name, game name or #number. Choose a result to copy it without changing the game you have open.
4. Select an imported game and open Manage selected game to give it a clearer library name or remove it. Same-name games stay separate. Copies already saved in projects are kept.

> The palette limit is a GBA limit, not a Studio one. Keep to the colours the sprite is allowed.
>
> To import a whole overworld sheet, use a custom Character group and choose File, then Import / resize picture. A strip of nine 16 × 32 poses is 144 × 32. Check the order in the preview before replacing the nine frames. Existing ROM NPC slots still take one frame at a time.

## Music
<a id="music"></a>

Import it, write it, or generate it and then edit it.


### Open the music workspace and edit a track

1. Open Game maker, then the Music tab, for the music tools.
2. Import MIDI or a compatible ROM track. Choose the track you actually want.
3. Edit notes, instruments, tempo, key and scale in the note editor.
4. Select an A to B motif visually, then set how closely a new track follows it, how often it appears and which sections use it.

![Music workspace](../../dist/manual-img/music-workspace.gif)
*Music library and Quick Track generator.*


### Preview and keep your track

5. Quick Track: pick a vibe (route, forest, cave, town, ocean, gym, battle, villain and more) and make a track with an intro, main theme and bridge. Change the seed for another.
6. Composer modes: Hybrid (recommended), Melody, or Phrase (instant). All run offline.
7. Preview with playback and the stop button. Keep the one you like.


> Studio fits the result to GBA timing and voice limits.
>
> Try the demo player on the published page to hear what Hybrid makes.

# Part 5. Source, playtest and export

## Source projects and building on the phone
<a id="source-build"></a>

Use this route for big hacks, or when you want everything kept in the files the project already uses.


### Attach a source project

1. Open Engine & source.
2. Choose Import ZIP (or Import folder). For Heart & Soul the ZIP is https://github.com/PokemonHnS-Development/pokemonhns/archive/refs/heads/main.zip
3. Studio identifies the project: pokeemerald, pokefirered, pokeemerald-expansion or Heart & Soul.

![Engine and source, empty](../../dist/manual-img/engine-source.png)
*Before you load anything: Import ZIP, Import folder or Open GBA ROM.*

![Engine and source, loaded](../../dist/manual-img/engine-source-loaded.png)
*After importing a source project. The tabs are Features, Sprites, Music and Review & build.*


### Adjust the source features and sprites

4. Make your edits.
5. Check the tabs: Features (switches), Sprites (replace source art), Music (replace a source song) and Review & build (what will change). Then choose Build ROM here and start the build. The first build downloads the compiler (about 41 MB) and a ready-made build of the matching game (up to about 51 MB). After that it works offline.

![Features tab](../../dist/manual-img/src-features.png)
*Features: switches and settings the project exposes.*

![Sprites tab](../../dist/manual-img/src-sprites.png)
*Sprites: replace source art.*


### Review your edits and start the build

6. Watch the status line for "Starting from the … build" and a match near 100%. Only your changes are compiled.

![Music tab](../../dist/manual-img/src-music.png)
*Music: replace a source song with a Music Studio track.*

![Review and build](../../dist/manual-img/src-review-build.png)
*Review & build: what will change, and Export source project ZIP.*


### Save the compiled game or edited source

7. When it finishes, save the ROM or open it in the playtester.
8. Export source project ZIP keeps the edited source.

![Build ROM here](../../dist/manual-img/build-rom-here.png)
*Build ROM here compiles on the device.*

![Tour](../../dist/manual-img/workspace-tour.gif)
*A quick tour of the workspaces.*


> On compatible pokefirered source, Features → Starting options can start new games in National Mode, enable direct-use held trade items, add a Link Cable or turn on a one-hour gameplay clock for Eevee’s day/night evolutions. Rebuild to apply. The clock does not change lighting, use phone time or add timed encounters.
>
> If the starter cannot be loaded, the build stops and tells you. Choose Build from scratch only if you want a full compile. It can take hours on a phone.
>
> The Android app can only download the compiler and starter builds, and only from the published page.
>
> Create expanded FireRed ROM (same screen) makes a separate ROM from a clean FireRed USA 1.0 with the Expanded FireRed pack. Start a new game for its save layout.

## Yellow Heart & Soul: import source and change Oak’s intro Pokémon
<a id="yellow-intro"></a>

I’m using Yellow Heart & Soul as a real example of how to develop a ROM hack in Studio. It’s a combined FireRed and Heart & Soul source project, so the first thing I want to do is attach that source, and then replace the Pokémon that Oak releases during the introduction.

**Why it works this way.** A source project is different to a normal .gba. Studio queues the changes you make and can export a new source ZIP, so you still have the original source if anything goes wrong. These controls are only available for reviewed source projects.


### Getting started with source

1. Open Workspaces, choose New project, enter a name and tap Create project. Your old project stays in Saved projects.

![Start a project](../../dist/manual-img/yellow-01-new-project.png)
*Give your hack its own project.*


### Attach the source project

2. Tap the workspace button and scroll down to Engine & source. Choose Import ZIP and select your source project ZIP. The Import project option on the main screen is for .pokebacon.json backups, not source ZIPs. You don’t need to extract the source by hand.
3. Wait for the file count to appear at the bottom of Features. In this example I have 37,186 source files.

![Engine & source in Workspaces](../../dist/manual-img/yellow-02-source-workspace.png)
*Scroll down to Engine & source.*

![Attach a source ZIP](../../dist/manual-img/yellow-03-import-source.png)
*Import ZIP attaches the game source, not a finished ROM.*


### Change Nidoran to Pikachu

4. Look for Intro Pokémon under Features. Choose a Pokémon from the dropdown. I’m changing Nidoran to Pikachu. This is the Pokémon Oak releases in the opening, not the Pokémon you receive as your starter later. It uses the selected Pokémon’s native cry.

![Intro Pokémon before the edit](../../dist/manual-img/yellow-04-intro-before.png)
*Yellow Heart & Soul originally has female Nidoran in the FireRed-style introduction.*

![Intro Pokémon changed to Pikachu](../../dist/manual-img/yellow-05-intro-pikachu.png)
*Pikachu is now selected. This is a source edit, not a starter change.*


### Save, export and check it

5. Tap Review & build. For this change it should show one file: src/oak_speech.c. Choose Export source project ZIP to keep a copy of your changes, or Back up original source ZIP for the unchanged source.
6. Back up your editable PokéBacon project too. Reopen the project and go back to Engine & source → Features to check that Pikachu is still selected.

![Review the source change](../../dist/manual-img/yellow-06-review.png)
*Review & build shows the one changed file and explains the custom build limitation.*

![Pikachu remains selected](../../dist/manual-img/yellow-07-reopened.png)
*Reopen the project and check the selection is still there.*


> If Intro Pokémon isn’t available, your source or app version may not support that setting. The app won’t guess where to write it.
>
> Yellow Heart & Soul has a custom build target. Studio can import and export this source, but the in-app compiler doesn’t yet support the combined campaign’s custom map and generator tools. Don’t build it as stock Heart & Soul.
>
> I verified the source export and reopened the same project. Only the intended species line changed in this example. That’s not the same as an in-game test. Native compilation, the replacement voice clip and the scripted catch are separate steps.

## Yellow Heart & Soul: change a Pokémon’s cry
<a id="yellow-cry"></a>

Now that Oak releases Pikachu in the introduction, I want it to use the cry from Pokémon Yellow. I’m going to replace the cry itself rather than add a sound effect to that one scene. That way, Pikachu can use the new cry elsewhere as well.

**Why it works this way.** A number of Pokémon and forms can use the same cry slot. You want to check which ones will be affected before making the change. Replacing the sample isn’t the same thing as changing how the engine pitches it in battle.


### Find and listen to the original cry

1. Open your source project, then go to Engine & source → Tools. Search for cry and select Pokémon cries.
2. Search for the Pokémon you want to edit. Select Pikachu · CRY_PIKACHU in this example. Check the source path and the list of forms sharing that cry.

![Find the cry editor](../../dist/manual-img/yellow-01-cry-tools.png)
*Search for cry in the Engine & source tools.*

![Preview the original cry](../../dist/manual-img/yellow-02-cry-original.png)
*Find Pikachu and check which forms share the same cry.*


### Import and adjust the replacement

3. Tap Preview to listen to the original. Choose Import WAV and select a short recording or an audio clip you have permission to use. Studio accepts mono or stereo 8/16-bit PCM WAV files up to 3 seconds, and converts them to mono at 10,512 Hz for this source profile.
4. You can preview the imported clip, trim it, change its gain or pitch, reverse it or normalise its volume. Tap Apply audio edits if you adjust those settings. For this example I’m preserving the original clip without further effects. The imported preview is not saved as a source edit yet.
5. If other forms share that slot, check the list and tick the confirmation to replace the whole shared cry. Tap Queue cry replacement.

![Import the replacement cry](../../dist/manual-img/yellow-03-cry-import.png)
*The waveform is a preview. It hasn’t been queued yet.*

![Confirm a shared cry and queue it](../../dist/manual-img/yellow-04-cry-confirm.png)
*Check the list of Pokémon and forms before replacing the whole slot.*


### Review, export and reopen

6. Open Review & build. In this example the file I’m changing is sound/direct_sound_samples/cries/pikachu.wav. The earlier intro Pokémon change should still be listed too. Export source project ZIP, and keep an editable project backup.
7. Reopen the project, find Pikachu again and check that it says Replacement queued. On a supported build, rebuild and test the cry in the game.

![Review the source edits](../../dist/manual-img/yellow-06-cry-review.png)
*The cry WAV and the introduction species change are listed separately.*

![Check the queued replacement](../../dist/manual-img/yellow-07-cry-reopened.png)
*The replacement is still there when the project is reopened.*


> This example uses a reviewed Heart & Soul-derived source project. Compiled ROM cries have a separate workflow.
>
> I verified that Studio exported the intended WAV and kept the earlier intro edit, then reopened the project to check the replacement. The custom Yellow Heart & Soul compiler target isn’t supported in the app yet, so this isn’t an in-game audio test.
>
> If you choose Restore original cry, review that change before you export. The original source ZIP remains available separately.

## Yellow Heart & Soul: extend the tall grass by one tile
<a id="yellow-grass"></a>

I want Oak to stop the player when they actually step into tall grass. I need to extend the grass into Pallet Town by one row. I also need to move the edge of the path down by a row, otherwise the path will end abruptly when I paint over the original edge.

**Why it works this way.** We don’t need to manually enter metatile IDs to paint a map. The source map painter has an eyedropper and a graphical tile palette: I can copy the existing art and paint it wherever it needs to go. I’m leaving the collision and elevation alone because the existing path and grass should both be walkable.


### Open the visual map painter

1. Open Engine & source → Tools → Source maps. Select PalletTown_Frlg and tap Show source graphics. You can choose a tile directly from the graphical palette or sample one from the map.
2. Tap Eyedropper, then the left-hand tile at the very top of the path. Notice that Studio automatically switches to Paint.

![The visual painting tools](../../dist/manual-img/yellow-grass-visual-01-paint-tools.png)
*Choose Show source graphics to reveal the eyedropper, palette and paint tools.*

![Sample the original path edge](../../dist/manual-img/yellow-grass-visual-02-sample-left-edge.png)
*Tap Eyedropper and then the left path tile. Studio switches to Paint with that tile selected.*


### Move the path edge before painting

3. Tap the tile directly beneath it. Leave Copy sampled collision and elevation too unticked. This keeps the existing walkable tile settings.
4. Tap Eyedropper again and sample the right-hand edge tile. Paint it directly below itself as well. Tap Queue map changes before changing maps.

![Move the left path transition down](../../dist/manual-img/yellow-grass-visual-03-paint-left-edge.png)
*Tap the tile directly below the sampled edge.*

![Move the right path transition down](../../dist/manual-img/yellow-grass-visual-04-paint-right-edge.png)
*Repeat for the right-hand tile. Queue the map before switching to the route.*


### Sample and paint the grass

5. Choose Route1_Frlg from the source map dropdown and tap Show source graphics. Tap Eyedropper and sample an existing tall grass tile.
6. Return to PalletTown_Frlg, tap Show source graphics and choose Paint. Studio retains the brush from Route 1 because the matching primary tileset is compatible. Paint the original top two path-edge tiles with the grass.

![Sample the grass from Route 1](../../dist/manual-img/yellow-grass-visual-05-sample-grass.png)
*Choose Eyedropper and tap its existing tall grass.*

![The path now meets the grass](../../dist/manual-img/yellow-grass-visual-06-finished-grass-path.png)
*Back in Pallet Town, paint the top two tiles. The original path edge is still there, one row below.*


### Check and export the map

7. Check the result on the map: two grass tiles at the top of the path, and the original path transition immediately below. Tap Queue map changes. Open Review & build and Export source project ZIP.

![Review the source export](../../dist/manual-img/yellow-grass-visual-07-review-grass-export.png)
*This edit changes only Pallet Town’s map.bin.*


> You can choose Used on this map or All assigned metatiles in the graphical palette. If the destination uses a different tileset, Studio will only retain a compatible brush.
>
> This has changed four map cells and preserved every other cell, collision and elevation value. I verified the source export. The coordinate triggers and cutscene are covered separately.

## Yellow Heart & Soul: catching demonstration (first prototype)
<a id="yellow-catch"></a>

This is the first prototype, not the final cutscene. I’m revising the choreography and replacing Stun Spore with Sleep Powder. Next I want to change the very first quest. Rather than Oak just stopping you from walking into the grass, I want him to actually catch a Pikachu. There are a few separate things I need to do to make that happen: extend the grass, move the event, adjust the walking paths and import Oak’s battle artwork.

**Why it works this way.** A trigger and a tile are two different things. Moving the grass won’t automatically move the script that runs when you walk onto it. And if I move the trigger, the existing movement sequences will start a tile further away than before. I need to account for that rather than just shift the markers around.


### Extend the grass and move the event

1. Go to Engine & source → Source maps and choose PalletTown_Frlg (the early Kanto map). At X12,Y0 and X13,Y0, use metatile 13, collision 0 and elevation 3 to extend the tall grass. The metatile number is specific to this tileset. Check the visual preview if it is available. Apply each cell.
2. In the event selector, choose OakTriggerLeft and OakTriggerRight. Change each Y coordinate from 1 to 0, leaving X, elevation, script label and scene condition as they were. Apply the event changes and Queue map changes.

![The grass metatile](../../dist/manual-img/yellow-catch-01-grass.png)
*Set the two cells to the matching tall grass, walkable and at elevation 3.*

![Move the trigger with the grass](../../dist/manual-img/yellow-catch-02-trigger.png)
*Change its Y coordinate from 1 to 0. Leave the script and scene condition alone.*


### Adjust movement and dialogue

3. Under Tools → Source movements, select Pallet Town (early Kanto). For Oak Enter Left and Oak Enter Right, insert one walk up before End and queue each sequence. For both Oak Walk To Lab sequences and both Player Walk To Lab sequences, insert one walk down before the first step and queue each. This puts the actors back on their original route to the lab.
4. Use Tools → Source dialogue, select the early Pallet Town map and preview the existing warning and the dialogue after the capture. Edit the relevant text boxes and queue the dialogue. I kept the warning and changed the follow-up dialogue for this example; don’t change the event label.

![Move Oak one more step north](../../dist/manual-img/yellow-catch-03-enter.png)
*Add the extra walk up before the end of his approach.*

![Compensate for the new starting position](../../dist/manual-img/yellow-catch-04-lead.png)
*Insert walk down at the beginning of the route to the lab.*


### Import the trainer’s battle artwork

5. Open Tools → Catching demonstration. Choose Open Sprite Workshop, create a Character group and give it a name. Choose the group’s artwork and Add battle back. This is optional for an ordinary NPC, but a capture demonstration needs four completed battle frames.
6. Use File → Import / resize picture and select a horizontal 256 × 64 PNG containing four 64 × 64 frames with a shared 16-colour GBA palette, including transparency. Choose Left to right, then next row and Import full-size frames. This preserves the artwork instead of scaling it to one frame.

![Add optional battle artwork](../../dist/manual-img/yellow-catch-05-back-role.png)
*In a character sprite group, choose Add battle back.*

![Import the four original-size frames](../../dist/manual-img/yellow-catch-06-import.png)
*Use the exact sheet import, not the resize option.*


### Configure and export the capture

7. Return to Engine & source → Catching demonstration. Select the completed trainer sprite group. My artwork is ordered idle, windup, swing, release so I set Windup to Frame 2, Swing to Frame 3, Release to Frame 4 and Idle to Frame 1. Choose Queue catching demonstration.
8. Open Review & build and export a source ZIP. Review the changes and keep a backup. Studio verifies that the two grass tiles, trigger positions and actor movement prerequisites are present before exporting the reviewed capture recipe.

![Choose the animation order](../../dist/manual-img/yellow-catch-07-frames.png)
*This sheet is idle, windup, swing, release. Match the fields to the poses.*

![Review the source changes](../../dist/manual-img/yellow-catch-08-review.png)
*The capture changes engine code, the map event and the trainer artwork together.*


### Playtest both approaches

9. Rebuild the combined campaign using its reviewed native toolchain and test from a fresh new game. Walk into each of the two grass tiles separately. In my tests Oak appeared with the imported backsprite, used Bulbasaur’s Stun Spore and caught Pikachu with a Poké Ball. Both sequences led the player to the lab with the original party and inventory restored.

![Native battle test](../../dist/manual-img/yellow-catch-09-native-battle.png)
*Bulbasaur and Pikachu in the actual externally built game.*

![Native arrival at Oak’s lab](../../dist/manual-img/yellow-catch-10-native-lab.png)
*The player arrived safely. The original starter selection still needs updating.*


> For a more detailed walkthrough of the grass edit, see the preceding chapter. The revised cutscene will have its own step-by-step walkthrough.
>
> The Catching demonstration recipe is specific to the reviewed Yellow Heart & Soul source. It preserves the original Wally tutorial. Don’t use these tile numbers or event labels on an unrelated game.
>
> I built the exported source outside Studio using the native combined campaign target and tested actual gameplay with ordinary button input. This is not yet an on-device build. The lab still has its original three starter balls; changing the starter selection sequence is a separate task.

## Playtesting
<a id="playtest"></a>

Run your edited game in the built-in emulator before you export.

1. Open Playtest from the hub.
2. Follow the prompts to pick the ROM it should run.
3. Use the on-screen controls. The walk controls and A button let you move around and interact with events.
4. Test every door, edge and event you made. Test a battle if you changed trainers or moves.
5. Use the playtester's save and jump options, where your ROM offers them, to get back to the part you are testing.

> Playtesting is not a replacement for testing the exported ROM in your own emulator.

## Exporting your ROM
<a id="export"></a>

Export is the step that writes a new file. The review step tells you what will and will not be included.


### Compile and review a playable ROM

1. Tap Export (top right).
2. Apply to your game: Save playable ROM (.gba).
3. Choose Compile & review. It checks compatibility, map capacity, graphics and palettes, and lists anything unsupported or unlinked.
4. Fix what it flags, or accept it.
5. Save .gba only (or the option that also saves extras).

![Export](../../dist/manual-img/export.png)
*Export: Apply to your game, check and patch, keep or share the project.*


### Run checks and save your backups

6. Boot test runs the ROM for about 40 seconds and reports whether it boots.
7. Layer conflicts reviews JSON layer conflicts.
8. BPS / UPS patch verifies checksums and saves a patched copy. Use this to share a patch rather than a ROM.
9. Editable project saves your backup.


> If you only changed game data (not maps), tick the option that exports only linked maps so it does not touch maps.
>
> The original ROM is untouched. Always test the new file.
>
> Share patches, not ROMs.

# Part 6. When things go wrong, and one full walkthrough

## Troubleshooting
<a id="troubleshoot"></a>

What the common messages mean.


### Messages

1. "Only the verified item table is editable for this layout": a bug in older versions. Update to 4.74.2 or later.
2. "The ready-made starter build could not be loaded": check your connection and try again. Build from scratch is the last resort.
3. "Could not download the compiler": the app could not reach the published page. Check connection.
4. "Too many encounter-map rows" and similar: fixed in 4.74.3 for Heart & Soul. Update.
5. A project holds up to 300 maps and 400,000 tiles. Import only the maps you are editing (Select linked maps helps), and use Unload maps when you finish an area. Export says a map does not fit: reduce or merge maps, or free space in the ROM.

### If something looks wrong

1. Close and reopen the app. Projects autosave.
2. Update to the latest release.
3. Export a backup, then try again.
4. Report it: version, device, the ROM or source you used, the exact steps, the exact message, and a screenshot or screen recording.

> Do not post ROMs. Say which game and version.

## Walkthrough: your first hack in an afternoon
<a id="walkthrough"></a>

This puts it all together. Do it once with something small and it will make sense.

1. Back up. Keep a clean copy of your ROM.
2. Open the app, tap Open GBA ROM and choose it.
3. Map editor: open one of the imported maps. Paint a path, stamp a house, link its door to a new interior.
4. Events: place an NPC in the interior and write two lines of dialogue.
5. Game data: Wild Pokémon, change the grass on the route outside to something new and Save encounters.
6. Game data: Pokémon, change the level a starter learns one move, and save.
7. Playtest: walk through your door and talk to your NPC.
8. Export: Save playable ROM, Compile & review, fix anything flagged, Save .gba only.
9. Run Boot test, then load the file in your emulator and check each change.
10. Export an editable project as a backup. Then do it again with something bigger.

> Small, tested steps beat one huge untested change.

## Glossary
<a id="glossary"></a>

The words you will meet.

1. ROM: the finished game file (.gba).
2. Decomp: a project that rebuilds a game from human readable source.
3. Source project: the folder of code and art a decomp builds.
4. Starter build: a finished build used so only your changes recompile.
5. Project: your work in progress in Studio.
6. Workspace: a main screen (Map editor, Game data and so on).
7. Native: stored in the ROM in the game's own format.
8. Pin: a marker for an event, door or portal on a map.
9. Footprint: which cells of an object block, allow walking behind, or stay walkable.
10. Seed: a number that makes a generator repeatable.
11. BPS / UPS: patch formats that describe the difference between two ROMs.
