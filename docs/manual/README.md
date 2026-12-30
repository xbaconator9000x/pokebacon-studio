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
  - [Paint, erase and pick from a specific layer](#edit-map-layers)
  - [Fix a map palette warning](#map-palette-repair)
  - [Reduce the number of map palette banks](#map-palette-bank-optimiser)
  - [Stamps, brushes and the asset library](#objects-brushes)
  - [New maps, ROM maps, crop and reference](#new-maps)
  - [Connecting maps, doors and gates](#connections)
  - [Generators: towns, interiors and whole regions](#generators)
  - [Big ROMs: your map working set](#working-set)
  - [World map and Town Map](#world-map)
  - [Working with connected maps, event sprites and brushes](#map-editor-qol-draft)
  - [Check shared source tile layering against an original bank](#source-donor-layer-audit-draft)
  - [Import maps from a combined game with empty map groups](#sparse-native-import-draft)
  - [Set guaranteed perfect IVs for a reviewed starter event](#source-starter-ivs-draft)
  - [Choose which way the player faces after a scripted warp](#source-arrival-facing-draft)
  - [Check and change a shared location popup name](#source-popup-names-draft)
  - [Build a normal-mode gym leader or rival team](#source-trainer-team-draft)
  - [Make a linked cave and set its wild encounters](#source-linked-cave-draft)
  - [Place a new trainer and set up an optional double battle](#source-trainer-placement-draft)
  - [Add a hidden item or a daily collectible rock](#source-hidden-items-draft)
  - [Change encounters in a cave you have already built](#source-reattached-cave-land-draft)
  - [Move a linked cave to a sideways entrance](#source-west-mouth-draft)
- **Part 3. Make it a game**
  - [Events, NPCs and dialogue](#events)
  - [Draw a character’s dialogue mugshots](#dialogue-mugshots)
  - [Use a credited community mugshot reference](#community-mugshot-references)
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
  - [Replace a source song with your own music](#source-music-practice)
  - [Fit dialogue to the actual native text box](#source-dialogue-layout)
  - [Yellow Heart & Soul: import source and change Oak’s intro Pokémon](#yellow-intro)
  - [Yellow Heart & Soul: change a Pokémon’s cry](#yellow-cry)
  - [Yellow Heart & Soul: extend the tall grass by one tile](#yellow-grass)
  - [Yellow Heart & Soul: script Oak’s catching cutscene](#yellow-catch)
  - [Yellow Heart & Soul: the single-ball starter scene](#yellow-lab)
  - [Yellow Heart & Soul: put a rare wild Pikachu in Pallet Town](#yellow-encounters)
  - [Yellow Heart & Soul: fix layers and keep exits working](#yellow-layer-warp)
  - [Yellow Heart & Soul: refine both sides of Oak’s cutscene](#yellow-oak-facing)
  - [Yellow Heart & Soul: review declared warps and repair doorways](#yellow-doorway)
  - [Yellow Heart & Soul: fix a door mat that won’t let you out](#yellow-crossbank-exit)
  - [Make an existing door work as a side exit](#source-side-warp)
  - [Plant a native berry garden](#source-native-berry-garden)
  - [Mark berry soil and add persistent planting plots](#berry-soil-and-persistent-plots)
  - [Bring an edited portable map into reviewed source](#source-reviewed-native-map-conversion)
  - [Match ground under decorations and make a two-tile side mat](#source-native-ground-mat)
  - [Review a South exit that is shared between maps](#yellow-shared-exit)
  - [Yellow Heart & Soul: give the parcel and Pokégear to the player](#yellow-elm-parcel)
  - [Yellow Heart & Soul: frame an exclamation and retain item sounds](#yellow-elm-reaction)
  - [Yellow Heart & Soul: give Green or Red their own house](#yellow-neighbour)
  - [Making the regional Pokédex follow the current region](#yellow-regional-dex)
  - [Make the summary number match your regional Pokédex](#yellow-regional-summary)
  - [Importing an animated opening storyboard](#native-opening-prefix)
  - [Changing the native title screen](#native-title-graphics)
  - [Playing a Pokémon cry when you press Start](#native-title-cry)
  - [Scripting a battle with two NPCs](#native-scripted-pair-battle)
  - [Building a Pokémon pasture beside Oak’s Lab](#yellow-oaks-pasture)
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

_Capture: Studio v4.74.6 · refreshed manual capture_


### Find the tools you need

3. The hub lists everything. Under World: Map editor and Story. Under Pokémon & items: Pokémon & sprites and Game data. Under Rules & interface: Game maker, Interface designer and Bag. Then Engine & source and Playtest.
4. The top row of the hub has Open GBA ROM, New project and Import project. Export is the green button at the top right of every screen.
5. The three-line menu at the top right opens Projects: saved projects, import, rename, Build a region, Import Cartographer region, World map, ROM dialogue, Menu text, Game rules, Animated tiles, Asset usage, Help and Credits.

![The workspace hub](../../dist/manual-img/workspace-hub.png)
*The hub. Everything starts here: open a ROM, switch workspace, export.*

_Capture: Studio v4.74.6 · refreshed manual capture_

![The map editor](../../dist/manual-img/map-editor.png)
*The Map editor with the tool column on the left and panels along the bottom.*

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_

![Drawing and stamping](../../dist/manual-img/map-workspace.gif)
*Painting paths and placing whole objects.*

_Capture: Studio v4.74.5 · original manual capture_


### The bottom panels

1. Tiles has three tabs. Objects lists everything you can stamp (search, filter by pack, favourites, recent). Brushes groups paths, textures, trees, walls and ledges. Source tiles is the raw tileset.
2. Maps lists your maps, with New map, Generate region and Open a GBA ROM. Unload maps removes finished maps from the project.
3. Layers shows Overhead, Objects, Details and Ground. Untick one to hide it while you work. Exports include every layer.
4. Connections lists links between maps (see the Connections chapter).
![Tiles panel](../../dist/manual-img/tiles-panel.png)
*Tiles: Objects, Brushes and Source tiles.*

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


### Read the actual movement overlay

6. Open Walking rules and Show movement overlay. Ordinary ground with empty upper artwork is green. Actual foreground cover is solid purple; an explicit Walk behind rule without covering artwork is shown with a purple outline. Opacity changes how the colours blend with the art, not the walking rule.

![Actual movement overlay colour meanings](../../dist/manual-img/movement-overlay-practice-colours.png)
*In this synthetic row, solid purple means occupied foreground cover, green with a purple outline means the Walk behind rule is selected but no foreground pixels cover the actor. Cyan P is a reflective puddle and red is blocked.*

_Capture: Studio v4.80.0 · unreleased R196 movement overlay coverage update; actual phone-size synthetic exercise_


### Raised path example: keep the movement planes separate

Lower path · elevation 3, collision 0 for the walkable ground. Upper path · elevation 4, collision 0 for the walkable deck. These are example plane IDs, not universal bridge values.

Stairs or ramp transition · elevation 0 allows the movement plane to change. A compatible shared crossing · elevation 15 preserves the player’s previous plane; entering underneath does not allow the player to leave on the upper path. Match the adjoining tiles and block unintended routes.

Use the native bridge behaviour and background priority appropriate to the actual source engine: the deck must appear in front when you are below it and behind the player when you are on it. Native priority alone is not movement; elevation alone is not drawing. This is how the native rules are intended to work, not a verified universal new-bridge authoring workflow in Studio. Test both directions, transitions and the actual rebuilt game. For further reference: Porymap collision documentation (https://huderlem.github.io/porymap/manual/editing-map-collisions.html).


> Imported ROM maps keep their own layers and movement data. If a layout cannot be decoded safely, Studio shows it as a planning map instead of flattening it.
>
> For a tree canopy, choose Walk behind and keep Native collision at 0 (passable), Elevation on the same walking plane as the adjacent ground (often 3), and Native behaviour at 0 for ordinary terrain. Native priority Normal · middle + top describes the source background order, not the walking plane. Under Visual layers, Ground stays below the player; set the canopy’s detail or overhead artwork to Foreground to draw above the player. Leave the trunk blocked. Changing the walking rule alone does not change the artwork. In Rules, green is ordinary walkable, solid purple is passable with actual covering artwork, red is blocked, gold is encounter grass. A purple outline marks an explicit Walk behind rule without actual covering artwork. A native upper layer with no visible pixels stays green; different brightness can simply be the translucent overlay over different artwork. These colours do not change native priority, collision or export.
>
> Check collision with the playtester before exporting. A map-only project is an editable design, not proof of native ROM changes.

## Paint, erase and pick from a specific layer
<a id="edit-map-layers"></a>

If a flower sits on top of your ground, you shouldn’t have to delete the ground to get rid of the flower. Pick the layer you actually want to edit first.


### Choose the layer before editing

1. Tap the active layer button at the bottom of the map (it might say Ground), or open Layers. Tap Details to select that layer. The number next to each layer shows how many painted tiles it contains.
2. Tap Erase under Editing Details, then tap or drag over the tiles you want to remove. Ground, Objects and Overhead stay as they are. Use Paint to add details, or Pick to sample a Details tile even if another layer covers it.

![Details layer editing controls](../../dist/manual-img/layer-editing-details.png)
*Choose Details. Paint, Erase and Pick are for that layer only.*

_Capture: Studio v4.79.3 · unreleased layer controls, actual phone-size synthetic project_


### Erase walls and other objects separately

3. A stamped house is not a painted Details tile. Select it as an object instead. Connected fences and walls are also separate: scroll down in Layers to Fences & walls, tap Erase walls, then tap or drag along the fence.
4. Use Undo if you take out the wrong thing. Erasing a connected wall also removes its automatic collision; check that it is now walkable if that is what you intended.

![Separate fence and wall controls](../../dist/manual-img/layer-editing-walls.png)
*Connected walls and fences have their own eraser.*

_Capture: Studio v4.79.3 · unreleased layer controls, actual phone-size synthetic project_


## Fix a map palette warning
<a id="map-palette-repair"></a>

A GBA graphics tile is 8×8 pixels, even though the map editor works in 16×16 blocks. Each of those little tiles has 15 visible colours plus transparency. Sometimes putting a fence on grass makes the combined artwork use one colour too many.


### Find which tile is over the limit

1. Tap the palette counter at the top of the map. If it says a tile is over, the repair window shows its actual map coordinates and marks the small 8×8 graphics tile in red.
2. Under Inspect colours, choose one of the flagged subtiles. You can also look at all the colours on your map. The rarest colours on the map appear first. Each swatch shows how many visible pixels use that colour in the selected 8×8 tile and across the map. Tap the colour you want to remove, then the colour you want to keep. I recommend choosing two very similar shades, with the colour you’re removing being used sparingly.

![Palette warning on a map](../../dist/manual-img/palette-repair-01-warning.png)
*Tap the red palette counter to find the problem, rather than guessing which tile it is.*

_Capture: Studio v4.79.3 · unreleased palette usage count draft, actual phone-size synthetic project_

![Select two actual colours](../../dist/manual-img/palette-repair-02-swatches.png)
*Choose the affected subtile, tap the colour you want to get rid of, then the one you want to keep. The magnified subtile makes it easier to see both.*

_Capture: Studio v4.79.3 · unreleased palette usage count draft, actual phone-size synthetic project_


### Merge colours and check your work

3. Tap Merge chosen colours. Check the new map preview and palette count. Repeat as needed, undo a merge you don’t like, or Reset map colours to return to the original artwork.
4. Tap Apply to map. The change is saved in your editable project and can be undone in the main editor. It applies to matching colours in this map, not the original asset or other maps. Export a backup. With an attached native ROM or source, the portable colour repair is preview-only; use the reviewed native palette tools for the actual game.

![Review the new palette count](../../dist/manual-img/palette-repair-03-merged.png)
*The remaining over-colour count is zero. Tap Apply to map to save the change.*

_Capture: Studio v4.79.3 · unreleased palette usage count draft, actual phone-size synthetic project_


### Wait for the updated estimate

5. After making an edit or pressing Undo, wait for Recalculating… to finish. The new estimate is ready when the palette total reappears.

![Updated palette estimate pending](../../dist/manual-img/palette-status-practice-pending.png)
*After Undo, Recalculating… means the old total is no longer being shown.*

_Capture: Studio v4.80.0 · unreleased R191 palette clarity update; actual phone-size synthetic exercise_


> The live counter is an estimate from the flattened artwork. If it says Recalculating… after an edit or Undo, wait for the updated result. All 57 visible GBA map colours means 57 distinct shades; Palettes 10/13 means an estimated ten banks (each up to 15 opaque colours plus transparency), not 57 divided by 15. Colours can be reused across banks depending on which shades appear together in each 8×8 subtile. Two colour replacements means two map-only merges. A game that draws those tiles on separate planes may fit even when the preview flags them. The actual ROM compile checks its own layers, shared tilesets and other limits.
>
> The counts are for visible pixels in the full export composite, including layers switched off in the editor. Layer checkboxes only change visibility; select a layer to edit it. Unused assets in the library do not count until placed. Covered pixels are not counted. If a colour is used on a layer covered by another tile or object, it can still change when merged. The preview excludes reference pictures and runtime characters. The colour merge never turns transparent pixels into solid pixels.

## Reduce the number of map palette banks
<a id="map-palette-bank-optimiser"></a>

The number of individual colours isn’t the same as the number of palettes. I check how the colours are grouped first, because a better grouping may fit the same artwork without losing a colour.


### Try lossless grouping first (v4.80.0 unreleased R198)

1. Tap the map palette counter. The map preview stays above the controls. Expand Reduce palette banks. Choose Find fewer banks. Studio tries a bounded alternative grouping of the same 8×8 subtile colours. It may find a smaller estimate with no pixel changes. Try again to search further. If it can’t, that does not prove a smaller grouping is impossible.
2. Choose a group under Inspect estimated groups. The swatches show that group’s opaque shades and the cyan outlines identify the 8×8 subtiles assigned to it. Red still marks over-colour subtiles. This is an estimate, not a native bank index assignment.

![Find a smaller exact-colour grouping](../../dist/manual-img/palette-bank-practice-lossless.png)
*The synthetic swatch map estimates four banks. The alternative groups the same pixels into three; a selected group shows 15 opaque shades and three cyan-outlined subtiles. Apply stays disabled because no artwork changed.*

_Capture: Studio v4.80.0 · unreleased R198 compact palette update; actual hosted 412×915 synthetic exercise_


### Preview a small colour replacement

3. If you still need to reduce the estimate, tap Suggest near colours. Studio checks a bounded selection of similar GBA shades. Each proposed replacement shows estimated banks before and after, affected visible pixels and subtile count. Choose a proposal to preview it.
4. Check the actual recomputed preview. Undo merge to reject it or try another proposal. Apply to map saves only the map-local colour replacement in your portable project; the original shared artwork and transparency stay intact. The main editor can Undo/Redo the applied change.

![Review the actual near-colour preview](../../dist/manual-img/palette-bank-practice-near.png)
*The synthetic swatch map now estimates one bank instead of two, with one colour replacement. Apply remains an explicit choice and only saves the portable project.*

_Capture: Studio v4.80.0 · unreleased R198 compact palette update; actual hosted 412×915 synthetic exercise_


> The estimate includes the export composite even when a layer is hidden, not unused library assets or reference images. Covered artwork with the same colour can still change when a map-only replacement is applied.
>
> The lossless alternative is a temporary grouping estimate, not an automatic rewrite to the game’s shared palette banks. With a native source or matching ROM attached, colour replacements are preview-only. Actual native export checks its own layers and palette indices.

## Stamps, brushes and the asset library
<a id="objects-brushes"></a>

Stamps and brushes are how you build quickly without losing control.


### Place and make objects

1. Open Stamp. Browse Objects by pack or category. Search by name. Star your favourites.
2. Tap an object, then tap the map to place it. Place it again for more.
3. To make your own: Create / import in the Objects list, or save a piece from the map. Your library carries across projects. Export it to move devices.

![Placing whole objects](../../dist/manual-img/asset-library.gif)
*Buildings, a laboratory and trees stamped in one go.*

_Capture: Studio v4.74.5 · original manual capture_


### Paint with brushes

4. Open Tiles, then Brushes for paths, textures, trees, walls and fences, and jump ledges. Drag to draw. The brush handles matching edges and corners.
5. The building brush paints rows of solid background buildings for dense city blocks. Use normal stamps for buildings with working doors.
6. ROM objects lists objects found in your ROM. Reconstruct map objects finds exact matches to known templates and lets you review and group them without changing the map.

![Brushes](../../dist/manual-img/brush-tools.gif)
*Path corners and a junction, with undo and redo.*

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


### Doors and gates

5. Doors: building entrances follow the building. Link a door to an interior from the building options, and set the arrival point.
6. Gates: place an opening gate, choose existing artwork or make your own (horizontal or vertical).

![Gates](../../dist/manual-img/gates.jpg)
*Opening gates and customisation.*

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.5 · original manual capture_

![Region settlement](../../dist/manual-img/region-settlement.png)
*A generated settlement.*

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

## Working with connected maps, event sprites and brushes
<a id="map-editor-qol-draft"></a>

Preview of the next Studio update. The options below are in the development build; they are not in the current public version yet.


### Connected maps and Pick

1. Open the Maps panel and enable Show adjacent connected maps. Pan or pinch to see route neighbours. Tap a read-only neighbour to open its map. Fit connected maps keeps both maps visible. For source project copies, import both neighbouring maps to preserve their verified reciprocal edge. Unimported source previews are not guessed. Warps are still listed in Connections. If a built source folder contains generated graphics alongside PNGs and palettes, Studio checks their native bytes match before previewing them. If they differ, regenerate the cache or attach clean source.
2. Use Pick to select the exact source tile. Studio opens Tiles > Source tiles, clears incompatible filters, reveals the original sheet and highlights the selected artwork, without changing the map. If the cell has more than one piece of artwork, choose the intended layer.

![Neighbouring map preview](../../dist/manual-img/qol-r203-linked-map.png)
*The West practice map and its connected East map. Tap the neighbour to open it.*

_Capture: Studio v4.83.2 · unreleased R203 map usability draft, actual hosted mobile synthetic exercise (4b3d123)_


### Keep the tools out of the way

3. Click or tap a toolbar tool once to select it. Click again, hold it or hover over the selected tool on desktop for its options. Drag the handle to move the toolbar or the dotted end to resize it. Tap the handle for placement and orientation.

![Deliberate toolbar options](../../dist/manual-img/qol-r203-toolbar-options.png)
*Hold or tap the active tool again to open its options.*

_Capture: Studio v4.83.2 · unreleased R203 toolbar draft, actual hosted mobile synthetic practice map (4b3d123)_

![Docked horizontal toolbar](../../dist/manual-img/qol-r203-toolbar-rotated.png)
*Use the handle to reposition or rotate the toolbar.*

_Capture: Studio v4.83.2 · unreleased R203 toolbar draft, actual hosted mobile synthetic practice map (4b3d123)_


### Inspect and edit map events

4. For supported map events, the map shows the actual sprite rather than an anonymous pin. Turn on Pins to see numbered markers instead. The event card identifies the character or Pokémon and its movement. Inspect the allowed wandering area and any blocked cells; the game still controls actual movement. For reviewed ordinary source objects, Change movement behaviour opens the existing movement tool and preselects the actual object; choose a valid range before queuing.
5. Edit the original interaction or linked trainer team when Studio offers an exact reviewed link. In source maps, supported dialogue and movement labels open their existing editor. If build variants differ, Studio labels the uniquely reviewed source variant instead of guessing which one a compiled game uses. For reviewed trainer source, open the exact party details and choose Edit party levels. Other native trainer fields and script commands are preserved. Other native commands remain intact and should not be replaced just because the preview cannot explain them.

![Source event inspection](../../dist/manual-img/qol-r203-event-card.png)
*A synthetic Pokémon event showing movement, cry, conditional Seen action and wait, in script order.*

_Capture: Studio v4.83.2 · unreleased R203 map usability draft, actual hosted mobile synthetic exercise (4b3d123)_


### Grow a garden

6. Choose a reviewed berry soil object, then select the strip width (1–12), or drag across the planting cells to widen it. The brush places the correct soil and walkable caps together; it does not silently create native berry plants. Add plants separately and verify their behaviour in-game.
7. For supported source projects, set the global berry maturation time or override individual berry times. Existing planted timers are not rewritten, and ripe berries remain ripe until picked. For a reviewed Heart & Soul source, use Apricorn tree & growth to place a tree with a chosen colour and configure its regrowth in calendar days; 0 inherits the global setting. If an older save was already in the edited map, leave and return to load the new trees. Review and build the changes before testing the garden.

![Berry soil practice strips](../../dist/manual-img/qol-r203-berry-brush.png)
*Three widths of synthetic practice soil are painted; the plant events are added separately.*

_Capture: Studio v4.83.2 · unreleased R203 map usability draft, actual hosted mobile synthetic exercise (4b3d123)_


> The adjacent map view is read-only until you open the neighbour. Unknown art and unsupported scripts remain explicit, rather than being guessed.

## Check shared source tile layering against an original bank
<a id="source-donor-layer-audit-draft"></a>

Development draft. If every map that shares a tileset has the same layering problem, repair the bank rather than treating each map separately.


### Compare the original bank

1. Back up the source. In Engine & source > Tileset metatiles, select a map using the affected bank and select its primary or secondary bank. Open Compare original bank and repair layers.
2. Choose an original donor Advance Map 1.92 BVD saved from trusted source or a legitimately acquired matching original game. It must use the same original artwork and tile/palette arrangement. Studio compares the exact eight tile words per original metatile, not the image pixels. No artwork or game files are downloaded.
3. Inspect the difference list and all map owners. A shorter donor may match an exact original prefix; later appended IDs are left alone. A layer discrepancy may be deliberate. Select individual fixes or select all listed fixes only after reviewing the entire bank. If the donor does not match, do not try to force the repair.

![Review shared-bank layer differences](../../dist/manual-img/qol-r206-donor-audit.png)
*The synthetic example lists matching original records, appended records, all map owners and selected layer fixes. Behavior differences remain read-only.*

_Capture: Studio v4.83.2 · unreleased R206 donor layer audit, actual hosted mobile synthetic exercise (70faa2d)_


### Approve, export and test

4. Apply selected layer fixes locally. Confirm the owners and choose Queue metatiles. The old/new layer field alone changes; art, behavior, collision, elevation, encounter rules and appended IDs stay intact. Use Undo to remove the queued edit. Download the audit report if you want a list of the differences.
5. Behavior IDs can differ across game engines. Use the report to investigate them, not to copy numbers across engines. Review & build the source, then test the affected maps, entrances and actor movement in the game.


> This is a shared-bank repair. It does not prove that a cutscene, warp, script or walking rule is correct. Other banks and intentional changes need their own review.

## Import maps from a combined game with empty map groups
<a id="sparse-native-import-draft"></a>

Unreleased development draft. Some combined games leave unused map group slots between regions. The map browser can now show the verified later groups instead of stopping at the first gap.


### Find and import a later map

1. Open the GBA ROM in the Map editor. Look for the full map count. Search by the map label or its exact group and map number. Studio shows the reviewed or structural sparse-map preview status. Native binary export of sparse layouts remains disabled until the writer and rebuilt-ROM verification are checked.
2. Select the maps you need. Select linked maps when the destination is visible, or search for that group and map number. Keep to the project map and image limits. Import into a new project or add to your current project.

![Find a later sparse map group](../../dist/manual-img/qol-r207-sparse-rom-import.png)
*The synthetic practice ROM shows map 7.1 after empty group slots. It is selected for import into the current project; the original binary remains unchanged.*

_Capture: Studio v4.83.2 · unreleased R207 native-map audit, actual hosted mobile synthetic ROM (2efceaa)_


### Keep native records and export safely

3. Imported map art and walk rules stay attached to the original source. Adding maps to an existing project retains its native story entries and keeps map, image and source changes in one Undo step.
4. The exact reviewed combined campaign uses its own native layout version to choose how many primary metatiles, graphics and palettes the game actually uses. Compact shared-bank attributes are displayed in their actual native meaning, but binary export of that bank is not verified. Edit attached source instead. Unresolved artwork is labelled, never guessed.


> Do not force an unreviewed sparse binary map export. Existing project backups are kept; reimport older reviewed campaign maps into a separate project if you want the corrected native previews.

## Set guaranteed perfect IVs for a reviewed starter event
<a id="source-starter-ivs-draft"></a>

For a supported scripted capture and gift, you can choose how many of the starter’s six individual values must be perfect, without changing wild Pokémon or any existing save.

1. Open Engine & source and attach your reviewed source project.
2. Open Tools and choose Starter IVs. If it is unavailable, the source has not been matched to the reviewed capture and gift profile.
3. Check the original rule. Choose Random IVs, one to six guaranteed perfect IVs, or the original all-10 rule. Other stats are random and may also roll 31.
4. Tap Queue starter IVs. Undo and redo are available. You can remove the queued edit without changing your source.
5. Open Review & build. Check the source change report and export the source ZIP. Rebuild and start a fresh game to test the capture and gift.

### Screenshots and examples

![Starter IVs queued for the source project](../../dist/manual-img/qol-r208-starter-ivs.png)
*Three guaranteed perfect IVs selected. Your original source rule remains unchanged until you export. This is the actual 412×915 practice interface.*

_Capture: Studio v4.83.2 · unreleased R208 starter IV controls, actual hosted mobile synthetic exercise (2589d4e)_


> This reviewed source profile concerns one specific scripted starter, not every starter in every game. Three perfect IVs were tested in the original native capture and gift, including both character choices. Other counts are source candidates until you have rebuilt and played through them.
>
> Existing saves are not changed. If another edit affects the same capture or gift files, export and review that edit separately.

## Choose which way the player faces after a scripted warp
<a id="source-arrival-facing-draft"></a>

Sometimes a cutscene takes the player to a particular position and the player appears facing down before they turn. This tool sets the facing before the first visible frame, for a reviewed native source that already supports the explicit-arrival command.

1. Open Engine & source and attach the supported source project. Open Tools, then Arrival facing. If it isn’t available, the required native warp support hasn’t been recognised.
2. Pick the source map and the scripted warp. The destination map and X/Y coordinates are shown so you can identify the correct event. Only direct coordinate warps at the end of a script are editable.
3. Choose Default, North, South, East or West. Default restores the game’s original warp-arrival behaviour. Queue arrival facing, or discard an unqueued choice. The map position itself does not change.
4. If you change your mind, use Remove queued facing edit, Undo or Redo. An edit to the same source script needs to be exported separately so Studio does not overwrite it.
5. Tap Review & build, check the source change report and export the source ZIP. Build and play through the scene, checking the very first frame after the fade in. Reimport the new source to see the saved direction.

### Screenshots and examples

![Queue an arrival direction](../../dist/manual-img/qol-r209-arrival-facing.png)
*The practice warp takes the player from Early Town to Emerald Town at X 1, Y 0. East is queued; the attached source still uses its native arrival direction. Actual 412×915 interface.*

_Capture: Studio v4.83.2 · unreleased R209 arrival-facing controls, actual hosted mobile synthetic exercise (17810ca)_


> The reviewed Yellow C11 native runtime has already been tested arriving east outside the lab and north inside the lab, with the permanent follower visible on a safe adjacent tile before the fade. Other directions and scenes need their own gameplay tests. A follower will not be forced onto an unsafe tile.
>
> The native explicit direction uses temporary script variables 0x8004–0x8007. Check destination entry scripts do not expect those values. Standard doors, stairs, warps by ID and dynamic coordinates remain untouched.

## Check and change a shared location popup name
<a id="source-popup-names-draft"></a>

The little name that appears when you enter an area is not necessarily the map’s internal name or its region ID. This tool separates the display label from the shared native identities for a reviewed source project that supports the map-specific popup lookup.

1. Attach your reviewed source project under Engine & source. Open Tools, then Location popup names. If it is not available, the exact native popup implementation or font has not been recognised.
2. Search by the area’s display name, map name or section ID. Choose a shared popup group. Open its linked map list to see which maps use that label and whether the name popup is switched on for each map.
3. Type the new label. Studio shows its native font width and character count. Keep the name within 80 native pixels and 20 characters, using supported plain characters. Different shared groups must retain distinct names.
4. Tap Queue popup name. This changes the shared label for its linked maps, not the map IDs or the region section. Undo, redo, discard or remove a queued name edit as needed.
5. Use Review & build, check the source change report and export the source ZIP. Rebuild and enter the area by walking across its boundary. Check a second linked map, and reimport the edited source to see the new name.

### Screenshots and examples

![Edit a shared popup label](../../dist/manual-img/qol-r210-popup-names.png)
*The practice label NEW TOWN is queued at 38 of 80 native pixels. The attached source still says PRACTICE TOWN.*

_Capture: Studio v4.83.2 · unreleased R210 location popup names, actual hosted mobile synthetic exercise (2792bfd)_

![See the maps using that label](../../dist/manual-img/qol-r210-popup-owners.png)
*Open the linked map list to see each owner, native section value and whether its popup is enabled. Scroll to see all owners.*

_Capture: Studio v4.83.2 · unreleased R210 location popup names, actual hosted mobile synthetic exercise (2792bfd)_


> The reviewed Yellow source has 54 distinct labels across 238 registered native maps, 161 with popups enabled. These are the previously aliased display labels, not an editor for every map or for the region-map enum. Native popup labels and the boundary repeat guard were verified in C18; renamed labels are source candidates until you have playtested them.
>
> Changing this name does not change the map ID, region ID, met location, Pokédex, Fly or save format. Maps sharing the original label remain linked. Unknown map identities, conflicting edits or font/profile changes are refused rather than guessed.

## Build a normal-mode gym leader or rival team
<a id="source-trainer-team-draft"></a>

The normal Kanto campaign uses its own native trainer IDs. Editing a gym leader’s team does not need to change their dialogue, battle flags, AI or the later Heart & Soul rematches. This tool edits the reviewed base-campaign party source and its matching generated trainer record together.

**Why it works this way.** It is important to edit the right trainer ID. A gym rematch or a different rival branch may have the same name, but it is not the same battle. The trainer source and generated header must agree before Studio allows an edit.


### Choose the exact trainer and roster

1. Open Engine & source and attach the reviewed source. Open Tools, then Trainer teams. You can also open a reviewed normal trainer team from its linked map event details.
2. Choose Gym leaders from the role selector, then find the leader you want. Check the full trainer ID at the top. Early Kanto is separate from the later Heart & Soul trainer IDs. For rivals, choose the exact conditional branch, not just the visible rival name.

![Find the exact trainer and edit the roster](../../dist/manual-img/qol-r211-gym-roster.png)
*The practice gym leader has three queued party members. Select one of them, add/remove a member or move it up/down. The native trainer ID and normal-mode role are visible.*

_Capture: Studio v4.83.2 · unreleased R211 normal trainer teams, actual hosted mobile synthetic exercise (3cff78f)_


### Edit the selected Pokémon

3. Tap a party member to edit it. Search the available species and choose a Pokémon. Set its level from 1–100. The existing member’s IVs are kept.
4. Search held items and choose an item, or None. Held items are separate from the trainer’s bag items, which are not altered here.
5. Search the move list and choose up to four different moves. Leaving all four empty uses the native level-up moves. Studio checks the native move IDs, but it does not determine whether a Pokémon can naturally learn that move.

![Edit one member at a time](../../dist/manual-img/qol-r211-gym-member.png)
*Search and choose the species and held item, set the level and select the moves. Scroll down to the remaining move slots and the IV summary.*

_Capture: Studio v4.83.2 · unreleased R211 normal trainer teams, actual hosted mobile synthetic exercise (3cff78f)_


### Assemble, queue, review and test

6. Use Add Pokémon, Remove selected and Move up or Move down to set the roster and order. A team needs one to six Pokémon. New members start with zero IVs and no held item. Choose their species, level and moves before queuing.
7. Tap Queue trainer team. An unqueued change can be discarded. Undo and redo are available, and Remove queued team edit restores the attached source’s team. If another change is already queued to the same trainer files, export it separately first.
8. Open Review & build. Check the two expected changes to the party source and generated trainer header, then export the source project ZIP. Rebuild, play through the actual gym battle and confirm the team, moves and held effects. Reimport the new source to verify the saved roster.


> The reviewed Yellow source includes eight early Kanto gym leader teams and twenty-one separate normal-mode rival branch records. Later rematches, hard mode, advanced party pools, unsupported source profiles, trainer scripts, trainer bag items and AI are outside this tool.
>
> A disposable source QA edit was exported and reimported through Studio, and the complete generated header matched the actual trainerproc byte-for-byte. The edited source also compiled to an ARM object. Restoring the original team reproduced both source files exactly. This was a temporary engineering test, not a change to the game’s actual gym rosters.

## Make a linked cave and set its wild encounters
<a id="source-linked-cave-draft"></a>

This is a way to add a small cave to an existing route without replacing any of its existing exits. The new cave gets its own native map and layout IDs. Studio builds its terrain from the chosen cave style, then links the entrance and exit together.

**Why it works this way.** A cave is not just a painted hole in the wall. You need a native doorway tile, an actual warp at each end, usable land inside, and a map that the game recognises. The tool checks those pieces together and preserves the existing map IDs.


### Choose your entrance and native cave style

1. Attach the reviewed mixed-layout source ZIP under Engine & source. Open the source maps workshop and choose an early Kanto route that already uses a native cave mouth. Tap the solid wall where you want the new cave door. There must be a free walkable tile immediately below the wall.
2. Open Create linked cave (reviewed hybrid). Name the new cave, choose an existing cave mouth on the route to copy, choose a native cave style and set its width and height. Choose an existing nonzero location section. Use the Power Plant or Route 10 section if you want the native magnetic evolution rules; a location section is different from the cave’s map ID.
3. Tap Preview linked cave. Check the generated art and the two coordinates in the preview. Studio keeps the original cave-mouth warp and adds a new one. If the chosen tile is occupied or the selected style has no verified southern exit, choose another place or style.

![Review the linked cave and reciprocal exits](../../dist/manual-img/qol-r212-linked-cave.png)
*The synthetic practice cave preview shows both endpoint coordinates and the append-only layout ID. Confirm the native cave and warp endpoints before queueing.*

_Capture: Studio v4.83.2 · unreleased R212 linked cave, actual hosted mobile synthetic exercise (3b569d6)_


### Set the fixed native encounter slots

4. If you want wild Pokémon in the cave, open Optional native land encounters. Tick Add 12-slot land table. Set the native encounter rate, then choose species and minimum/maximum level for each of the twelve slots. The percentage beside each slot is its native fixed weight; it is not the chance per step.
5. For the Magnetic Cave example, the first five slots total 70% and can use Alolan Geodude (levels 20–24); the remaining seven total 30% and use Alolan Graveler (levels 25–28). Rate 7 matches the existing Rock Tunnel native encounter setting.

![Set the native encounter slots](../../dist/manual-img/qol-r212-cave-land.png)
*Each slot shows its original fixed percentage, full Pokémon name and level range. The game controls the overall encounter rate separately.*

_Capture: Studio v4.83.2 · unreleased R212 linked cave, actual hosted mobile synthetic exercise (3b569d6)_


### Queue, export and run the native game

6. Confirm the two reciprocal endpoints and tap Queue linked cave. The cave and optional land table stay together in the queued change. Use Undo/Redo or Remove queued room if needed. Then open Review & build and export the source ZIP.
7. Reattach the exported project and find your new cave. Rebuild with the reviewed PikaYellow toolchain, then walk in and out through the real doorway. If a save was already on the edited route, leave and reload that route before testing; its current tile cache may still contain the old wall. Walk around inside to check the encounters.


> This draft only recognises the exact reviewed hybrid source/compiler and registry allocation. It supports one append from that source profile. A subsequent registry or engine change requires review; it will not guess new IDs or add unsupported warps. The native writer does not touch shared tileset attributes, existing wild tables, ordinary save format or existing maps other than the selected entrance cell and new warp.
>
> Fixed native encounter weights remain intact. It is not an arbitrary encounter-weight patch or a universal new-map tool. The full C22b native example was verified with both wild Alolan forms, both reciprocal warp directions and ordinary magnetic evolution of Magneton and Nosepass; using Rare Candy outside the magnetic location did not evolve them.

## Place a new trainer and set up an optional double battle
<a id="source-trainer-placement-draft"></a>

Sometimes you want a new trainer rather than changing an existing one. This reviewed source tool creates their native party, map event and battle script together. It does not reuse another trainer’s defeat flag.

**Why it works this way.** A trainer is not just a sprite on the map. Their placement, dialogue, roster and unique defeat flag all need to agree. Using the native trainers also lets the game decide whether two trainers can battle you together, rather than trapping a player with just one Pokémon.

1. Attach the reviewed source from Engine & source, then open Tools and Place a trainer. Export and reattach any existing roster or overlapping map changes first.
2. Choose the map. Tap a tile on the walkability grid or enter its X and Y coordinates. Blue is the selected tile, orange is an existing or queued event, and dark means blocked ground or a different elevation. Keep NPCs out of doorways and mandatory paths.
3. Choose a trainer class and name. Choose their facing direction, then how many tiles they can see. Zero means talk to battle; one or more lets them spot a passing player. Studio checks their position and approach tiles.
4. Add one to six Pokémon, choose the species and set each level. New teams use their native level-up moves, with zero trainer-party IVs and no held item. This editor is for normal mode.
5. Write the challenge, defeat and post-battle dialogue. Studio fits supported text to the native dialogue box. Tap Queue trainer placement. Repeat for other trainers as needed.
6. To make an optional two-trainer encounter, place two singles trainers facing one another across an unoccupied walkable tile, for example X=3 and X=5 on the same row with one-tile sight. Walking between them can start a double battle if the party has two usable Pokémon. Approaching individually still works. A one-Pokémon party should receive ordinary singles battles instead.
7. Open Review & build to inspect the new trainer constants, party files, map and scripts. Export source, rebuild and test the actual location, both approaches, a two-member and one-member party, the win and post-battle dialogue. Reimport the new source before further overlapping edits.

### Screenshots and examples

![Choose tile, team and battle dialogue](../../dist/manual-img/qol-r213-trainer-team.png)
*The selected tile is blue. The synthetic trainer has a level 12 Practicefox, with challenge, defeat and post-battle dialogue entered.*

_Capture: Studio v4.83.2 · unreleased R213 trainer placement, actual hosted mobile synthetic exercise (bb93094)_

![Review the queued placements](../../dist/manual-img/qol-r213-trainer-queued.png)
*Two new trainers at (3,4) and (5,4) are queued independently with one Pokémon each. They are facing the shared approach tile. Open Review & build and export source before native playtesting.*

_Capture: Studio v4.83.2 · unreleased R213 trainer placement, actual hosted mobile synthetic exercise (bb93094)_


> This is a limited reviewed source profile, with six reserved native trainer slots before any additions. Existing trainers, save layout and hard mode are not changed. The Gambler option uses the native Gamer class and stock graphics.
>
> The source export only queues the supported changes. Native gameplay must still be tested. If a map has shared events, unsupported elevation, no legal approach or no free reserved slot, the tool refuses the placement.

## Add a hidden item or a daily collectible rock
<a id="source-hidden-items-draft"></a>

A hidden item is not an item-ball sprite. You choose the map cell and the item, and Studio creates a native background event. It allocates a dedicated collection flag, so collecting one item cannot make another disappear.

**Why it works this way.** A daily collectible needs a native clock rule, not a script that gives the same item every time you press A. The reviewed hybrid source clears only the daily collection flag on the real day-change path, and starts the native clock on first interaction if early Kanto has never done so.


### Pick a cell and set the collection rule

1. Attach the reviewed mixed-layout decomp source. Open Engine & source, then Source maps. If you have just placed a rock or moved a doorway, export and reattach that source first.
2. Select the map and tap the rock or ordinary ground cell. Open Hidden items and map display name. Check the selected coordinates. There must be a walkable adjacent tile at the same native elevation.
3. Search the ordinary item catalogue and choose the item. Set how many the player obtains, then choose Once per save or Once each RTC day. Key items and unsupported native item slots are not listed.

![Choose the hidden item and its availability](../../dist/manual-img/qol-r214-hidden-item-form.png)
*The practice form shows how the native day-change option differs from a once-per-save item. An invalid or occupied cell is refused before queueing.*

_Capture: Studio v4.83.2 · unreleased R214 hidden-item tools, actual hosted mobile synthetic exercise (45aafb8)_


### Queue the items and display name

4. Tap Queue item at selected cell. You can add a second item on the same map with a separate native collection flag. An occupied cell, warp, unsupported behaviour or already-used flag is refused.
5. For a newly added map, enter a short display label and queue it separately. This changes the popup, not its underlying location section. Rock Tunnel can still use the Power Plant magnetic evolution location.

![Review both queued item events and the popup name](../../dist/manual-img/qol-r214-hidden-item-queue.png)
*The two items have separate collection rules. The map popup name is independent of the underlying location.*

_Capture: Studio v4.83.2 · unreleased R214 hidden-item tools, actual hosted mobile synthetic exercise (45aafb8)_


### Export, reattach and test the native game

6. Use Undo/Redo or remove a queued item if needed. Open Review & build, export the source and reattach it. The source map panel shows the installed item coordinates and daily or once-per-save rules.
7. Rebuild and walk to the rock. Confirm one item is given, the second interaction does not give another, and the saved state persists on Continue. For a daily item, test the native RTC day change; a one-off Magnet must not respawn when the Stone does.

![Inspect both installed items after exporting and reattaching](../../dist/manual-img/qol-r214-hidden-item-installed.png)
*The reattached synthetic practice map shows the native background event markers and installed label. Additional collection flags are not guessed.*

_Capture: Studio v4.83.2 · unreleased R214 hidden-item tools, actual hosted mobile synthetic exercise (45aafb8)_


> This reviewed source profile reserves two append-only campaign item flags in a single map. It will not guess additional unused IDs after export. Reattached authored items are visible but further flag allocation needs a new reviewed source profile. You can combine a reviewed trainer on another map in the same export; for a trainer and item or popup on the same map, export and reattach the trainer first so the exact map-event binding is checked again.
>
> Native hidden items use the ordinary item-pickup script and support existing Itemfinder logic. The daily option uses the native RTC day-change system and does not reset an already initialized clock. If the RTC is invalid, the item can be collected once until native time is initialized.
>
> The actual Yellow western Rock Tunnel example was verified with Thunder Stone on the large central native rock, hidden Magnet on a rubble cluster, same-day and cold refusal, and an emulator-controlled one-day native clock advance. The popup is display-only and magnetic evolutions remain unchanged.

## Change encounters in a cave you have already built
<a id="source-reattached-cave-land-draft"></a>

You do not have to delete and recreate a cave to adjust its wild Pokémon. Once the new native cave has been exported and reattached, the source Wild encounters workshop recognises its actual existing twelve land slots.

**Why it works this way.** The game uses the original twelve fixed slot percentages, separately from the encounter rate. Studio checks the cave ID, map/layout registry, native scripts, land floor and all earlier encounter rows before changing anything.


### Open the installed cave table and edit its slots

1. After building a linked cave with land encounters, export and reattach the source ZIP. Open Engine & source, then Source maps and choose your cave. Tap Open this map’s wild encounters. You can also find the cave under Wild encounters.
2. Check the installed rate and each slot’s original weight. Search for a Pokémon by its readable name, then set the minimum and maximum levels. Level 0, reversed ranges and unrecognised species are refused.

![Change the native rate and first slot level](../../dist/manual-img/qol-r215-existing-cave-land.png)
*The actual synthetic practice table is open from an already-authored cave. The rate is 8 and first slot maximum level 9, with original weight still 20%. The practice fixture has no Pokémon artwork.*

_Capture: Studio v4.83.2 · unreleased R215 reattached cave encounters, actual hosted mobile synthetic exercise (79082f6)_


### Queue, export and confirm the reattached source

3. Tap Queue land table. If you want to change the overall encounter frequency, change the native encounter rate without altering the fixed slot percentages. Undo, redo or remove the queued change as needed.
4. Open Review & build, export and reattach. Check that the same cave shows the updated rate and slots, then rebuild to test actual encounters. The existing layout, ordinary script and other encounter tables are unchanged.

![Confirm installed values after a second source reattachment](../../dist/manual-img/qol-r215-existing-cave-confirmed.png)
*After exporting and attaching the updated ZIP, rate 8 and max level 9 are still present. The earlier native map entries remain unchanged.*

_Capture: Studio v4.83.2 · unreleased R215 reattached cave encounters, actual hosted mobile synthetic exercise (79082f6)_


> This is a reviewed hybrid-cave table binding, not general editing of every hybrid route or arbitrary encounter weights. It recognises one exact appended cave and refuses a changed native registry or earlier table. If the engine/source profile changes, Studio will need another review.
>
> The verified private Yellow Rock Tunnel example changed one slot’s maximum level and rate 7 to 8 in a disposable export. All 645 earlier native rows remained unchanged. Those experimental values are an editor test, not a released change to that cave.

## Move a linked cave to a sideways entrance
<a id="source-west-mouth-draft"></a>

Painting a hole is not enough to make a directional entrance. The reviewed west-mouth tool binds the existing native reciprocal warp pair together, uses the native west-arrow rule, and keeps the same native map and warp IDs.

**Why it works this way.** A sideways door opens when the player presses left while standing on the threshold. Both endpoints arrive facing east. The tool reuses installed reviewed side-mouth art or safely appends a palette-indexed cliff opening and matching interior WEST arrow from the attached source, without overwriting existing native graphics or palette.


### Select a real linked cave and its west wall

1. Export and reattach ordinary map painting first. Choose the route that already has a reciprocal linked cave, using the reviewed Lavender Town and Rock Tunnel tile banks. In Engine & source, open Source maps and select the route.
2. Open Reviewed west-facing cave entrance. Choose the linked native cave. Enter the route and cave target coordinates; you can pick the route cell from the map and tap the native cave overview under Pick cave cell visually. The intended target is a solid west-facing cliff or wall tile, with accessible native ground immediately to its east.

![Pick the native west cave wall visually](../../dist/manual-img/qol-r216-west-mouth-picker.png)
*The practice map uses independently generated flat-colour tiles. Tap the west wall to select coordinates without painting anything.*

_Capture: Studio v4.83.2 · unreleased R216 reviewed west cave mouth, actual hosted mobile synthetic exercise (92f8597)_


### Restore the old threshold, preview and queue both endpoints

3. When moving an existing endpoint, choose a blocked restoration donor within two cells of the old entrance. This restores the old threshold rather than leaving a walkable doorway without a warp. The remaining authored map tiles and events are retained.
4. For the original northern doorway in the reviewed west-cliff pattern, the optional southern notch repair may restore the exact two known cliff cells. It refuses any other pattern.
5. Tap Preview both native endpoints. The yellow border highlights the exact selected cells and the old/new native art. Check the direction and destination coordinates. Queue the reviewed entrance, then use Undo/Redo or remove the queued change as needed.

![Compare both actual source artwork endpoints](../../dist/manual-img/qol-r216-west-mouth-preview.png)
*Yellow outlines mark the synthetic practice target. The reviewed route opening and cave floor arrow are shown before and after at native tile scale. Both native warp indices are kept.*

_Capture: Studio v4.83.2 · unreleased R216 reviewed west cave mouth, actual hosted mobile synthetic exercise (92f8597)_


### Export, reattach and test both directions in the native game

6. Export the source, reattach and rebuild. Walk east of the new threshold, press left, and check the native arrival faces east. Walk back to the other threshold and press left to return. Leave/reload a route loaded in an older save before checking its new art.

![Reuse the indexed art after an export and source reattachment](../../dist/manual-img/qol-r216-west-mouth-reattach.png)
*This second practice relocation reuses the exact installed side-mouth graphics and changes only the two native map/layout files at each endpoint. The existing warp IDs remain the same.*

_Capture: Studio v4.83.2 · unreleased R216 reviewed west cave mouth, actual hosted mobile synthetic exercise (92f8597)_


> This reviewed profile handles an existing reciprocal linked cave and exact native WEST-arrow behavior only. It does not guess unreviewed east-facing graphics or a differing bank. It will refuse an occupied target, blocked east approach, wrong paired warp, missing original graphics or previously used append allocation.
>
> The initial append is derived only from the attached indexed source pixels. Reattaching a source that already contains the reviewed bank reuses the same two metatile IDs. Unchanged native palette and old tile bytes were checked against the native C25 cave; the generated deterministic PNG compiles to the same native 4bpp tile bytes.

# Part 3. Make it a game

## Events, NPCs and dialogue
<a id="events"></a>

Events are what make a map alive: people to talk to, things to trigger, shops, puzzles.


### Add an event and its behaviour

1. In the Map editor, choose Events and tap the map to place a pin.
2. Choose what it is: an NPC, a trigger, a sign, a shop, an interactive object. Start from a preset if one fits.
3. Write the dialogue. Add movement paths if the NPC walks.
4. Add conditions using flags and counters so the event only happens at the right time, or only once.
5. Preview it in the playtester. For a quick check without a ROM, open More map tools → Quick play check and walk onto the trigger, or face the tile and press A. A · Scroll line keeps the previous second line visible; A · Next page opens a new box. Check subsequent actions too.

![Event tools](../../dist/manual-img/script-tools.gif)
*Visual scenes, quest templates and the event editor.*

_Capture: Studio v4.74.5 · original manual capture_


### Import or share an authored event as JSON

Portable JSON imports editable event data rather than raw native scripts. Linked art and other project references are not bundled. Native choice, reward and saved progress were verified on the exact reviewed US FireRed 1.0, LeafGreen 1.1, Emerald 1.0, Ruby 1.1 and Sapphire 1.2 ROMs; compatibility is checked separately for each target.

1. Open the target map, then Events → Manage / import JSON → Import event JSON. Choose a version 1 PokéBacon event JSON file.
2. Confirm the destination map and coordinates, review the actions and named progress flags, then Add new event. Existing events are not replaced.
3. Find the added event in Events & triggers and choose Export JSON to share or reuse it. Save an editable project too.
4. Compile a separate playable ROM, read the compatibility review, and test the event in your emulator. Numeric species, item and trainer IDs must match the target game.

> Turn Events on in the three dots menu to see outlines.
>
> Dialogue in the ROM can be changed from Projects, then ROM dialogue.

## Draw a character’s dialogue mugshots
<a id="dialogue-mugshots"></a>

Your character’s dialogue mugshot has a separate sprite page to the trainer battle art. Draw your own expressions, then choose which one appears beside each line of dialogue. Use the regular event and scene tools to preview your artwork. For playable source changes, there is also a separate, limited native dialogue tool for two reviewed Heart & Soul-derived campaign dialogue calls.


### Draw the artwork and choose your speaker

1. Open Sprite Workshop, choose a character group (or make a new Character group), then open the artwork group menu and choose Add dialogue mugshot. You can also open NPC Workshop, choose a character and Add & edit the Dialogue mugshot page.
2. Each expression is 64 × 64 pixels and shares a dedicated 16-colour palette, including index 0 for transparency. Pick Neutral, Happy, Angry, Sad or Surprised in the artwork group menu. Draw the expression or use File → Import / resize picture. Keep the existing palette when importing another expression so you do not recolour the previous ones. Save the group.
3. Open or make an event or visual scene. Add Show dialogue, write the line, expand Speaker mugshot · optional, and select the character, expression and side. Only expressions with artwork are available. Select No mugshot to hide it for that action.

![Choose the expression and side](../../dist/manual-img/dialogue-mugshot-practice-01-preview.png)
*This made-up practice character has Happy selected on the right; the actual edited sprite is shown beside the text.*

_Capture: Studio v4.80.0 · unreleased mugshot workspace draft, actual phone-size cropped synthetic practice art_


### Preview the action and save the project

4. Save the event and try Quick play check or Preview sequence. Save an editable project JSON to keep the artwork and its dialogue references together. A portable event JSON requires the matching sprite group in the destination project.

![Check the expression during Quick play](../../dist/manual-img/dialogue-mugshot-practice-02-play.png)
*The next dialogue action uses the Neutral expression on the left. Choosing No mugshot for the following action hides the portrait.*

_Capture: Studio v4.80.0 · unreleased mugshot workspace draft, actual phone-size cropped synthetic practice art_


### Export reviewed native source dialogue

5. For a supported source project, open Engine & source → Source dialogue. Choose the reviewed map and dialogue call. Expand Speaker mugshot · optional, select the character, expression and side, and queue dialogue. The native option only appears for the two exact reviewed calls.
6. Open Review & build and export the source ZIP. Rebuild with the correct target and walk through the dialogue in-game. The artwork should appear above the dialogue box and clear after acknowledgement. Keep the original source ZIP and editable Studio project for further edits. If you reattach the generated source, its already-installed mugshot code is preserved, but the original reviewed source is required to change those generated wrappers.

![Preview the native field placement](../../dist/manual-img/source-native-mugshot-practice.png)
*The practice portrait is shown in the left corner of the 240 × 160 field, above its dialogue box. The actual overworld is omitted.*

_Capture: Studio v4.80.0 · unreleased R187 reviewed native dialogue tool, actual phone-size layout with synthetic practice portrait and text_


### Add an authored native dialogue NPC

7. To use your own dialogue rather than edit an existing call, make a repeatable Interact event in Events. Add 1–8 Show dialogue actions; at least one must use a drawn mugshot. Save the event. The native version supports ordinary dialogue only, not a one-time event, choices, movement or battles.
8. Attach the reviewed source and open Engine & source → Source dialogue → Add authored dialogue NPC. Choose your saved event, native map, free X and Y cell and existing native NPC appearance. This adds a new solid NPC without replacing any story character. Queue new dialogue NPC, then Review & build. Existing warps, triggers and occupied or roaming cells are refused.
9. Rebuild and talk to the NPC. A or B advances the text. In the practice event the portrait changes sides with the next dialogue and disappears for the plain third line. Repeat the interaction and enter/exit a nearby door to check that the portrait remains cleared after dialogue.

![Native dialogue NPC queued](../../dist/manual-img/source-authored-npc-practice.png)
*My synthetic repeatable talk event is queued at a free native map cell. Existing native story objects are unchanged.*

_Capture: Studio v4.80.0 · unreleased R188 authored native dialogue NPC, actual phone-size queued synthetic event_


> Native proof: left and right portraits rendered and cleared in the two reviewed default dialogue calls in the Heart & Soul-derived PikaYellow source. The actual sprite editor export matched all six native-tested source inputs byte-for-byte, including the indexed artwork. New repeatable authored talk NPCs are additionally supported only on the two reviewed native maps. Actual native left/right/plain dialogue, B acknowledgement, repeat and normal house warp were tested. Generic visual scenes, other source versions, arbitrary scripts and raw ROMs still refuse mugshot compilation. Unexpected external script interruption has not been separately native-tested. The existing trainer front and backsprite roles are unchanged.

## Use a credited community mugshot reference
<a id="community-mugshot-references"></a>

If I want to start from community mugshot art rather than draw a character from scratch, Studio has a searchable source-reference catalogue. These are links and reported credits, not preloaded artwork. Studio does not download the images.


### Find and verify the source reference

1. Open Sprite Workshop, choose the character and the Dialogue mugshot expression you want to edit. Open File, then Community mugshot references. Search by character or contributor, or filter by generation and image-link versus credit-only sources. Each named character has one canonical reference.
2. Select a name and read the source credit, permission and availability. Some older image links could not be checked, and some credits are uncertain or disputed. Open the source post or original image reference yourself if you want to check it. Credit-only entries link to the named source but do not guess which anonymous image is theirs. Collections are listed separately.

![Check the source and reported credit](../../dist/manual-img/community-mugshot-practice-source.png)
*The source card explicitly identifies the uncertain individual artist, link verification and permission caveat. Use only a local PNG you have permission to use.*

_Capture: Studio v4.80.0 · unreleased R190 community source references, actual phone-size source-credit view; no artwork fetched_


### Import your own local PNG and keep its credit

3. After checking the source and permission, select your own local 64 × 64 PNG. Studio checks the actual pixels, not the source thread’s format claim. If the image has a solid background, choose its exact colour to make transparent, or keep the existing transparency. The palette must fit up to 15 opaque colours plus transparency. Semi-transparent edges or too many colours need fixing in the normal sprite tools first.
4. Confirm that you checked the local file and permission, then tap Import local PNG. This replaces the selected expression’s layers, not the other expressions. The preview reports the colour count and preserves colours already used by the other expressions and their editor layers. Use Undo or Redo as usual.
5. Use Frame source credit to copy the recorded attribution. Edits keep the source reference. The editable project and sprite-group ZIP preserve the per-expression credit; the group ZIP includes a mugshot-source-credits.txt note, and source ZIP export includes a visible credit note as well. This does not grant permission to redistribute artwork.


> No third-party artwork is bundled, fetched or automatically cached. Link availability, original artist and palette suitability were not individually verified during the index audit. Do not treat a source link as a licence to redistribute.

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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_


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

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.5 · original manual capture_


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

_Capture: Studio v4.74.6 · refreshed manual capture_

![Engine and source, loaded](../../dist/manual-img/engine-source-loaded.png)
*After importing a source project. The tabs are Features, Sprites, Music and Review & build.*

_Capture: Studio v4.74.6 · refreshed manual capture_


### Adjust the source features and sprites

4. Make your edits.
5. Check the tabs: Features (switches), Sprites (replace source art), Music (replace a source song) and Review & build (what will change). Then choose Build ROM here and start the build. The first build downloads the compiler (about 41 MB) and a ready-made build of the matching game (up to about 51 MB). After that it works offline.

![Features tab](../../dist/manual-img/src-features.png)
*Features: switches and settings the project exposes.*

_Capture: Studio v4.74.6 · refreshed manual capture_

![Sprites tab](../../dist/manual-img/src-sprites.png)
*Sprites: replace source art.*

_Capture: Studio v4.74.6 · refreshed manual capture_


### Review your edits and start the build

6. Watch the status line for "Starting from the … build" and a match near 100%. Only your changes are compiled.

![Music tab](../../dist/manual-img/src-music.png)
*Music: replace a source song with a Music Studio track.*

_Capture: Studio v4.74.6 · refreshed manual capture_

![Review and build](../../dist/manual-img/src-review-build.png)
*Review & build: what will change, and Export source project ZIP.*

_Capture: Studio v4.74.6 · refreshed manual capture_


### Save the compiled game or edited source

7. When it finishes, save the ROM or open it in the playtester.
8. Export source project ZIP keeps the edited source.

![Build ROM here](../../dist/manual-img/build-rom-here.png)
*Build ROM here compiles on the device.*

_Capture: Studio v4.74.6 · refreshed manual capture_

![Tour](../../dist/manual-img/workspace-tour.gif)
*A quick tour of the workspaces.*

_Capture: Studio v4.74.6 · refreshed manual capture_


> On compatible pokefirered source, Features → Starting options can start new games in National Mode, enable direct-use held trade items, add a Link Cable or turn on a one-hour gameplay clock for Eevee’s day/night evolutions. Rebuild to apply. The clock does not change lighting, use phone time or add timed encounters.
>
> If the starter cannot be loaded, the build stops and tells you. Choose Build from scratch only if you want a full compile. It can take hours on a phone.
>
> The Android app can only download the compiler and starter builds, and only from the published page.
>
> Create expanded FireRed ROM (same screen) makes a separate ROM from a clean FireRed USA 1.0 with the Expanded FireRed pack. Start a new game for its save layout.

## Replace a source song with your own music
<a id="source-music-practice"></a>

If you’ve made a track in Music Studio, you can replace an existing song in a supported source project without manually editing all the notes and instruments.

**Why it works this way.** Different projects build their music from different folders. Studio checks the source Makefile so the new music actually gets included when you build the game.


### Import a track

1. Import your source ZIP under Engine & source. Make or import a track in Music Studio using your own music or music you have permission to use. For this example I’ve imported a simple practice music pack.

![Import your music](../../dist/manual-img/source-music-practice-01-library.png)
*I’ve imported a basic practice track into Music Studio.*

_Capture: Studio v4.80.0 · unreleased source music path fix, actual phone-size synthetic practice project_


### Choose the source song to replace

2. Go back to Engine & source, open Tools and select Music. Choose your Music Studio track and the source song it should replace. Check the reviewed source output path, then tap Bind song.

![Bind the track](../../dist/manual-img/source-music-practice-02-bind.png)
*Select the track and the source song you want to replace. The reviewed output directory is listed.*

_Capture: Studio v4.80.0 · unreleased source music path fix, actual phone-size synthetic practice project_


### Review, export and playtest

3. Open Review & build. Check the song table change and the new assembly file. In this example the new file is asm/mus_studio_0.s. Some supported projects use sound/songs/ instead. Export source project ZIP to keep the edited source.
4. Rebuild using the toolchain supported by your project, then playtest the actual scene or map that uses the song. A compiled track is not the same as checking how it sounds in the game.

![Review your edits](../../dist/manual-img/source-music-practice-03-review.png)
*The existing song table is modified and a new assembly file is added.*

_Capture: Studio v4.80.0 · unreleased source music path fix, actual phone-size synthetic practice project_


> If Studio cannot verify the assembly folder, it won’t bind the song. This is to avoid exporting a track that your source build silently ignores.
>
> Replacing one slot does not automatically change other scenes or alternate sound systems. Check which song your scene actually calls.
>
> The screenshots show a small synthetic source exercise, not a playable game.

## Fit dialogue to the actual native text box
<a id="source-dialogue-layout"></a>

You can fit quite a lot of text on a line in a GBA game, but not every letter is the same width. Studio can check the actual font and box for reviewed source projects. It now checks every page even if you are looking at a different page in the preview.


### Find and correct the overflow

1. Open Engine & source, attach a supported source ZIP, then Tools → Source dialogue. Select the map and the existing dialogue you want to edit. The original event, movement and conditions are kept.
2. Type your text. Enter or New line starts another line; New page starts a separate box; Scroll line continues a two-line box. If the source font is reviewed, Studio compares each line to the native width, keeping room for the arrow.
3. A warning identifies the page and line even if you are previewing another page. Shorten the text or tap Auto-fit lines, which explicitly refits the lines while keeping page breaks. If it cannot size a game-text token safely, it tells you rather than guessing.

![A line on the second page is too wide](../../dist/manual-img/dialogue-layout-practice-01-warning.png)
*The preview is still showing the first box, but the warning identifies page 2, line 1. This is intentionally oversized practice text.*

_Capture: Studio v4.80.0 · unreleased dialogue layout update; actual phone-size composer cropped to synthetic practice text_


### Preview and queue the corrected text

4. Use Next or Scroll line to inspect each preview step, then Queue dialogue. A known overflowing edit is refused rather than saved, but an untouched original stays intact. Review & build and export, rebuild, then check the dialogue in the actual game.

![Use Auto-fit lines for a readable message](../../dist/manual-img/dialogue-layout-practice-02-fitted.png)
*The new page remains separate. Scroll line keeps a longer message moving inside the two-line box.*

_Capture: Studio v4.80.0 · unreleased dialogue layout update; actual phone-size composer cropped to synthetic practice text_


> The 208-pixel example uses a reviewed source font and box. Other games or source profiles may have different dimensions, and dynamic text without a reviewed width remains unmeasured.
>
> The screenshots are cropped to the real composer and show only made-up practice text.

## Yellow Heart & Soul: import source and change Oak’s intro Pokémon
<a id="yellow-intro"></a>

I’m using Yellow Heart & Soul as a real example of how to develop a ROM hack in Studio. It’s a combined FireRed and Heart & Soul source project, so the first thing I want to do is attach that source, and then replace the Pokémon that Oak releases during the introduction.

**Why it works this way.** A source project is different to a normal .gba. Studio queues the changes you make and can export a new source ZIP, so you still have the original source if anything goes wrong. These controls are only available for reviewed source projects.


### Getting started with source

1. Open Workspaces, choose New project, enter a name and tap Create project. Your old project stays in Saved projects.

![Start a project](../../dist/manual-img/yellow-01-new-project.png)
*Give your hack its own project.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Attach the source project

2. Tap the workspace button and scroll down to Engine & source. Choose Import ZIP and select your source project ZIP. The Import project option on the main screen is for .pokebacon.json backups, not source ZIPs. You don’t need to extract the source by hand.
3. Wait for the file count to appear at the bottom of Features. In this example I have 37,186 source files.

![Engine & source in Workspaces](../../dist/manual-img/yellow-02-source-workspace.png)
*Scroll down to Engine & source.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Attach a source ZIP](../../dist/manual-img/yellow-03-import-source.png)
*Import ZIP attaches the game source, not a finished ROM.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Change Nidoran to Pikachu

4. Look for Intro Pokémon under Features. Choose a Pokémon from the dropdown. I’m changing Nidoran to Pikachu. This is the Pokémon Oak releases in the opening, not the Pokémon you receive as your starter later. It uses the selected Pokémon’s native cry.

![Intro Pokémon before the edit](../../dist/manual-img/yellow-04-intro-before.png)
*Yellow Heart & Soul originally has female Nidoran in the FireRed-style introduction.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Intro Pokémon changed to Pikachu](../../dist/manual-img/yellow-05-intro-pikachu.png)
*Pikachu is now selected. This is a source edit, not a starter change.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Save, export and check it

5. Tap Review & build. For this change it should show one file: src/oak_speech.c. Choose Export source project ZIP to keep a copy of your changes, or Back up original source ZIP for the unchanged source.
6. Back up your editable PokéBacon project too. Reopen the project and go back to Engine & source → Features to check that Pikachu is still selected.

![Review the source change](../../dist/manual-img/yellow-06-review.png)
*Review & build shows the one changed file and explains the custom build limitation.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Pikachu remains selected](../../dist/manual-img/yellow-07-reopened.png)
*Reopen the project and check the selection is still there.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Check the revised opening in the native game

7. If the animated front sprite clips the dialogue, choose Base frame 0 and Custom · above dialogue (X72, Y80 for Pikachu). Queue opening display. After building, check the actual game.

![Opening in the native game](../../dist/manual-img/yellow-scene-native-intro.png)
*Base frame 0, positioned above dialogue after the actual build.*

_Capture: Native gameplay · authored with Studio v4.79.3 (unreleased Yellow development builds R143–R146)_


> If Intro Pokémon isn’t available, your source or app version may not support that setting. The app won’t guess where to write it.
>
> Yellow Heart & Soul has a custom build target. Studio can import and export this source, but the in-app compiler doesn’t yet support the combined campaign’s custom map and generator tools. Don’t build it as stock Heart & Soul.
>
> I verified the source export and reopened the same project. Only the intended species line changed in this example. The later revised opening was also verified in the native game, with the base Pikachu frame above the dialogue. The cry and subsequent cutscene are separate steps.

## Yellow Heart & Soul: change a Pokémon’s cry
<a id="yellow-cry"></a>

Now that Oak releases Pikachu in the introduction, I want it to use the cry from Pokémon Yellow. I’m going to replace the cry itself rather than add a sound effect to that one scene. That way, Pikachu can use the new cry elsewhere as well.

**Why it works this way.** A number of Pokémon and forms can use the same cry slot. You want to check which ones will be affected before making the change. Replacing the sample isn’t the same thing as changing how the engine pitches it in battle.


### Find and listen to the original cry

1. Open your source project, then go to Engine & source → Tools. Search for cry and select Pokémon cries.
2. Search for the Pokémon you want to edit. Select Pikachu · CRY_PIKACHU in this example. Check the source path and the list of forms sharing that cry.

![Find the cry editor](../../dist/manual-img/yellow-01-cry-tools.png)
*Search for cry in the Engine & source tools.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Preview the original cry](../../dist/manual-img/yellow-02-cry-original.png)
*Find Pikachu and check which forms share the same cry.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Import and adjust the replacement

3. Tap Preview to listen to the original. Choose Import WAV and select a short recording or an audio clip you have permission to use. Studio accepts mono or stereo 8/16-bit PCM WAV files up to 3 seconds, and converts them to mono at 10,512 Hz for this source profile.
4. You can preview the imported clip, trim it, change its gain or pitch, reverse it or normalise its volume. Tap Apply audio edits if you adjust those settings. For this example I’m preserving the original clip without further effects. The imported preview is not saved as a source edit yet.
5. If other forms share that slot, check the list and tick the confirmation to replace the whole shared cry. Tap Queue cry replacement.

![Import the replacement cry](../../dist/manual-img/yellow-03-cry-import.png)
*The waveform is a preview. It hasn’t been queued yet.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Confirm a shared cry and queue it](../../dist/manual-img/yellow-04-cry-confirm.png)
*Check the list of Pokémon and forms before replacing the whole slot.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Review, export and reopen

6. Open Review & build. In this example the file I’m changing is sound/direct_sound_samples/cries/pikachu.wav. The earlier intro Pokémon change should still be listed too. Export source project ZIP, and keep an editable project backup.
7. Reopen the project, find Pikachu again and check that it says Replacement queued. On a supported build, rebuild and test the cry in the game.

![Review the source edits](../../dist/manual-img/yellow-06-cry-review.png)
*The cry WAV and the introduction species change are listed separately.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Check the queued replacement](../../dist/manual-img/yellow-07-cry-reopened.png)
*The replacement is still there when the project is reopened.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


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

_Capture: Studio v4.79.3 · unreleased R143 draft_

![Sample the original path edge](../../dist/manual-img/yellow-grass-visual-02-sample-left-edge.png)
*Tap Eyedropper and then the left path tile. Studio switches to Paint with that tile selected.*

_Capture: Studio v4.79.3 · unreleased R143 draft_


### Move the path edge before painting

3. Tap the tile directly beneath it. Leave Copy sampled collision and elevation too unticked. This keeps the existing walkable tile settings.
4. Tap Eyedropper again and sample the right-hand edge tile. Paint it directly below itself as well. Tap Queue map changes before changing maps.

![Move the left path transition down](../../dist/manual-img/yellow-grass-visual-03-paint-left-edge.png)
*Tap the tile directly below the sampled edge.*

_Capture: Studio v4.79.3 · unreleased R143 draft_

![Move the right path transition down](../../dist/manual-img/yellow-grass-visual-04-paint-right-edge.png)
*Repeat for the right-hand tile. Queue the map before switching to the route.*

_Capture: Studio v4.79.3 · unreleased R143 draft_


### Sample and paint the grass

5. Choose Route1_Frlg from the source map dropdown and tap Show source graphics. Tap Eyedropper and sample an existing tall grass tile.
6. Return to PalletTown_Frlg, tap Show source graphics and choose Paint. Studio retains the brush from Route 1 because the matching primary tileset is compatible. Paint the original top two path-edge tiles with the grass.

![Sample the grass from Route 1](../../dist/manual-img/yellow-grass-visual-05-sample-grass.png)
*Choose Eyedropper and tap its existing tall grass.*

_Capture: Studio v4.79.3 · unreleased R143 draft_

![The path now meets the grass](../../dist/manual-img/yellow-grass-visual-06-finished-grass-path.png)
*Back in Pallet Town, paint the top two tiles. The original path edge is still there, one row below.*

_Capture: Studio v4.79.3 · unreleased R143 draft_


### Set the walking rule

7. Check the result: two grass tiles at the top, and the original path transition immediately below. Painting an image isn’t the same as marking a tile as encounter grass. Tap Rules, then Walking rules → Encounter grass. Tap both grass tiles.
8. The native behaviour should say Encounter grass. In this example the grass I sampled already had the correct native rule, so Studio doesn’t need to change the underlying tile or shared tileset. Turn on Show walking rule overlay to check both cells.

![Set the walking rule](../../dist/manual-img/yellow-grass-visual-08-encounter-rule.png)
*Rules → Walking rules → Encounter grass. The sampled tile already has native tall grass behaviour.*

_Capture: Studio v4.79.3 · unreleased R144 draft_

![Check the encounter grass overlay](../../dist/manual-img/yellow-grass-visual-09-rule-overlay.png)
*Both tiles are flagged as encounter grass. The coloured overlay is only an editor aid.*

_Capture: Studio v4.79.3 · unreleased R144 draft_


### Check and export the map

9. Tap Queue map changes. Open Review & build and Export source project ZIP. If you want random encounters, set up the map’s land encounter table separately. The Oak event itself is a separate coordinate trigger.

![Review the source export](../../dist/manual-img/yellow-grass-visual-07-review-grass-export.png)
*This edit changes only Pallet Town’s map.bin.*

_Capture: Studio v4.79.3 · unreleased R143 draft_


> You can choose Used on this map or All assigned metatiles in the graphical palette. If the destination uses a different tileset, Studio will only retain a compatible brush.
>
> For a longer straight stretch, I can use Eyedropper to sample a tile, tap Line, then tap the start and end. It snaps to a row or column unless I enable diagonal lines. I keep Copy sampled collision and elevation too unticked unless I actually want to copy those rules. If a line, bucket fill, rectangle or prefab would change a declared warp, Studio refuses the whole edit. This includes warps on other maps that share the layout. I can inspect and edit that tile individually if that is what I actually want to do. Queue map changes once I am happy with the result. Studio stops me switching maps or source tools, opening Review & build, or closing the editor if I have unqueued map changes. If I want to get rid of those changes without touching the edits I already queued, I can tap Discard unqueued.
>
> This has changed four map cells and preserved every other cell, collision and elevation value. I verified the source export. The Encounter grass rule also confirmed that the two cells were already natively flagged. A land encounter table and the coordinate triggers are separate.

## Yellow Heart & Soul: script Oak’s catching cutscene
<a id="yellow-catch"></a>

I want Oak to stop the player, notice something moving in the grass, stand in front of them, and catch the Pikachu that runs out. I’m using a reviewed catching demonstration sequence for this particular source project. The ordinary map, movement and dialogue editors do the preliminary work, and the catching sequence joins those events to a native scripted battle.

**Why it works this way.** The encounter grass, coordinate trigger, dialogue, actor movements and battle are separate things. I need to make them work together, but changing a tile should never automatically rewrite the scene that happens when you walk onto it.


### Move the trigger and edit the dialogue

1. Complete the visual grass and walking-rule lesson first. In Source maps, choose PalletTown_Frlg. Open the event selector and select the left Oak coordinate trigger. Change only Y from 1 to 0. Repeat for the right trigger. Keep X12 and X13 respectively, elevation 3, and the original condition and script. Apply event changes for each, then Queue map changes.
2. Open Tools → Source dialogue and select Pallet Town (early Kanto). Choose Oak Dont Go Out for the original warning. Use New line for the second line of the same box, New page to start a separate box, and Scroll line to continue a full textbox. Check each page with Next. Keep the original dialogue label and queue any change. Select Oak Grass Unsafe Need Mon and use Auto-fit lines. The unique wild-Pokémon warning page now appears before the rustle, and the close-call and remaining pages follow the catch. Queue it separately.

![Move the coordinate trigger](../../dist/manual-img/yellow-catch-02-trigger.png)
*Move both northern Oak triggers one tile up.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Edit the dialogue](../../dist/manual-img/yellow-r150-ui-dialogue.png)
*Use Auto-fit lines to take advantage of the native box width; keep the existing event labels.*

_Capture: Studio v4.79.3 · unreleased R150 draft_


### Prepare the original movement sequences

3. Open Tools → Source movements. Select Pallet Town (early Kanto), then Oak Enter Left. Choose walk up, Insert before End, Insert step, Queue movement. Repeat for Oak Enter Right. This compensates for moving both grass triggers one tile north.
4. For Oak Walk To Lab Left, Oak Walk To Lab Right, Player Walk To Lab Left and Player Walk To Lab Right, insert one walk down before the first step and queue each movement separately. This preserves the original route to the lab. The complete capture sequence will handle the new beginning of the walk; we aren’t changing the route in front of the building.

![Edit the initial approach movement](../../dist/manual-img/yellow-catch-03-enter.png)
*Insert a single walk up before End for each original approach.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Adjust the starting offset for the existing walk](../../dist/manual-img/yellow-catch-04-lead.png)
*Insert one walk down at the beginning. The original lab route remains unchanged.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_


### Read the cutscene and create the NPC artwork

5. Open Tools → Catching demonstration and read the Cutscene sequence. It shows message / waitmessage / delay, player retreat, Oak approach, the danger warning, rustle effect, exclamation, Pikachu’s jump and pause, Oak’s protective movement and Pikachu’s charge, followed by the battle and walk to the lab. This is the reviewed native recipe, not a general-purpose event language.
6. Tap Open Sprite Workshop. Create a new group named Professor Oak, choose Character as the template, and tap Create group. Tap the artwork group name at the top and choose Add battle back.

![Read the sequence of events](../../dist/manual-img/yellow-scene-09-cutscene-sequence.png)
*The recipe shows the six stages in the order they run.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_

![Create the character artwork group](../../dist/manual-img/yellow-scene-10-character-group.png)
*Choose Professor Oak and Add battle back.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_


### Import the four throwing frames

7. Tap File → Import / resize picture and choose the horizontal four-frame throwing PNG.
8. Choose Import exact frame sheet. Check each frame is 64 × 64 and the order is Left to right, then next row. Tap Import full-size frames rather than resizing to one frame.

![Import the artwork](../../dist/manual-img/yellow-scene-10b-file-import.png)
*Use File → Import / resize picture.*

_Capture: Studio v4.79.3 · earlier development capture (exact revision not recorded)_

![Import the exact four frames](../../dist/manual-img/yellow-scene-11-import-exact-sheet.png)
*Preserve each 64 × 64 frame and its shared sixteen-colour palette.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_


### Check the art and configure timing

9. Inspect the artwork and use the group picker to look through all four frames. Tap Save group to project. The backsprite is now available to the catching demonstration.
10. Return to Catching demonstration. In Timing and stand-back dialogue set Warning delay 85, Warning hold before rustle 120, Rustle reaction 12, Pikachu delay 32 and After catch delay 30. These are frame counts, not seconds. Start with those values and adjust after a gameplay test.

![Check the imported sprite](../../dist/manual-img/yellow-scene-12-oak-back-frames.png)
*All four poses belong to the one character group.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_

![Adjust the delays](../../dist/manual-img/yellow-r150-ui-timing.png)
*These values are in frames (roughly 60 frames per second).*

_Capture: Studio v4.79.3 · unreleased R150 draft_


### Write the warning and preview the left approach

11. Enter the new stand-back dialogue across two lines. Pikachu has already jumped out and paused when Oak stands between it and Red. The game waits for the player to advance the message before Pikachu charges.
12. Under Step-by-step position preview, choose the left trigger. Use Next step or drag the slider to see where the player (P), Oak (O) and Pikachu (K) move. Check that they stay out of blocked tiles and don’t overlap.

![Add the new dialogue](../../dist/manual-img/yellow-scene-14-stand-back-dialogue.png)
*The new warning has two visible lines.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_

![Preview the left approach](../../dist/manual-img/yellow-scene-15-left-preview.png)
*Step through each actor position.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_


### Preview the other approach and assign the poses

13. Choose the right trigger and repeat the checks. The two routes are deliberately mirrored at the grass and use the same later path.
14. Select Professor Oak as the Trainer sprite group. Set Windup to Frame 2, Swing to Frame 3, Release to Frame 4 and Idle to Frame 1. This order corresponds to my sheet; check yours if the source art is ordered differently.

![Preview the right approach](../../dist/manual-img/yellow-scene-16-right-preview.png)
*The player retreats and Oak moves to keep the player safe.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_

![Assign the throwing poses](../../dist/manual-img/yellow-scene-17-catch-frame-order.png)
*Windup 2, swing 3, release 4, idle 1 for my sheet.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_


### Queue and export the complete scene

15. Tap Queue catching demonstration. If a prerequisite is missing, go back and fix that before trying to export. The recipe sets up a level 13 Bulbasaur with Leech Seed, Vine Whip, Poison Powder and Sleep Powder, and a level 5 wild Pikachu. It preserves the player’s original party and bag rather than giving them Oak’s Bulbasaur.
16. Open Review & build, review each source change, and Export source project ZIP. This combined campaign has a special build target; rebuild it using the reviewed external build helper, not a stock Heart & Soul target.

![Queue the demonstration](../../dist/manual-img/yellow-scene-18-catch-queued.png)
*Studio checks the grass, trigger and movement prerequisites.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_

![Review the source changes](../../dist/manual-img/yellow-r150-ui-review.png)
*Export a source project ZIP before building.*

_Capture: Studio v4.79.3 · unreleased R150 draft_


### Play the native opening of the scene

17. Start a fresh game in the rebuilt ROM. Walk north into one of the two grass tiles and check that Oak’s warning appears. Watch the actors move rather than skipping the whole scene with rapid button presses.
18. Check Red retreats, Oak approaches him and starts his warning. A rustle interrupts the warning and Oak exclaims.

![Native scene begins](../../dist/manual-img/yellow-r150-native-warning.png)
*Both entrance trigger positions should lead to the same warning.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_

![Oak notices movement](../../dist/manual-img/yellow-r150-native-rustle.png)
*The native exclamation appears.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


### Watch the protective movement and Pikachu jump

19. Watch Pikachu jump out and pause. Oak steps between Red and Pikachu, gives his stand-back warning, and then Pikachu charges towards him. The battle starts when it reaches him.

![Oak steps in front](../../dist/manual-img/yellow-r150-native-reveal.png)
*Pikachu appears first, while Oak is still beside Red.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_

![Pikachu leaves the grass](../../dist/manual-img/yellow-r150-native-shield.png)
*Oak steps in front of Red and gives the warning before Pikachu charges.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


### Verify the native catch

20. Check the battle shows the imported Oak backsprite, and Bulbasaur uses Sleep Powder. The native battle menu and status indicator should show that Pikachu is asleep.
21. Let Oak catch Pikachu with a Poké Ball. Confirm the native catch result and check the return to the overworld. The subsequent lab sequence is a separate lesson. Repeat using a fresh game and the other grass tile before distributing your hack.

![The scripted native battle](../../dist/manual-img/yellow-r150-native-sleep.png)
*Pikachu is asleep after Bulbasaur uses Sleep Powder.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_

![The native catch result](../../dist/manual-img/yellow-r150-native-caught.png)
*The game reports a successful capture.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


### Watch the actual cutscene

22. Watch the native recording below to see the complete timing and choreography. The recording uses the revised left approach and preserves the actual game frames.

![Actual native cutscene playback](../../dist/manual-img/yellow-r150-native-cutscene.gif)
*One uninterrupted actual native recording from the left-hand grass trigger through lab arrival, accelerated for viewing.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


> The Catching demonstration recipe is specific to the reviewed combined Yellow Heart & Soul source. It doesn’t overwrite the native Wally tutorial.
>
> The screenshots and GIF show the actual Studio tools and native catch. The lab handoff and save/reload were also verified separately in the next lesson. A successful Poké Ball animation alone does not prove that handoff works.
>
> The underlying FRLG layer decoder was repaired separately. The revised R150 native scene uses Red, and the lab counter and bookcase layer changes preserve collision and paths. See the safe layer and warp lesson.

## Yellow Heart & Soul: the single-ball starter scene
<a id="yellow-lab"></a>

Now that Oak has caught a Pikachu, I want the player to walk up to a single Poké Ball on the table. The rival will take the Eevee, and then Oak will offer the player the Pikachu he caught.

**Why it works this way.** The cutscene and the starter are separate events. If you make a successful catch and then hand the player a completely new Pokémon, that isn’t really the same Pikachu. This reviewed sequence stages the actual captured Pokémon identity before the native battle cleans up its temporary enemy party.


### Author the one-ball scene

1. Open Engine & source → Tools → Lab arrival & starter. The editor recognises the centre ball in the reviewed lab; the other two will be hidden.
2. Click each Dialogue dropdown entry and make your edits using New line, New page and Scroll line. The stages cover arrival, invitation, rival protest and reply, taking the ball, Oak’s gift, receipt, nickname and rival challenge. You can also import your own validated sixteen-entry dialogue JSON.

![Open the starter scene](../../dist/manual-img/yellow-r150-ui-lab-dialogue.png)
*One visible centre ball, with separate dialogue stages.*

_Capture: Studio v4.79.3 · unreleased R150 draft_


### Queue and export the scene

3. Tap Queue complete lab sequence. If the catching demonstration isn’t ready, the editor will tell you rather than exporting a broken starter route.

![Queue the full sequence](../../dist/manual-img/yellow-scene-20-lab-queued.png)
*The lab editor checks the capture is queued before exporting.*

_Capture: Studio v4.79.3 · unreleased R143–R146 development draft_


### Check the counter and rival interception

4. Open Review & build and export the source ZIP. Rebuild using the reviewed custom target. Test in a fresh game: the visible centre ball should be the only one on the table. Walk up and interact with it.
5. Watch the rival intercept and take Eevee. Confirm that the player remains free to move towards Oak, and that the ball disappears from the table.

![The single visible centre ball](../../dist/manual-img/yellow-r150-native-lab.png)
*The repaired ball appears on top of the lab counter.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_

![The rival takes Eevee](../../dist/manual-img/yellow-r150-native-interception.gif)
*Actual native interaction at the centre ball, accelerated.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


### Save and cold Continue

6. Make a normal in-game Save before speaking to Oak. Wait until the saving screen disappears and the field returns. Close the emulator, reopen the same game and choose Continue. Check that the ball stays gone and the rival has already taken Eevee.

![Save before the gift](../../dist/manual-img/yellow-scene-native-save-complete.png)
*Wait until the save finishes and the field returns.*

_Capture: Native gameplay · authored with Studio v4.79.3 (unreleased Yellow development builds R143–R146)_

![Reopen the saved game](../../dist/manual-img/yellow-scene-native-cold-lab.png)
*Actual cold Continue in the lab before taking Pikachu.*

_Capture: Native gameplay · authored with Studio v4.79.3 (unreleased Yellow development builds R143–R146)_


### Receive Pikachu and start the rival battle

7. Walk back to Oak, interact and receive the Pikachu. Check that it is exactly the captured Pokémon, not a fresh copy. Start the first rival battle by heading towards the exit. Confirm Eevee and Pikachu are both level 5.

![Pikachu after a genuine cold load](../../dist/manual-img/yellow-scene-native-pikachu-gift.gif)
*Actual native receipt and first rival encounter, accelerated.*

_Capture: Native gameplay · authored with Studio v4.79.3 (unreleased Yellow development builds R143–R146)_

![First rival battle](../../dist/manual-img/yellow-scene-native-eevee-first-battle.png)
*Eevee at level 5, and the player’s captured Pikachu at level 5.*

_Capture: Native gameplay · authored with Studio v4.79.3 (unreleased Yellow development builds R143–R146)_


### Verify defeat returns to the field

8. Test what happens when the player loses, as well as when they win. They should resume the event, retain the starter and be able to leave the lab. Make an ordinary Save outside and cold Continue.

![Native exit after defeat](../../dist/manual-img/yellow-r153-native-rival-loss-exit.png)
*The player was defeated in the real rival battle, returned to the lab and walked outside normally.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


> The centre ball has a scoped object-event elevation change so it appears above its correctly rendered counter. The table tiles, collision, original path and other object data are not changed.
>
> Both the earlier and R153 integrated draft verified first Eevee battle wins, and the ordinary Save/cold Continue and captured Pikachu identity were verified. The R150 fresh-room recording verifies Red and the corrected rival foreground. The new native loss path exposed a separate engine window bug and a wild-tutorial escape rule applying to the trainer battle. Both were fixed; true defeat returned the player to the field and an ordinary lab exit and Save succeeded in the R153 native test.

## Yellow Heart & Soul: put a rare wild Pikachu in Pallet Town
<a id="yellow-encounters"></a>

The two tiles we painted now have the native Encounter grass rule, but Pallet Town didn’t originally have a land encounter table. I’m going to make it possible to find a wild Pikachu there. It should be rare, and it absolutely shouldn’t interrupt the opening.

**Why it works this way.** The walking rule determines whether the tile can trigger grass encounters. The encounter table determines which Pokémon are available and how often a battle can start. A 1% species weight would mean one in a hundred encounters is Pikachu; I want a 1% chance of an encounter, with Pikachu being the only species.


### Add a new land encounter method

1. With your source attached, open Engine & source → Tools → Encounters. Choose Pallet Town · Kanto, Grass / land.
2. Select Pikachu. Set Random encounter chance per eligible step (%) to 1, Min level to 3 and Max level to 8. Pikachu has 100% species weight because it’s the only possibility.

![Choose the encounter map](../../dist/manual-img/yellow-scene-25-pallet-encounter-map.png)
*Pallet Town, Grass / land, a new method.*

_Capture: Studio v4.79.3 · unreleased Pallet encounter + native icon draft (d8471515)_

![Configure the rare wild Pikachu](../../dist/manual-img/yellow-scene-26-rare-pikachu-setup.png)
*1% chance per eligible step, minimum 3 and maximum 8.*

_Capture: Studio v4.79.3 · unreleased Pallet encounter + native icon draft (d8471515)_


### Queue, export and test

3. Read the guard under the settings: land encounters are limited to the two new grass tiles and cannot start until Oak’s scene is complete and the player has actually received their first Pokémon. Repel and lead abilities can still suppress a battle. Tap Queue new land table.
4. Open Review & build and verify the new table and its scoped native encounter rule. Export the source project ZIP. Test the actual opening to ensure the scripted catch takes precedence, then return with a starter and check that only the two intended tiles can generate the rare Pikachu.

![Queue the new method](../../dist/manual-img/yellow-scene-27-rare-pikachu-queued.png)
*The original fishing and water tables remain untouched.*

_Capture: Studio v4.79.3 · unreleased Pallet encounter + native icon draft (d8471515)_

![Review the source changes](../../dist/manual-img/yellow-scene-28-rare-pikachu-review.png)
*The source adds a land table and a scoped encounter guard.*

_Capture: Studio v4.79.3 · unreleased Pallet encounter + native icon draft (d8471515)_


### Verify an actual rare encounter

5. Return to Pallet with your starter and take normal walking steps across the two grass tiles. At 1%, this is intentionally rare. My actual native playtest took 470 alternating controller steps before a level 8 Pikachu appeared; one run is not a statistical test of the probability.

![Actual wild Pikachu in Pallet Town](../../dist/manual-img/yellow-r153-native-rare-pikachu.png)
*A level 8 wild Pikachu appeared on the intended grass after the player received their starter.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


> The source editor supports this reviewed custom campaign table; other settings stay on their supported tools. The 1% is an exact nominal probability per eligible check rather than a 1% species slot. The combined campaign previously excluded the FireRed encounter tables at compile time. This source export now also enables the reviewed native early-Kanto tables; the separate Heart & Soul tables remain intact. Existing no-encounter flags, post-battle immunity and the starter guard still apply.
>
> The source export changed the encounter data, scoped runtime rule and reviewed generator. Original water/fishing data remained intact. In the combined native test, the FireRed encounter catalogue was present and an actual level 8 wild Pikachu appeared at the intended position.

## Yellow Heart & Soul: fix layers and keep exits working
<a id="yellow-layer-warp"></a>

Sometimes an NPC looks like part of their head is disappearing behind a table. I want to fix the tile drawing order, not move the NPC around the problem. I also want to be able to fix an exit without replacing all the tiles in other rooms that use the same artwork.

**Why it works this way.** A tile has separate artwork, behaviour, collision and elevation. A foreground layer can draw in front of a character even when the floor is correctly walkable. A declared warp also needs a compatible tile behaviour. Studio can make a local copy of the native tile, change the appropriate property, and preserve the original tile everywhere else.


### Choose the Kanto protagonist and inspect the layer

1. In Engine & source → Features, select Kanto (Red / Leaf) under Player appearance. This changes the reviewed walking and battle appearance, rather than replacing the player with an NPC.
2. Open Tools → Source maps and choose the early Pallet laboratory. Show source graphics. Select a tabletop or apron cell that is drawing over the character.

![Red appearance](../../dist/manual-img/yellow-r150-ui-red.png)
*Choose Kanto (Red / Leaf) in Features.*

_Capture: Studio v4.79.3 · unreleased R150 draft_

![Tile layering](../../dist/manual-img/yellow-r150-layer-controls.png)
*Select a cell and choose Tile layering.*

_Capture: Studio v4.79.3 · unreleased scoped native rule development draft R148–R149_


### Copy and paint only the affected tiles

3. Open Tile layering. Choose Behind characters (covered), then Copy tile and replace selected cell. The exact tile art stays the same.
4. Use Eyedropper and Paint to reuse the corresponding repaired copy on matching cells within this room. Queue map changes. Do not paint every foreground tile across the game: some are meant to appear above people.

![Copy and replace one cell](../../dist/manual-img/yellow-r150-layer-copy.png)
*The original tile is kept for every other map.*

_Capture: Studio v4.79.3 · unreleased scoped native rule development draft R148–R149_

![Queue local copies](../../dist/manual-img/yellow-r150-layer-queue.png)
*Check the selected lab cells and queue the map changes.*

_Capture: Studio v4.79.3 · unreleased scoped native rule development draft R148–R149_


### Test the visual correction

5. Rebuild and enter the room normally. Walk in front of the table and bookcases. The player and the rival should be drawn in front, while solid furniture and elevation remain the same.

![Actual native result](../../dist/manual-img/yellow-r150-native-rival-clear.png)
*The rival is now visible in front of the counter.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


### Set the exit rule and test normal travel

6. If an existing exit won’t work despite the correct warp event, choose Rules → South exit / warp. Tap the three declared south-facing rug cells in the lab. Studio checks the warp and return destination; it won’t invent a warp on an arbitrary floor.
7. Queue map changes and export. In a fresh room load, test walking out of the lab, then back in. If you cold-load an older save inside a room, the existing saved map view can still contain the old tile IDs.

![South-facing exit rule](../../dist/manual-img/yellow-r150-warp-rule.png)
*Choose Rules → South exit / warp for a declared exit.*

_Capture: Studio v4.79.3 · unreleased scoped native rule development draft R148–R149_

![Three local warp copies](../../dist/manual-img/yellow-r150-warp-queue.png)
*The new tile copies keep the artwork, collision and destination.*

_Capture: Studio v4.79.3 · unreleased scoped native rule development draft R148–R149_


### Verify all three exits in game

8. Verify each of the three declared rug positions individually, and use the outside door to re-enter the room. Confirm the same original outdoor destination each time.

![Native exit confirmed](../../dist/manual-img/yellow-r150-native-lab-exit.png)
*The player leaves via the original laboratory door; all three interior rug positions were tested.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R150 draft; actual LCD frames_


> The actual Studio layer export changed 15 lab cells, using eight new native metatiles. The exit edit only changes its three declared cells; the original art, elevation and collision are preserved. The fresh-room native visual result and all three exit positions have been verified through normal controller input. Each exits to the same original Pallet door, and the lab can be re-entered. First rival outcomes are tested separately.
>
> The wider source audit compares the actual tile and warp semantics to the donor project. A matching side apron or an intentional foreground object isn’t automatically a defect.

## Yellow Heart & Soul: refine both sides of Oak’s cutscene
<a id="yellow-oak-facing"></a>

In my earlier version, Pikachu ran down a tile to the side of Oak, and Oak kept looking north. I want it to run at Oak, with Oak standing between Pikachu and Red. There are two grass tiles which can trigger the event, so I need to adjust both versions of the scene.

**Why it works this way.** Rather than rewriting the event, I can edit its existing movement sequences. The reveal and jump are locked native actions. Keeping those actions and the original delays preserves the pacing, and changing the movement routes does not alter the dialogue, map encounter rules or catching logic.


### Retreat and left approach

1. Open Engine & source → Tools → Source movements. Choose Pallet Town (early Kanto) and Studio Retreat. Insert one walk down before face up, then queue the movement. Red now retreats four tiles instead of three.
2. Select Studio Approach Left. Remove the final walk up and move the last walk right ahead of its previous up step: right, up, up, right, up, right, up, face left. Queue movement.

![Retreat](../../dist/manual-img/yellow-oak-facing-retreat.png)
*Four walk down steps plus face up.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Left approach](../../dist/manual-img/yellow-oak-facing-approachleft.png)
*Move the last right before the upward step so Oak does not walk through Red.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Right approach and reveal

3. For Studio Approach Right, remove its final walk up: up, up, right, up, up, right, face right. Queue movement.
4. Choose Studio Reveal Left. After the locked set visible and jump down steps, insert walk left and face down, before the two existing delay 16 actions. Queue movement.

![Right approach](../../dist/manual-img/yellow-oak-facing-approachright.png)
*Remove the final walk up, keeping face right.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Left reveal](../../dist/manual-img/yellow-oak-facing-revealleft.png)
*Leave the locked reveal and jump actions. Add walk left and face down.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Mirror the reveal and direct charge

5. Repeat for Studio Reveal Right, but walk right instead. Pikachu now lines itself up before Oak steps forward. Keep the original protect movements unchanged: Oak ends facing north, Red behind him.
6. In Studio Charge Left and Studio Charge Right, select walk fast down followed by face down. Queue both. Pikachu stops directly in front of Oak instead of running beside him.

![Right reveal](../../dist/manual-img/yellow-oak-facing-revealright.png)
*Mirror the lateral step and preserve both pauses.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Left charge](../../dist/manual-img/yellow-oak-facing-chargeleft.png)
*One fast down step, then face down.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Check the right charge and Oak’s left lead

7. Choose Studio Oak Lead Left, then Studio Oak Lead Right. Remove exactly one walk down from each and queue each separately.

![Right charge](../../dist/manual-img/yellow-oak-facing-chargeright.png)
*Exactly the same direct charge.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Oak’s left lead](../../dist/manual-img/yellow-oak-facing-oakleadleft.png)
*Remove exactly one walk down.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Finish the remaining lead movements

8. Repeat for Studio Player Lead Left and Studio Player Lead Right. Red and Oak start one tile further down now, so they end up back at the original lab positions.

![Oak’s right lead](../../dist/manual-img/yellow-oak-facing-oakleadright.png)
*Remove the same one downward step.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Red’s left lead](../../dist/manual-img/yellow-oak-facing-playerleadleft.png)
*Remove one walk down, leaving the remaining path untouched.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Review the last lead and source export

9. Open Review & build. Only the Pallet Town script should be listed. Export the source ZIP and your editable project. Build using the reviewed PikaYellow build target.

![Red’s right lead](../../dist/manual-img/yellow-oak-facing-playerleadright.png)
*Repeat for the mirrored path.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_

![Review the source change](../../dist/manual-img/yellow-oak-facing-review.png)
*Only the Pallet Town script is changed.*

_Capture: Studio v4.79.3 · unreleased R166-derived movement review draft, actual Yellow source_


### Test both actual grass entrances

10. Play through the original scene from both entrance tiles. Check Oak’s facing and Pikachu’s approach, then let the actual catch and lab arrival finish.

![Left grass trigger](../../dist/manual-img/yellow-oak-facing-native-left.gif)
*Actual native controller and camera footage.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R169 source, actual LCD_

![Right grass trigger](../../dist/manual-img/yellow-oak-facing-native-right.gif)
*The mirrored actual native scene.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R169 source, actual LCD_


> Both actual R169 native controller runs used the same genuine pre-grass save (the right run walked to the other tile normally). Oak faced the Pikachu on both routes; both captured the actual level 5 Pikachu and reached the original lab entrance, without changing the original save. The GIFs show the actual approach; the capture and lab progression were checked separately through the full native run.

## Yellow Heart & Soul: review declared warps and repair doorways
<a id="yellow-doorway"></a>

The lab exit wasn’t the only entrance with an issue in this combined game. I wanted a way to check the actual warp tiles across the game, instead of waiting until I walked into a broken door.

**Why it works this way.** A map can have a valid warp event but a normal tile that does not trigger it. That doesn’t mean all normal tiles next to warps should be changed. Some are intentional side aprons, scripted gates or places where you land after coming through a different warp. The review shows candidates without writing to the source.


### Review the map and choose a repair

1. Open Source maps, select the appropriate map and show its native graphics. Under Rules choose Review declared warp tiles. This is a read-only list of the declared warps and their current tile behaviours.
2. Check which cells are actually meant to trigger a doorway. In the Cinnabar laboratory, the three room entrances each have a unique reciprocal exit and a walkable approach. The native art matches a working non-animated doorway elsewhere in this source.

![Review declared warps](../../dist/manual-img/yellow-doorway-06-doorway-review-before.png)
*The Cinnabar lab has six declared warps, five worth reviewing before the repair.*

_Capture: Studio v4.79.3 · unreleased native doorway development draft (R150 base)_

![Choose Non-animated doorway](../../dist/manual-img/yellow-doorway-07-doorway-rule.png)
*Tap the actual doorway cell, not the floor in front of it.*

_Capture: Studio v4.79.3 · unreleased native doorway development draft (R150 base)_


### Queue and verify the narrow change

3. Choose Non-animated doorway / warp, then tap each of those three declared cells. This keeps the original tile graphics, collision, elevation and warp destinations. The editor refuses if the route or return warp is ambiguous, or if the tile was a gate that needed scripting.
4. Queue the map changes, then review the declared warp tiles again. In this example, only the two side apron cells remain for review. Export the source and rebuild. Enter each of the rooms and return to the hall in the native game.

![Queue the three doorways](../../dist/manual-img/yellow-doorway-08-doorways-queued.png)
*One exact artwork copy is reused, with each door attached to its own existing destination.*

_Capture: Studio v4.79.3 · unreleased native doorway development draft (R150 base)_

![Check the remaining side aprons](../../dist/manual-img/yellow-doorway-09-doorway-review-after.png)
*Two deliberate side cells are still flagged for review, not silently changed.*

_Capture: Studio v4.79.3 · unreleased native doorway development draft (R150 base)_


### Test native entrance and return

5. For late-game locations you can use a separate, clearly labelled development fixture. I tested all three Cinnabar doorways and their return paths using normal controller movement after a synthetic starting position in the entrance hall. That verifies the door mechanics, not the story progression to Cinnabar.

![Native entry test](../../dist/manual-img/yellow-r153-native-cinnabar-research.png)
*The player enters the research room by normal controller movement. The initial QA position was synthetic.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_

![Native return to the entrance hall](../../dist/manual-img/yellow-r153-native-cinnabar-return.png)
*The actual return warp works; all three entrances and returns were tested.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


> Actual mobile export verified exactly three source files changed. No unrelated map or tile behaviour was rewritten. All three Cinnabar entrance and reciprocal return warps were verified in the actual native engine with ordinary controller input after an isolated synthetic QA starting position. Ordinary story arrival remains a separate later test.
>
> The wider audit compared 977 registered maps, 850 layouts and 765,890 cells with the original source. It found 22 intentional Pallet edits and no collision/elevation drift; other candidate gates and landings are being reviewed separately.

## Yellow Heart & Soul: fix a door mat that won’t let you out
<a id="yellow-crossbank-exit"></a>

If you’re playing through your hack and you can’t leave a room by walking out the door, the issue might not be collision. In my example, one side of the Pallet Town bedroom house mat worked and the other didn’t.

**Why it works this way.** A door mat is a tile. The map has an event telling the game where to send you when you leave, but the tile itself needs the correct behaviour. If the primary tile bank is full, Studio can use the compatible secondary bank assigned to the map without changing the artwork elsewhere.


### Find the broken exit and set the rule

1. Open Engine & source → Tools → Source maps. Choose the relevant room, then tap Show source graphics. Select the non-working part of the door mat. In the player’s house in Pallet Town, mine is the right-hand cell at X 5, Y 8.
2. Tap Rules, then South exit / warp under Walking rules. The original cell has normal behaviour, despite having a declared exit. Collision is already 0 and elevation is already 3. Don’t change either of those.

![Select the original exit cell](../../dist/manual-img/yellow-crossbank-01.png)
*Select the right-hand mat, X 5, Y 8.*

_Capture: Studio v4.79.3 · unreleased R162-derived cross-bank south-exit draft_

![Choose the walking rule](../../dist/manual-img/yellow-crossbank-02.png)
*The normal behaviour is the issue; collision 0 and elevation 3 are already correct.*

_Capture: Studio v4.79.3 · unreleased R162-derived cross-bank south-exit draft_


### Queue the local copy and review the export

3. Tap the selected door mat. Studio copies the tile independently, preserving its art, rather than changing every map that uses that tile. If the primary bank is full, it uses space in the assigned secondary bank only when it can check that it’s compatible. Queue map changes.
4. Open Review & build. For this single edit, Studio shows three changed source files: the map, secondary metatiles and native attributes. Export the source ZIP. Your original source remains unchanged.

![Queue the repaired mat](../../dist/manual-img/yellow-crossbank-03.png)
*The graphic and warp are unchanged.*

_Capture: Studio v4.79.3 · unreleased R162-derived cross-bank south-exit draft_

![Review the exact source changes](../../dist/manual-img/yellow-crossbank-04.png)
*The map, secondary metatiles and their attributes are the only changed source files for this single edit.*

_Capture: Studio v4.79.3 · unreleased R162-derived cross-bank south-exit draft_


### Check both exits in the native game

5. Build with the reviewed toolchain for your source. If you’re loading a save that was made in the room before your edit, leave using the working exit and re-enter to reload the map. The saved room can still have the old tile IDs.
6. Walk out via your repaired exit, then test the original working exit separately. Both should take you to the same original outdoor destination.

![Approach the repaired mat](../../dist/manual-img/yellow-crossbank-native-approach.png)
*Actual native play, after reloading the room.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R164 source, actual LCD_

![Walk out normally](../../dist/manual-img/yellow-crossbank-native-exit.png)
*The original outdoor destination is preserved.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R164 source, actual LCD_


> This is deliberately restricted to independently reviewed source thresholds with an adjacent native south exit. Studio refuses an ambiguous return path, dormant doors, scripted gates and unverified shared layouts instead of blindly changing other maps. See the next chapter for the separate reviewed shared-layout workflow.
>
> The Pallet home right mat and existing left exit were checked through normal gameplay. Five further independent mat repairs in the rival’s house, Cerulean House 2 and Copycat’s house were also tested with isolated native QA starting positions and normal controller movement. This does not establish that all other shared layouts or gates are safe.

## Make an existing door work as a side exit
<a id="source-side-warp"></a>

If you want to walk out of the side of a building, moving the existing warp alone isn’t enough. The tile needs the correct direction, and you need to make sure the return path actually works.


### Prepare and find the direction tool

1. Open Engine & source and attach the reviewed source ZIP. In Source maps, choose the existing warp event on each map and move it to the side threshold. Keep each original destination and warp index. Check the path is clear and the approach tile is at the same elevation, then queue the maps.
2. Open Tools → Map event additions → East / west side exit pair. Choose the east-facing map and existing warp index, then choose the west-facing map and its existing index. The pair has to be reciprocal.

![Find the side exit tool](../../dist/manual-img/side-warp-practice-select.png)
*In Map event additions, open East / west side exit pair.*

_Capture: Studio v4.80.0 · unreleased side-exit tool, actual phone-size synthetic exercise_


### Specify the two ends and queue them

3. If you want a visible mat, enter the native metatile ID of a matching left cap from a south-facing mat in the same bank. In this practice source I used ID 641. Leave the other cap empty to keep its existing art. The app makes a separate metatile rather than changing the original wherever it is used.
4. Tap Add directional warp rule and Queue map additions. Open Review & build and check the map grid and bank changes. Export the source ZIP and rebuild using the correct target.

![Select and queue the existing pair](../../dist/manual-img/side-warp-practice-queued.png)
*Select each map and existing warp index. The practice east-facing endpoint has a mat cap, and the west-facing endpoint keeps the existing art.*

_Capture: Studio v4.80.0 · unreleased side-exit tool, actual phone-size synthetic exercise_


### Review and test the route

5. Walk through the actual side exit from both directions, revisit the map, and check that other doors and the surrounding walls still work. Don’t use a regular pond or water tile as a walking rule. The example screenshots are from a synthetic source exercise, not a playable game.

![Review the map and bank changes](../../dist/manual-img/side-warp-practice-review.png)
*Two map grids and their secondary metatile and attribute banks are changed in this example.*

_Capture: Studio v4.80.0 · unreleased side-exit tool, actual phone-size synthetic exercise_


> Use Source maps for the layout and collision first. The side exit tool is a native rule for an existing pair, not a replacement for map editing.
>
> If you get a warning about the approach or original warp, check the map first. Don’t force the export.

## Plant a native berry garden
<a id="source-native-berry-garden"></a>

I wanted a small berry garden that acts like the real thing, rather than painted trees that look ready to pick but do nothing. Native berry IDs, growth and saved state matter. This tool currently supports the reviewed PikaYellow early-Kanto source only.


### Choose the plot and the four berry types

1. Open Engine & source, attach the complete reviewed source ZIP and use Tools → Source maps. Find six tiles across and two down with a clear walking approach below. The outer tiles are soil edges; the four inner tiles are the actual plants. A portable map JSON is useful for visual editing but cannot establish native berry IDs or growth state.
2. Go to Tools → Map event additions → Plant a native berry garden. Choose the reviewed map, enter the X and Y of the first plant (not the left soil edge) and select the four distinct berry types. In this example I used (17,17), Oran, Cheri, Pecha and Chesto. Tap Add four berry trees. If Studio refuses the location, source or art bank, check the original map and source rather than forcing an ID.

![Queue four native berry trees](../../dist/manual-img/berry-garden-practice-queued.png)
*The berry garden uses the actual source map controls. The reviewed example uses Pallet Town (early Kanto), first plant (17,17), then Oran, Cheri, Pecha and Chesto.*

_Capture: Studio v4.80.0 · unreleased R185 berry garden tool proof; actual phone-size source controls only, no native artwork_


### Queue, build and check growth

3. Review the pending addition and tap Queue map additions. Undo and Redo work like the other queued source edits. Open Review & build. This example changes twelve source files including the map, native tile bank, berry IDs, one initialization flag and growth graphics. Export source ZIP, preserving your original project. The reviewed combined campaign requires its native build target outside the current mobile compiler.
4. In a fresh game, enter the map. The trees should begin mature. Walk up to each tree, face it and press A to collect berries. The existing berry system replants the tree, so don’t add a separate event to give berries again on each visit. Leave and return, then save and cold Continue to confirm that the planted growth states and acquired berries persist.


> This is not a generic binary-ROM berry editor. Studio refuses unsupported source signatures, shared layout conflicts, occupied tiles, reused tree IDs and initialization flags. It does not expand the native save structure.
>
> In the reviewed native proof, all four trees began mature on a fresh New Game and gave 5 Oran, 6 Cheri, 6 Pecha and 6 Chesto berries in the tested ordinary save. They all replanted and preserved growth and bag counts through Save and cold Continue. The actual phone source export matched the twelve compiled source inputs byte-for-byte. The integrated R194 source export pipeline and a fresh controlled actual mobile attachment, queue and export also match those same twelve inputs exactly; the guide screenshot is from the original R185 mobile witness.

## Mark berry soil and add persistent planting plots
<a id="berry-soil-and-persistent-plots"></a>

Painting a brown tile doesn’t make it a berry garden. There are two parts: a native soil tile that the player can interact with from beside it, and a berry tree event with a persistent slot that the game saves.


### Mark soil in a portable map (v4.80.0 unreleased R201)

1. In the portable map editor, open More → Rules and choose Berry soil. Paint the intended cells. The brown B overlay marks a blocked plot: collision 1, elevation 3, native behaviour 160 (0xA0). It does not add an event, plant a berry or allocate a save slot. You can Undo/Redo the portable rule.


### Review native soil and event ownership

2. In a compatible reviewed Emerald-family source, open Engine & source → Source maps. Choose the outdoor map, Show source graphics, then Rules → Berry soil. Studio checks the native soil constant and actual runtime. It refuses unknown engines and stock FireRed/LeafGreen planting. Select an ordinary ground cell at elevation 3 with no non-berry event on it.
3. Studio either reuses an identical-art native soil tile or appends a separate native metatile with the soil behaviour. It preserves the shared original artwork and attributes. Check the blocked plot and open walking approach, queue the source changes, then add the actual berry-tree event and persistent ID using the supported source workflow. A raw ROM export cannot create this native planting system from a portable Berry soil marker.


### Expand the exact reviewed persistent garden

4. For the separately reviewed expansion of the existing PikaYellow Pallet garden, attach the exact matching reviewed source ZIP and use Tools → Map event additions → Import a reviewed native map conversion / berry garden expansion. Select the reviewed V2 plan and queue. It extends the existing four persistent plots to twelve and enables a fixed, reviewed native manual planting workflow for those sites. This is not an arbitrary map garden or runtime-code importer.
5. Open Review & build, review the source changes and export. Rebuild with the correct external source target. Verify that plots are blocked, can be interacted with from the open approach, and that planting, harvesting, replanting, Save and cold Continue preserve the correct plots. Check time-based growth separately.


> The reviewed V2 model export matched all thirteen compiler inputs byte-for-byte, including a fixed guarded save/runtime extension. The reviewed native twelve-site harvest, replant and cold recovery were verified. A fresh game initialised the clock and all twelve plots. In the final clock-enabled native build, an ordinary old save migrated without reset or historical growth credit; a planted Cheri berry reached maturity after 7 minutes 24 seconds of actual elapsed RTC time and cold Continue, while seven empty plots, bag and save data were preserved. This evidence applies to the reviewed Yellow-derived source profile only. Do not treat the portable B marker as proof of persistent planting or growth.
>
> Keep the original portable project and source archive. V2 is restricted to the matching reviewed PikaYellow profile and existing garden state; it cannot be applied to arbitrary games or maps.

## Bring an edited portable map into reviewed source
<a id="source-reviewed-native-map-conversion"></a>

An editable map JSON is a visual project. Editing it does not automatically change the game’s native art banks, map grid or event bindings. Keep your original artwork and matching source separate.


### Keep the portable map and native source separate

1. Open Projects → Import project and choose your editable map JSON. Edit the art, object positions and walking rules as usual. Check each roaming character’s entire movement range, not just its starting tile. Export and keep the edited project JSON.
2. A separately reviewed native conversion plan translates the visual edits into compatible native tiles, palettes, map cells and event positions. This draft supports only a reviewed early-Kanto Pallet source bank; it cannot convert arbitrary maps or raw ROMs automatically.


### Review and export the native conversion (v4.80.0 unreleased R197)

3. Attach the matching source ZIP (including previously exported changes). In Engine & source → Tools → Map event additions, open Import a reviewed native map conversion. Choose the reviewed plan JSON and tap Review and add map conversion.
4. Review the changed cells and moved characters, tap Queue map additions, then Review & build. Export the source ZIP and rebuild with the correct external source toolchain. Keep the original source and editable project.
5. Play through the edited map in the rebuilt game. Check the walking rules, character movement, doors, and saved state. Save normally and cold Continue.


> Studio checks the original source fingerprints, append-only graphical and metatile data, used palettes, exact event cells and allowed roaming ranges. The art is decoded and reviewed again after reopening before export. A stale or incompatible plan is refused, rather than changing shared original map banks silently.
>
> A previously reviewed conversion passed actual phone export and native Save/cold checks; its seven source outputs also match the integrated R197 export model byte-for-byte. The current combined browser cold-export retest remains pending.

## Match ground under decorations and make a two-tile side mat
<a id="source-native-ground-mat"></a>

Sometimes a native fence or tree has the wrong bit of ground baked in underneath it. You don’t need to repaint the whole decoration. And if the side exit looks like half a doormat, you can use the existing filled mat art to make a proper two-tile entrance.


### Build a complete side mat

1. Use Source maps to prepare the existing reciprocal east and west warp events as in the previous chapter. Keep the original destination and index. The other half of the two-tile mat needs a clear walkable approach at the same elevation.
2. Open Map event additions → East / west side exit pair. Choose the existing warp index, matching left cap and filled centre from the same native mat bank. In this synthetic project those IDs are 641 and 643. Tick Two-cell vertical mat, if you want both halves to work. Tap Add directional warp rule. The extra warp leads to the same destination and return stays on the original cell.

![Choose a complete vertical mat](../../dist/manual-img/source-native-ground-mat-practice-01-mat.png)
*I selected the matching cap and centre from the practice bank and enabled Two-cell vertical mat. The return still goes to the original cell.*

_Capture: Studio v4.80.0 · unreleased R183 native ground and mat update, actual phone-size synthetic exercise_


### Match the decoration ground and export

3. For a blocked fence or other native decoration with the wrong background, open Match ground under a native decoration. Choose its map and coordinate, and enter an ordinary native secondary ground tile. In the practice map I used 640. Tap Match native ground. Studio clones the decoration with the selected ground, keeping its upper art, collision, elevation and native layer. It does not edit the shared original.
4. Tap Queue map additions, then Review & build. Check your map and tileset changes and export the source ZIP. Rebuild using your source project’s correct target.
5. Walk from both halves of the side mat. Make sure the adjacent ordinary floor doesn’t warp and that the original return and front door still work. Check the re-grounded decoration is still blocked and that the object above it draws as expected. If you painted a puddle, check its native reflection and ripple separately.

![Match native ground under an existing decoration](../../dist/manual-img/source-native-ground-mat-practice-02-ground.png)
*Select the blocked decoration’s map and coordinate, then the ground metatile that should appear underneath it.*

_Capture: Studio v4.80.0 · unreleased R183 native ground and mat update, actual phone-size synthetic exercise_


### Keep an invisible exit on ordinary ground (v4.80.0 unreleased R186)

6. To blend an existing invisible outside threshold into grass or ordinary ground, leave the warp event alone. Open Map event additions → Match ground under an invisible side exit. Choose the existing outdoor warp index and ordinary native ground metatile with the same drawing layer. Tap Match invisible exit ground.
7. Studio makes a separate native tile with the selected ground artwork and keeps the east/west behaviour, elevation, collision and reciprocal destination. Queue map additions and export. Walk through both exit directions and check nearby ground. This is reviewed for the FRLG-style outdoor source bank, and refuses unsupported or unpaired exits.


> A filled mat centre and cap must be valid native metatiles within the same bank. The tool refuses incompatible art, occupied cells or an unsafe approach.
>
> These screenshots show a synthetic practice source, not a playable game. Test your own rebuilt game before relying on the new route.

## Review a South exit that is shared between maps
<a id="yellow-shared-exit"></a>

Some rooms in a game use the same underlying map layout. When I edit one tile on a shared layout, it will change every room that uses it. I want to know which rooms I’m editing before I make that change.

**Why it works this way.** Each room still has its own warp events. Even if the door mats look identical, one might be an ordinary floor or lead somewhere different. Studio checks every affected map, its own return warp and approach before giving you the option to repair the shared tile.


### Review and confirm the shared owners

1. Open Engine & source → Tools → Source maps. Select your room and Show source graphics. Open Rules, choose South exit / warp and select the suspect door mat.
2. If the layout has multiple owners, review the list of affected rooms. Studio shows each room’s own destination and reciprocal return coordinates. A shared repair is refused if those paths can’t be verified for every room.
3. Confirm the listed owners and queue the shared South exit. If you have more than one physical tile to repair, select the next one and confirm the owners again. Queue map changes once you’re satisfied.

![Inspect every map owner](../../dist/manual-img/yellow-shared-exit-01.png)
*Pewter House 1, Pewter House 2 and Route 2 House share this layout. The repair button is disabled.*

_Capture: Studio v4.79.3 · unreleased R166 draft, actual Yellow Heart & Soul source_

![Confirm the shared layout](../../dist/manual-img/yellow-shared-exit-02.png)
*Check each owner’s separate destination and return route before confirming.*

_Capture: Studio v4.79.3 · unreleased R166 draft, actual Yellow Heart & Soul source_


### Queue the physical cells once

4. If you select another room using this layout, use the existing queued layout link instead of trying to create a separate copy. Other edits to the shared or return layouts must be exported separately.

![Queue each affected cell](../../dist/manual-img/yellow-shared-exit-03.png)
*The Lavender house layout has five owners. Each physical cell needs its own confirmation.*

_Capture: Studio v4.79.3 · unreleased R166 draft, actual Yellow Heart & Soul source_

![Queue the reviewed physical cells](../../dist/manual-img/yellow-shared-exit-04.png)
*Both side tiles have the correct exit behaviour.*

_Capture: Studio v4.79.3 · unreleased R166 draft, actual Yellow Heart & Soul source_


### Review and export

5. Open Review & build, check the source changes and export a separate source ZIP.

![Review the exact changes](../../dist/manual-img/yellow-shared-exit-05.png)
*Only two map binaries changed, each shared by its listed owners.*

_Capture: Studio v4.79.3 · unreleased R166 draft, actual Yellow Heart & Soul source_


### Check the exit and return in game

6. Build it and manually test every affected exit and its original return.

![The repaired exit in Pewter](../../dist/manual-img/yellow-shared-exit-06.png)
*The player leaves through the left mat and arrives at the original door.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R166 source, isolated QA start, actual LCD_

![Enter the same house again](../../dist/manual-img/yellow-shared-exit-07.png)
*The original reciprocal doorway still works.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R166 source, isolated QA start, actual LCD_


> These are actual Studio screenshots from the Yellow Heart & Soul project. Four physical cells changed across eight rooms (sixteen exit positions), with 37,189 other source entries unchanged. Each of the sixteen exits and its reciprocal return worked through normal controller input in the native engine after an isolated development starting position. This verifies the doorway mechanics, not the story progression to these towns.
>
> If even one owner has no warp, an incompatible layout or a scripted gate, do not use the shared repair. It is better to preserve a room’s intended behaviour than to blindly change every room with matching artwork.

## Yellow Heart & Soul: give the parcel and Pokégear to the player
<a id="yellow-elm-parcel"></a>

When the player walks into Viridian Mart, I want Elm to already be talking to the clerk. He sent Oak the wrong item and has had to travel all the way here to fix it. He’s running late, so he asks the player to take the correct parcel to Oak for him. I don’t want to break the existing delivery quest just to change who gives the player their parcel.

**Why it works this way.** The parcel is still the existing Oak’s Parcel. The Pokégear is a native Heart & Soul feature rather than an item I’ve made from scratch. Elm’s contact is enabled using the same native registration flag as his original lab scene. The scene plays once and the existing Oak and shop progression remains in place.


### Open the reviewed scene editor

1. Attach the reviewed Yellow Heart & Soul source. Open Engine & source, then Tools. Search for parcel and tap Viridian parcel & Pokégear. This tool only appears for a supported source with the original Mart layout and native Pokégear available.
2. Read through the scene plan. Elm begins at (4, 3), facing the clerk, while the player enters at (4, 7). The player walks up to (4, 4), then steps aside so Elm can walk out. You don’t need to place another clerk or change the existing door.

![Find the parcel tool](../../dist/manual-img/yellow-elm-01-select-tool.png)
*Search for parcel under the Engine & source tools.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_

![Review the full scene](../../dist/manual-img/yellow-elm-02-scene-plan.png)
*The original Mart layout and existing quest are preserved.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_


### Edit the conversation and phone message

3. Select a stage in the Scene dialogue dropdown. Click the dialogue text and type your changes. Use New line to start a new line in the same window, New page to start another window, or Scroll line if you want the current window to continue. Use Auto-fit lines, then Next to review the pages.
4. Select Native contact registration popup to review Elm’s registration message. The original game’s Pokégear flags handle putting the contact into the actual phone. The popup isn’t just dialogue pretending to register a number.

![Edit Elm’s introduction](../../dist/manual-img/yellow-elm-03-dialogue-editor.png)
*Each stage has its own text box and real source-font sizing.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_

![Review the registration message](../../dist/manual-img/yellow-elm-04-registration.png)
*This uses the native Heart & Soul Pokégear registration.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_


### Finish the dialogue and queue the scene

5. Select Elm: says goodbye. I’ve asked him to invite the player to New Bark Town and to say hello to Oak for him. Make any edits and tap Auto-fit lines again. Too-wide text is rejected when you queue the scene.
6. Tap Queue Elm parcel scene. The readout should say queued scene. If you haven’t queued your edits, Studio asks you to queue them or discard them before you change tools. Restore original parcel scene removes this queued edit without changing the other parts of your project.

![Edit and Auto-fit the farewell](../../dist/manual-img/yellow-elm-05-farewell.png)
*The dialogue preview shows the page break and line fit.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_

![Queue the complete scene](../../dist/manual-img/yellow-elm-06-queued.png)
*Your edits are saved as a reviewed source setting.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_


### Review and export the native source

7. Tap Review & build. The Mart map gains a single NPC and the original campaign Mart script gets the sequence. There should be two changed game source files for this edit alone. Export source project ZIP and keep your original source ZIP as a separate backup.
8. Rebuild the reviewed PikaYellow target using the exported source and the external build helper. The current Studio on-device compiler cannot build this combined campaign. Don’t select a normal Emerald or Heart & Soul target instead.

![Review the changed source files](../../dist/manual-img/yellow-elm-07-review.png)
*Only the Mart map event and its existing campaign script change.*

_Capture: Studio v4.79.3 · unreleased Viridian parcel draft (R150 base)_


### Test the actual Mart encounter and phone

9. For a native playtest, start before the first Mart visit. Walk through the door normally. Check the ongoing conversation, Elm’s exclamation, the player approach, one Oak’s Parcel, the Pokégear and Elm’s native contact registration. Open the Pokégear to check the phone entry. Watch Elm walk out, then leave and return: he shouldn’t appear again.

![Actual Viridian Mart encounter](../../dist/manual-img/yellow-r153-native-elm.gif)
*Uninterrupted native entry, conversation, parcel, Pokégear, contact and Elm leaving.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_

![Actual cold Pokégear phone entry](../../dist/manual-img/yellow-r153-native-elm-call.png)
*Professor Elm in New Bark Town remains registered after an ordinary Save and cold Continue.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


### Deliver the parcel and cold Continue

10. Take the parcel back to Oak and continue the original delivery quest. Make a normal Save and wait until the field returns, then close the emulator, reopen and Continue. Check the Pokégear remains available, and the Mart doesn’t give another parcel. If the Bag was full before the handoff, free up space and talk to Elm again. The delivery shouldn’t advance until the item is in the Bag.
11. After the parcel scene and Pokédex handoff, verify the original progression. Save normally once more, close the emulator and cold Continue. Check that the parcel is gone, Pokédex is available and Elm’s contact remains registered.

![Normal delivery to Oak](../../dist/manual-img/yellow-r153-native-oak-parcel.png)
*The existing parcel handoff and Pokédex progression run normally.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_

![Native Continue after delivery](../../dist/manual-img/yellow-r153-native-oak-cold.png)
*The player returns to Oak’s lab after saving and reloading.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


> The source export has been verified in a real mobile-sized Studio session. It changes only the Mart map event and campaign script; the original Pokégear bindings, item, clerk, other NPCs, layout and door are unchanged. The native map generator and ARM event-script assembly passed. The full combined native playthrough has now passed: normal entry and conversation, one parcel, actual Pokégear registration, ordinary Save and cold Continue with Professor Elm in New Bark Town, return to Oak, parcel consumed, Pokédex unlocked, second ordinary Save and cold Continue. The same Pikachu was retained. A full-Bag retry is still a separate edge-case playtest.

## Yellow Heart & Soul: frame an exclamation and retain item sounds
<a id="yellow-elm-reaction"></a>

Elm’s exclamation was already scripted, but the top of his head and the bouncing exclamation were above the visible screen while the player stood in the doorway. This is a good example of why the camera matters when scripting a scene.

**Why it works this way.** The original Heart & Soul calls for receiving a key item and registering a Pokégear contact already work. I want to fix the framing and add the alert sound, not double up the existing feedback or rewrite the scene.


### Open the original event and check the timing

1. Attach the source ZIP. In Engine & source → Tools, search for parcel, then select Viridian parcel & Pokégear. Studio recognises the existing reviewed scene: there is no need to create another NPC or rewrite its dialogue.
2. Review the scene plan. Elm and the clerk finish their conversation first. The player takes two steps towards Elm (4,7 to 4,5). Elm turns, exclaims and plays the standard alert sound, with enough time to see the whole reaction. After the dialogue, the player takes the remaining step to (4,4). The original exit is preserved.

![Find the existing scene](../../dist/manual-img/yellow-elm-reaction-01.png)
*Search for parcel and select Viridian parcel & Pokégear.*

_Capture: Studio v4.79.3 · unreleased R167-derived Elm reaction draft, actual Yellow source_

![Review the new timing](../../dist/manual-img/yellow-elm-reaction-02.png)
*Red steps closer before Elm turns, exclaims and plays the alert.*

_Capture: Studio v4.79.3 · unreleased R167-derived Elm reaction draft, actual Yellow source_


### Keep existing sounds and queue the repair

3. Check the native contact registration popup. You may edit the words, but there is no need to add a second key-item or registration sound. Those are already handled by the native event.
4. Tap Queue Elm scene update, then Review & build. Check the one changed Mart source script. Export the source ZIP and build using the reviewed instructions. The map, sprite and existing dialogue are preserved.

![Keep the native contact popup](../../dist/manual-img/yellow-elm-reaction-03.png)
*The existing contact and item feedback are preserved.*

_Capture: Studio v4.79.3 · unreleased R167-derived Elm reaction draft, actual Yellow source_

![Review the source export](../../dist/manual-img/yellow-elm-reaction-04.png)
*Only the existing Mart script changes.*

_Capture: Studio v4.79.3 · unreleased R167-derived Elm reaction draft, actual Yellow source_


### Play and check the reaction

5. Play through the scene and confirm the reaction is inside the visible screen. Check the alert, item receipt and registered number feedback, then save and continue.

![The visible exclamation](../../dist/manual-img/yellow-elm-reaction-native-exclaim.png)
*Actual native LCD frame: the full icon is now visible.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R168 source, actual LCD_

![Actual native scene](../../dist/manual-img/yellow-elm-reaction-native-scene.gif)
*Silent GIF; the native sound events were verified separately.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R168 source, actual LCD_


> Actual R168 native verification confirmed SE_PIN, the Heart & Soul key-item fanfare and Pokégear registration fanfare. The original parcel, gear and contact flags, party and ordinary save were preserved on independent cold Continue. The demonstration is silent.

## Yellow Heart & Soul: give Green or Red their own house
<a id="yellow-neighbour"></a>

I wanted the character you didn’t pick to still live in Pallet Town. If you’re playing as Red, Green gets her own house. If you’re playing as Green, it belongs to Red instead. We’re borrowing Blue’s one-storey home as the template, not replacing his house.

**Why it works this way.** There isn’t much room left in the original Pallet Town. I don’t want to move Oak’s lab, the gardens, the other houses or the two routes. The reviewed source tool adds a little more town to the east, makes a separate indoor map, and connects the new door and exit. It uses the original game’s tiles and checks the player’s gender when loading the resident and reading the sign.


### Choose a spot and house

1. Attach the reviewed Yellow Heart & Soul source from the previous chapters. Open Engine & source → Tools → Neighbour house (under Maps & encounters).
2. Choose New east-side lot (10 columns) and Blue’s house · single floor. This is a reviewed recipe for this game engine, not a general-purpose New map option.

![Find Neighbour house](../../dist/manual-img/yellow-neighbour-01-tool.png)
*Open the Maps & encounters tools and choose Neighbour house.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_

![Choose the location and room](../../dist/manual-img/yellow-neighbour-02-template.png)
*The east lot and Blue’s one-storey room are the reviewed templates for this source.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_


### Check the map and room

3. Tap Preview town and room. The third house is on the east side of Pallet Town. The original map coordinates, signs, doorways, north/south routes and flower garden haven’t been shifted. The solid tree boundary has been moved outward, so you aren’t accidentally creating a third route off the edge.

![Check your new house](../../dist/manual-img/yellow-neighbour-03-map-preview.png)
*The original houses, Oak’s lab, signs and routes stay in place. The white and coloured boxes mark the new doorway, sign, exit and resident.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_


### Write both greetings and signs

4. Choose Green greets a boy player in the dialogue dropdown. Change the text as you like. The Player name button inserts the player’s chosen name, New page starts the next message, and Auto-fit lines wraps it within the game’s textbox. Check it with Next.
5. Choose Red greets a girl player and write his version. Then edit Green’s house sign and Red’s house sign. You only need one actual NPC event: the game chooses the right resident and sign for the player.

![Edit Green’s greeting](../../dist/manual-img/yellow-neighbour-04-green-greeting.png)
*Choose Green greets a boy player, add your text and tap Auto-fit lines.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_

![Edit Red’s greeting](../../dist/manual-img/yellow-neighbour-05-red-greeting.png)
*Choose Red greets a girl player and check his dialogue separately.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_


### Queue and review the export

6. Tap Queue neighbour house. This adds the room, sets up the existing doorway animation and reciprocal exit, and saves both versions of the conversation. It doesn’t award a starter, set a story flag or replace another NPC.
7. Open Review & build. Check the changes and tap Export source project ZIP. Keep a copy of your editable PokéBacon project as well. The combined campaign requires BUILD=pikayellow CURATED_DEX=1 on the reviewed external native toolchain.

![Queue the house](../../dist/manual-img/yellow-neighbour-06-queued.png)
*The changes are now part of the editable project, not written into your original source.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_

![Review the source](../../dist/manual-img/yellow-neighbour-07-review.png)
*The source preview shows ten game files changing, including four new room files.*

_Capture: Studio v4.79.3 · unreleased neighbour-house development draft (R150 base)_


### Verify the game itself

8. Playtest both gender selections in a fresh game. Read the sign, walk through the door, talk to the resident, leave through the centre rug, then check that the existing houses, lab and both routes still work. Save normally and cold Continue inside the new room to verify the resident’s appearance is preserved.

![Red visits Green](../../dist/manual-img/yellow-r153-native-red-visits-green.gif)
*Actual native sign, door, Green greeting and return to Pallet.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_

![Green visits Red](../../dist/manual-img/yellow-r153-native-green-visits-red.gif)
*Actual native sign, door, Red greeting and return to Pallet.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R153 combined development source, actual LCD_


> Actual phone-size Studio editing and source export have been verified. The native map generator retained all existing map and layout IDs and emitted a separate room with reciprocal warps. Both native gender paths have now been played using normal controller input. The signs, residents, player-specific greetings, starter dialogue and normal exits are confirmed. An ordinary Save inside Green’s house and cold Continue also preserved the resident, greeting, player party and bag, and allowed the original exit. The female save prompt was reached; her separate cold reload remains untested.
>
> Only the centre exit rug tile has an active native south-warp behaviour. The other rug tiles are ordinary floor, so we don’t register exits that can’t actually trigger.

## Making the regional Pokédex follow the current region
<a id="yellow-regional-dex"></a>

If you’re building a game that spans more than one region, it’s worth checking what your Pokédex does when you move between them. Our Yellow Heart & Soul build used the Heart & Soul Johto Dex even though the player starts in Kanto. Changing the heading to Kanto would be easy enough, but you’d still have the wrong Pokémon and the wrong numbers. So let’s use the actual regional Dex tables instead.

**Why it works this way.** This is a source feature for the reviewed Heart & Soul HGSS Pokédex. It changes the local list, numbers, seen and owned counts, sorting, search and heading using the region assigned to the current map. It does not change the Pokémon you can catch, evolution requirements, National mode, or other gameplay rules.


### Find and enable the feature

1. Import the source project via Engine & source, rather than importing the compiled ROM. Open Tools > Features. In Find a feature, search for Regional Pokédex follows the map. If you can't see the option, the imported source isn't one of the reviewed HGSS Pokédex profiles. Studio won't apply it to an unsupported source.
2. Enable Regional Pokédex follows the map. The change is saved to the project queue. You can close the editor and use Undo or Redo if you change your mind. About this setting explains which systems it affects.

![Find the regional Pokédex setting](../../dist/manual-img/yellow-region-dex-01-find.png)
*PokéBacon Studio v4.79.3 · R172-based regional Dex development draft (584cdea + feature), actual mobile UI; cropped to the relevant controls.*

_Capture: Studio v4.79.3 · R172-based regional Dex development draft, actual phone-size Yellow source_

![Enable the map-based regional list](../../dist/manual-img/yellow-region-dex-02-enabled.png)
*Studio v4.79.3 · R172-based regional Dex development draft, actual queued setting.*

_Capture: Studio v4.79.3 · R172-based regional Dex development draft, actual phone-size Yellow source_


### Check what it does

3. The regional list now uses the imported game's own Kanto, Johto and Hoenn Dex tables. Those aren't necessarily the same as the original Game Boy lists. For example, our curated Yellow source includes 188 Kanto entries, with later evolutions where the source already supports them. It uses 282 Johto entries and 213 Hoenn entries according to the existing source conversion bounds. Other regions without a separate reviewed table keep the Johto list. This does not give the player the National Dex or add Pokémon to their Seen or Caught flags.

![Check which parts of the Pokédex change](../../dist/manual-img/yellow-region-dex-03-scope.png)
*Studio v4.79.3 · R172-based regional Dex development draft, actual expanded setting.*

_Capture: Studio v4.79.3 · R172-based regional Dex development draft, actual phone-size Yellow source_


### Export and test the actual Pokédex

4. Head to Review & build. With just this feature selected, you should see one modified file (src/pokedex_plus_hgss.c). Export source project ZIP. The combined PikaYellow campaign needs the reviewed PikaYellow target, not the standard Emerald or Heart & Soul target. Follow the build instructions in the review panel.
5. Once built, load a backup of your save in an emulator. Open the regional Dex in Kanto, then again in Johto and (if your campaign supports it) Hoenn. Compare the heading, the list and numbers of Pokémon you've actually seen or caught. Check sorting and search, including an area where you haven't seen any local species, and switch back to National mode without losing registered Pokémon. The source export and isolated ARM compile were verified, and the actual rebuilt Yellow ROM was played using a genuine Kanto save. Johto and Hoenn mapping logic passed independent compiled tests, but those regions and National mode still need same-campaign native gameplay verification.

![Review the changed source file](../../dist/manual-img/yellow-region-dex-04-review.png)
*Studio v4.79.3 · R172-based regional Dex development draft, actual source review.*

_Capture: Studio v4.79.3 · R172-based regional Dex development draft, actual phone-size Yellow source_

![Export the source project](../../dist/manual-img/yellow-region-dex-05-export.png)
*Studio v4.79.3 · R172-based regional Dex development draft, actual export button.*

_Capture: Studio v4.79.3 · R172-based regional Dex development draft, actual phone-size Yellow source_


### Check the native result

6. Here is the actual Kanto result in Viridian Forest: the heading is KANTO, Seen is 6, Own is 2, and alphabetical search returned the six genuine seen Pokémon with their correct regional numbers. An ordinary save followed by a cold Continue retained the same numbers, party, bag and progression flags.

![Check the regional heading and counts](../../dist/manual-img/yellow-region-dex-native-kanto.png)
*Actual R173 native Kanto Pokédex: six seen and two owned, on the genuine Viridian Forest save.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R173 Yellow source, actual LCD_

![Check alphabetical search and numbering](../../dist/manual-img/yellow-region-dex-native-alpha.png)
*Alphabetical results retain their regional Pokédex numbers, including Caterpie #010 and Pikachu #026 in this curated game.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R173 Yellow source, actual LCD_


> This setting is only for the HGSS Pokédex UI. Other systems such as the professor's Dex rating, trade restrictions and critical captures still use the native rules. National mode is separate and the existing flags remain unchanged.
>
> Keep a backup of the original source and the editable project. An exported source ZIP has a new attachment identity; to return to the original setting, uncheck it or undo before exporting. The exact reviewed source can also be reimported and switched off.

## Make the summary number match your regional Pokédex
<a id="yellow-regional-summary"></a>

If you’re making a hack that spans several regions, check what the number on the Pokémon summary screen says. Our regional Dex correctly listed Pikachu at #026 in Kanto, but the summary still used Johto’s #022. This is a separate bit of game UI.


### Enable the two compatible displays

1. Open Engine & source, attach your reviewed Heart & Soul source ZIP and open Features. Search for Regional Pokédex follows the map. Make sure it is enabled. If you imported the updated source from the previous chapter, it should already be ticked.
2. Search for Pokémon summary number follows the map and tick the box. This does not change your Pokémon’s identity, the available species, or the Seen and Caught flags. If you disable the regional Dex option, disable this one too.

![Find the summary setting](../../dist/manual-img/yellow-regional-summary-01-imported.png)
*The imported source already has the regional Pokédex setting enabled. The summary option is separate.*

_Capture: Studio v4.79.3 · R175 summary number development draft, actual phone-size Yellow source_

![Enable matching numbers](../../dist/manual-img/yellow-regional-summary-02-queued.png)
*Tick Pokémon summary number follows the map.*

_Capture: Studio v4.79.3 · R175 summary number development draft, actual phone-size Yellow source_


### Review the change before rebuilding

3. Open Review & build. If this was your only change since importing the updated regional Dex source, you should see just src/pokemon_summary_screen.c in the list. Export the source ZIP and rebuild using your project’s correct target.
4. Open a Pokémon’s summary and compare the number to its entry in the regional Pokédex. Pokémon outside this region’s Dex keep the original question marks. Eggs and National mode retain the original behaviour. Test this in the actual game before publishing. The mobile export and isolated ARM compilation passed.

![Review your source change](../../dist/manual-img/yellow-regional-summary-03-review.png)
*Only the summary screen source file changes when the regional Dex option was already enabled.*

_Capture: Studio v4.79.3 · R175 summary number development draft, actual phone-size Yellow source_


### Compare both screens in-game

5. On our genuine Pewter Center save, I compared Pikachu and Caterpie across both screens. Pikachu displayed No026 and Caterpie No010 on both screens, with the original party, bag, Seen and Own totals and progression flags unchanged. This is actual Kanto gameplay; Johto, Hoenn and National-mode logic passed compiled tests, but still need separate native gameplay checks.

![Pikachu’s summary number](../../dist/manual-img/yellow-regional-summary-native-pikachu.png)
*Actual R175 native summary in Pewter, Pikachu No026.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R175 Yellow source, actual LCD_

![Matching Kanto Pokédex entry](../../dist/manual-img/yellow-regional-summary-native-dex.png)
*The same Pikachu has #026 in the native Kanto regional Dex.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R175 Yellow source, actual LCD_


> These settings change visual Dex information, not the capture rules, Pokédex flags, evolution conditions or the professor’s original rating. Keep your original source and save backups.

## Importing an animated opening storyboard
<a id="native-opening-prefix"></a>

If you want to change the opening cinematic, you can import a storyboard made up of actual GBA graphics, instead of importing a video. The storyboard can now run up to 540 frames at 20 frames per second, and supports layers and scrolling backgrounds.


### Choose the storyboard and frame count

1. Open Engine & source, attach a reviewed Heart & Soul source ZIP and open Features. Find Native opening · storyboard.
2. Choose your storyboard graphics ZIP. Open Pack format and limits for the manifest fields. Use 4bpp background tiles and native-sized objects with 16-colour BGR555 palette banks. Version 2 also supports an 8bpp background with a 256-colour palette; keep the background modes separate and use the reserved matte colour. Objects remain 4bpp. Draw operations specify the order, position and flip of each asset. You can use a foreground layer, a clipped or repeating scrolling background, and set the letterbox and solid colours for each frame.
3. Choose the number of frames to play, from 1 to 540. The animation runs at 20 frames per second, so 540 frames is 27 seconds. My small practice storyboard has just four frames, so I have entered 4. Studio checks each frame’s actual hardware resource requirements, rather than trying to squeeze every asset into the same tile or palette memory at once.
4. Tap Import & queue opening. Head to Review & build. If this was your only source change you should see just src/intro_hns.c. Export the source ZIP and rebuild using your correct build target. You can Undo or Redo in your session, or Restore imported opening to go back to the attached source. An older queued prefix remains unchanged until you choose to import a new storyboard.

![Find the opening storyboard importer](../../dist/manual-img/opening-practice-01-import.png)
*Here I am using a synthetic practice source project.*

_Capture: Studio v4.79.3 · R178-based unreleased layered opening draft, actual phone-size synthetic practice project_

![Queue a four-frame layered practice sequence](../../dist/manual-img/opening-practice-02-queued.png)
*Set the number of frames to play, and tap Import & queue opening.*

_Capture: Studio v4.79.3 · R178-based unreleased layered opening draft, actual phone-size synthetic practice project_


### Rebuild and test the opening

5. Boot a test copy. The original copyright and any existing expansion splash appear first, then the selected storyboard, then the game’s title. Check the actual native pixels and timing, check that A, START or SELECT skip the animation, and that Continue still loads a backup of your save. An optional storyboard cue can play a cry already in the game at a specified frame. The graphics pack does not import sound files, video or executable scripts.

![Queue an 8bpp storyboard with an existing cry](../../dist/manual-img/opening-8bpp-practice-queued.png)
*The practice cue is at frame 1, or 0.05 seconds into the sequence.*

_Capture: Studio v4.80.0 · unreleased 8bpp update, actual phone-size synthetic exercise_


### Optional native music timing (v4.80.0 unreleased R189)

6. To time music you own or have permission to use, first import the native song through Music and bind it to the reviewed Heart & Soul slot. In a version 2 opening manifest, use logoCue {frame, slot: MUS_RG_GAME_FREAK} for the optional logo sound and musicCue {frame, slot: MUS_HG_INTRO} for the opening. Frames start at 0. For example, in a synthetic storyboard I can start the logo at frame 0 and the opening at frame 20 (one second later). The logo must start before the opening.
7. Import and queue the storyboard, then inspect the frame listed in Features. Review & build refuses the cue until the matching imported native song is bound. Rebuild and test normal playback, early skip and title transition. Omit the optional cue fields to keep the original audio behaviour.


### Distinct voice and carried title song (v4.80.0 unreleased R193)

8. For a separate opening voice and title confirmation cry, use version 2 storyboard.json with titleCue {frame:20,slot:MUS_HG_TITLE}, after the opening musicCue. Bind the title slot in Music and include carryTitleMusic:true in version 2 Title.json. This continues that same song when the title appears, rather than restarting it. Do not use musicPCM:true together with carryTitleMusic:true.
9. Include voiceCue {frame:25,file:voice.wav} in the storyboard ZIP. This requires a local mono WAV at 10512 Hz, up to three seconds, after the title music cue. Use audio you own or have permission to use. It is separate from the species cry chosen for A or Start; do not include the older cue field as well. Queue both packs, review the exact source changes and test timing, early skip, title transition and A/Start. The actual preview below uses a synthetic test click, not a Pokémon cry.

![Queue separate opening and title cues](../../dist/manual-img/distinct-cues-practice-queued.png)
*The practice opening starts music at frame 0, changes to the title song at 20, and uses a distinct 0.100-second local click at 25; the title carries the song.*

_Capture: Studio v4.80.0 · unreleased R193 distinct voice and title cue update; actual phone-size synthetic exercise_


### Optional pre-title effect (v4.80.0 unreleased R199)

10. If a separate voice or effect belongs before the title music, choose a voiceCue frame after the opening song has finished, leave enough time for the entire WAV plus one storyboard frame before titleCue, and keep the same mono 10512 Hz limit. The storyboard runs at 20 frames per second. Studio refuses timing that overlaps the declared title cue. The native runtime does not start a pre-title voice while the opening song is still active; check the actual track end and play the rebuilt sequence. The old post-title voice option still ducks the title music.


> Keep your original source and save backups. Use the separate native title tool to customise the interactive title. This is an animation storyboard, not an audio editor.

## Changing the native title screen
<a id="native-title-graphics"></a>

Your title screen is a separate thing from the opening cinematic. You can change the background and portrait graphics in a reviewed Heart & Soul source project without having to rebuild the entire cinematic.


### Choose and queue the graphics

1. Open Engine & source, attach a reviewed Heart & Soul source ZIP and open Features. Find Native title screen · graphics pack. This is only available when the native title source is a reviewed match.
2. Choose your title graphics ZIP. The Pack format dropdown explains the filenames and dimensions. The original pack uses 4bpp tiles, a 32 × 32 tile map and one 16-colour BGR555 palette. The version 2 pack can instead use an 8bpp background with a 256-colour BGR555 palette and a reviewed portrait position. The first tile must be blank. The portrait uses a separate palette, three frames of six 1D objects (two 64 × 64 and four 32 × 16 sprites), and a fixed position on the 240 × 160 screen. The backdrop behind transparent background tiles is white.
3. Tap Import & queue title. If your data is not compatible, Studio tells you why instead of trying to guess how to convert it. You can Undo or Redo in your session, or choose Restore imported title to go back to the title in your attached source.

![Find the native title importer](../../dist/manual-img/title-practice-01-import.png)
*Here I am using a practice source project with no campaign artwork.*

_Capture: Studio v4.79.3 · R175-based unreleased native title draft, actual phone-size synthetic practice project_

![Queue the graphics](../../dist/manual-img/title-practice-02-queued.png)
*Import & queue title checks the graphics and saves the change to your project.*

_Capture: Studio v4.79.3 · R175-based unreleased native title draft, actual phone-size synthetic practice project_


### Rebuild and test the title

4. Open Review & build. If this is the only change you have made, you should see just src/title_screen.c listed. Export the source ZIP and rebuild it using the correct build target for your game.
5. Boot a test copy of your game. Check the title graphics at native resolution, check that A and START both take you to the normal menu, and that you can Continue from a backup of your existing save. Unless you opt in to the native title music slot, the original audio selection remains unchanged. The graphics pack itself does not import sound, videos or executable scripts.

![Queue an 8bpp title](../../dist/manual-img/title-8bpp-practice-queued.png)
*Both the separate opening and title packs are queued in this synthetic exercise.*

_Capture: Studio v4.80.0 · unreleased 8bpp update, actual phone-size synthetic exercise_


### Optional native title music (v4.80.0 unreleased R189)

6. For an 8bpp version 2 title pack, add musicPCM: true to Title.json only if you have imported and bound a compatible native song to the reviewed title slot in Music. Alternatively, use carryTitleMusic:true with the distinct opening titleCue to continue that already-bound song. Never set both carryTitleMusic and musicPCM. Leave both out to preserve the original title audio selection. Review & build verifies the exact source playback profile and refuses a missing song binding. It does not change the global GBS setting or the separate Start cry.


### Blink and confirmation controls (v4.80.0 unreleased R192)

7. To vary how often your title portrait blinks, add blink: {starts:[180,600],cycle:1380} to version 2 Title.json. These are VBlank frame numbers, so 180 and 600 are approximately 3 and 10 seconds into the repeat. The three frames are open, intermediate and closed. The starts must be ordered with safe gaps. Optional confirmDuck:true lowers the music briefly for an already configured reviewed title cry; queue and export that cry first if needed. With an explicit PCM music selection and duck enabled, Studio must not stop the music before the cry. Omit blink for the default repeating frame cycle. Omit confirmDuck to retain the imported cry behaviour. Review the resulting times, export, then test the blink loop, A/Start and menu transition in game.

![Review queued blink and music duck controls](../../dist/manual-img/title-controls-practice-queued.png)
*The blink times are shown in seconds, and Studio confirms that an existing title cry will lower the music.*

_Capture: Studio v4.80.0 · unreleased R192 title controls; actual phone-size synthetic exercise_


### Make a seamless title transition (v4.81.0 development draft R202)

8. When the opening storyboard ends on the same visual frame as the interactive title, version 2 Title.json can also contain seamless:true with carryTitleMusic:true. Queue both the version 2 storyboard and title packs together. Studio checks the final full 8bpp background, map, palettes, six correctly positioned open portrait pieces, white backdrop and matching native title music cue. A mismatch stops export rather than silently falling back. Matching packs stage the title blink frames and inactive background map, then switch at VBlank without inserting a white frame. The Start cry is unchanged; early skip retains the safe normal setup. Features lists Seamless title · no entry white fade. Rebuild and check the uninterrupted final-frame transition, blinks, early skip, Start and Continue in a test copy.


> The title importer does not create your art for you. Use compatible assets you own or have permission to use, and keep the original source ZIP and a backup save. The screenshots show a synthetic practice project.

## Playing a Pokémon cry when you press Start
<a id="native-title-cry"></a>

If you want your title screen to play a Pokémon cry when the player presses A or START, you can choose one that is already in your game. This is separate from the title graphics, opening storyboard and music.


### Choose and queue the sound

1. Open Engine & source, attach a reviewed Heart & Soul source ZIP and open Features. Find Title button cry · optional.
2. Search for the Pokémon whose cry you want to use, then select it in Existing cry. If you have imported a replacement in the Cry Workshop, queue that change before selecting the title cry. The title setting uses the same cry slot.
3. Tap Queue title cry. To remove a title cry that is present in the attached source, choose No cry and queue it. Restore imported sound reverses your pending title sound setting without changing the title graphics. Undo and Redo work too.

![Find the title button cry setting](../../dist/manual-img/title-cry-practice-01-import.png)
*The synthetic practice project has no title cry assigned.*

_Capture: Studio v4.79.3 · R179-based unreleased title cry draft, actual phone-size synthetic practice project_

![Choose and queue a cry](../../dist/manual-img/title-cry-practice-02-queued.png)
*I have selected the example Pokémon in this practice project.*

_Capture: Studio v4.79.3 · R179-based unreleased title cry draft, actual phone-size synthetic practice project_


### Rebuild and check your title

4. Open Review & build and export your source ZIP. If the title cry was your only source change, you should see just src/title_screen.c modified. Rebuild using your project’s correct target.
5. Boot a test copy. Try A and START separately on the title, check that the clip plays once and that Continue opens normally. Skipping the opening is separate from accepting the title. The actual phone-size export, independent compile and wait-state tests have passed; native sound playback still needs verification.


> Use a cry from your own imported source or one you have permission to use. This setting does not edit a waveform or change music. Keep a backup of your original source and save.

## Scripting a battle with two NPCs
<a id="native-scripted-pair-battle"></a>

For this example I want two NPCs to approach the player and start a trainer battle. The encounter should only happen after the player has received the fossil in Mt Moon. It should play once, and losing should not count as beating the trainers.

**Why it works this way.** This is a reviewed PikaYellow source profile. The tool adds both native actor objects, dialogue, a trainer party and a victory flag in one go. It is not a general script builder for every game.


### Attach the project and import the graphics

1. Open Engine & source and attach the original reviewed PikaYellow source ZIP. Tap Tools, then Scripted pair battle under Maps & encounters. This option only appears for the reviewed map and source structure. The practice screenshots use synthetic data and artwork.
2. Prepare the two native actor sprite sheets. They must each have 9 frames, 32 × 32 pixels per frame, stored as native 4bpp and paired with a 16-colour JASC palette. Put them in a ZIP with the expected names. For this profile those are Jessie/Jessie_source_9frames_32x32.4bpp and Jessie/Jessie_palette.pal, and the same structure using James. Import that ZIP using Actor ZIP. The editor shows each first frame.
3. Import a separate 64 × 64 indexed PNG for the pair battle portrait. It needs at most 16 palette entries, with index 0 fully transparent and the other entries opaque. If you are combining two sprites, review or merge any extra colours in Sprite Workshop first.

![Find Scripted pair battle](../../dist/manual-img/pair-practice-01-setup.png)
*The practice source is synthetic and not a buildable game.*

_Capture: Studio v4.79.3 · R180-based unreleased scripted pair battle draft, actual phone-size synthetic practice project_

![Import both NPC sheets and the portrait](../../dist/manual-img/pair-practice-02-art.png)
*These deliberately simple practice sprites show which pieces of art Studio needs.*

_Capture: Studio v4.79.3 · R180-based unreleased scripted pair battle draft, actual phone-size synthetic practice project_


### Edit the dialogue and queue the scene

4. Choose each dialogue block from the dropdown. Type your lines, use New line or New page to add controls and Auto-fit to check how it fits. The battle defeat and retreat have separate dialogue blocks. The reviewed party in this example is a single battle: Ekans, Meowth and Koffing at level 14.
5. Tap Queue paired encounter. If you make a mistake, undo the queued change, discard unqueued edits or Restore original encounter state without losing the other edits in your project. Open Review & build, check the 19 changed files and export the source ZIP. The PikaYellow campaign has a custom build target (BUILD=pikayellow, CURATED_DEX=1) which requires reviewed external build tools.

![Edit the scripted dialogue](../../dist/manual-img/pair-practice-03-dialogue.png)
*Select the dialogue dropdown, change the text and Auto-fit if you need to.*

_Capture: Studio v4.79.3 · R180-based unreleased scripted pair battle draft, actual phone-size synthetic practice project_

![Review the source export](../../dist/manual-img/pair-practice-04-review.png)
*Check the list of changed files before exporting.*

_Capture: Studio v4.79.3 · R180-based unreleased scripted pair battle draft, actual phone-size synthetic practice project_


### Test the full encounter

6. Build your game with the appropriate source toolchain and keep a separate test save. Play through the original fossil quest, then walk through each of the two exit approach tiles (3,6 and 4,6). Check that both actors appear and approach you, that the portrait is displayed properly and that their three Pokémon are correct. Losing should give you a normal whiteout and allow a retry. Winning should remove both actors, preserve the fossil and prevent another battle. Save and cold reload, walk through both trigger cells again, and verify that the normal exit still works.


> The synthetic practice archive is for learning the editor, not a game or ROM. Native testing in the actual Yellow development candidate verified loss, retry from a cold save, both trigger tiles, victory, removing the actors, no repeat after saving and reloading, and the normal cave exit. The public screenshots contain synthetic practice artwork only.

## Building a Pokémon pasture beside Oak’s Lab
<a id="yellow-oaks-pasture"></a>

This is a good example of using the map editor to build an area that looks nice, then using events to make it actually work in-game. The idea is to give Oak a fenced yard with a few of his Pokémon strolling about. We want the player to be able to walk around the enclosure through the Lab, but not to get a wild encounter or catch any of the Pokémon.

**Why it works this way.** Map art and event behaviour are different things. This walkthrough uses normal Source maps tools for the layout and a general event-additions editor for the native door pair, non-combat Pokémon and NPC movement.


### Plan and paint the pasture

1. Head into Engine & source > Tools > Source maps and select PalletTown_Frlg. Tap Show source graphics. Red-tinted tiles are blocked; the untinted tiles are walkable. Our early Kanto town is 34 × 20 tiles after adding the neighbour house, so I’ve used the spare space to the east of the Lab without moving the houses or Route 1.
2. The pasture has its own darker grass, native white fence tiles, a tree, shrubs, flowers and a small pond. Select a tile from the Source map palette, or use the eyedropper to pick a tile that’s already there. Click Paint. Tick Copy sampled collision and elevation too only if those rules should be copied as well, then tap where you want the tile. For a straight fence use Line, or paint its tiles individually. If you know the tile ID you can also select it in the visible cell controls below the map and apply it. Make sure to block the fence, tree, shrubs and pond via Rules > Walking rules > Block, and leave the grassy lanes walkable. It’s important that we don’t turn the pasture into encounter grass.

![Open the map and plan your space](../../dist/manual-img/yellow-pasture-01-original.png)
*PokéBacon Studio v4.79.3 development build (PR255 base 5314de3 + Map event additions), Android-sized mobile view.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_

![Paint the grass, fence and landscaping](../../dist/manual-img/yellow-pasture-02-visual-fence-brush.png)
*Studio v4.79.3 development build, actual eyedropper and native fence brush.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_


### Build the second Lab entrance

3. I extended the east wing using its existing roof and wall tiles, then added a second green doorway. The doorway is at X 20, Y 13 and its landing is inside the fence. The fence has no opening into the town. Leave Oak’s original door and path intact. Check the entire outline for gaps. Queue the map changes.
4. Select PalletTown_ProfessorOaksLab_Frlg. Use its existing South exit carpet tile (metatile 824 / 0x338) and place a copy at X 11, Y 12. Keep collision 0 and elevation 3, matching the original carpet. Leave the original three exit tiles alone. Queue the map changes. Some other Lab graphic IDs are missing in the static preview, but this carpet has verified native warp behaviour.

![Give the Lab a second entrance](../../dist/manual-img/yellow-pasture-02-pasture-art.png)
*Studio v4.79.3 development build, complete actual canvas. Red tint shows collision; this is a source preview, not native gameplay.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_

![Place a matching exit inside the Lab](../../dist/manual-img/yellow-pasture-03-lab-exit.png)
*Studio v4.79.3 development build, actual Source maps editor. Existing missing graphic IDs are shown numerically.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_


### Connect the door and add roaming Pokémon

5. Open Tools > Map event additions > Link two new doors. For the first map, select PalletTown_Frlg and enter X 20, Y 13. For the return map select PalletTown_ProfessorOaksLab_Frlg and enter X 11, Y 12. Tap Add paired doors. Studio checks that both tiles use native doorway/warp rules and appends a reciprocal pair without renumbering the old warps.
6. Under Add roaming Pokémon choose PalletTown_Frlg, choose the species, and enter the starting tile and how far it can move. For Bulbasaur I used (25,12), up and down, range X 0/Y 1. Charmander (23,14), Squirtle (28,13) and Tauros (27,15) use left and right, range X 1/Y 0. Tap Add Pokémon for each one. Keep the little movement lanes clear of the fence, water and other objects. This action plays the Pokémon’s native cry when you interact with it, and marks it as seen only when you have a Pokédex. There’s no battle or catch, and the player’s party is unchanged.

![Link the two doors](../../dist/manual-img/yellow-pasture-04-pair-doors.png)
*Studio v4.79.3 development build, actual paired-door authoring screen.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_

![Add the Pokémon](../../dist/manual-img/yellow-pasture-05-add-mon.png)
*Studio v4.79.3 development build, actual native Pokémon object setup.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_


### Strolling resident and export

7. Open Make existing NPC stroll. Pick PB_PalletNeighbourHouse_Frlg, object index 0 (the resident). Choose Up and down, range X 0/Y 1. This changes only their movement, not the sprite chosen from the player's gender or the greeting script. Tap Set NPC movement, then check the pending additions and Queue map additions.
8. Tap Review & build and check the seven changed source files. Export source project ZIP. This particular combined PikaYellow campaign requires its reviewed custom build target outside the current mobile compiler. With the exported source built, play through the original starter and parcel events. Save a separate test copy.

![Make the neighbour move about as well](../../dist/manual-img/yellow-pasture-06-neighbour-stroll.png)
*Studio v4.79.3 development build, actual resident movement editor.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_

![Review and export](../../dist/manual-img/yellow-pasture-08-build-review.png)
*Studio v4.79.3 development build, actual reviewed source export workflow.*

_Capture: Studio v4.79.3 · unreleased R167-derived map event additions, actual Yellow source_


### Check the pasture and Seen flags in-game

9. Walk through the new Lab door and check the fence and pond block movement. Talk to each of the four roaming Pokémon. They make their own cries and increment Seen, not Caught, once you’ve received the Pokédex. The party and bag shouldn’t change. Before receiving the Pokédex, the same interaction plays the cry without adding a Seen flag.

![Walk into the fenced pasture](../../dist/manual-img/yellow-pasture-native-pasture-entry.png)
*The new Lab door leads to the enclosure, with Pokémon moving around inside.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R170 source, actual LCD_

![Check Seen rather than Caught](../../dist/manual-img/yellow-pasture-native-dex-seen.png)
*The native Pokédex after talking to the four Pokémon. This early R170 development build still uses the original Johto header; see the later R173 regional Pokédex chapter for the corrected native Kanto result.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R170 source, actual LCD_


### Check both doors and the save

10. Return to the Lab through the new door, and check the existing front door still works. Save normally and reopen the game. Make sure the Seen entries persist.

![Use the return door](../../dist/manual-img/yellow-pasture-native-lab-return.png)
*Walk back through the new eastern doorway to the Lab.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R170 source, actual LCD_


### Test both character choices

11. Finally, start a test game with each character choice. Green or Red should stroll around the new house, face you and say the appropriate greeting, without changing the existing starter event. These native test paths have been verified in R170.

![Green moves about the house](../../dist/manual-img/yellow-pasture-native-green-stroll-later.png)
*Actual native male-player path, with Green walking in her room.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R170 source, actual LCD_

![Red moves about the house](../../dist/manual-img/yellow-pasture-native-red-stroll-later.png)
*Actual native female-player path, with Red walking in his room.*

_Capture: Native gameplay · Studio v4.79.3 unreleased R170 source, actual LCD_


> Keep the enclosure accessible only through the Lab, and never mark the pasture as encounter grass. The Pokémon event marks Seen only after obtaining the Pokédex, not Caught, and preserves party and progression.
>
> An editor preview is not native gameplay proof. The actual phone-size source export and R170 native gameplay passed both door directions, all four cry/Seen actions, pre-dex interactions, the fence and pond, both resident variants, ordinary saving and independent cold reopening. For later refined pastures, see Make an existing door work as a side exit and Match ground under decorations and make a two-tile side mat. The R186 invisible-ground tool keeps the outdoor directional warp while blending it into grass; the earlier actual screenshots remain the R170 stages.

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

_Capture: Studio v4.74.6 · refreshed manual capture_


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
