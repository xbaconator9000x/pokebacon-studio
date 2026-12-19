# Tutorials

The same tutorials are in the app (Help, then Tutorials) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html). This file is generated from `dist/tutorials.js`, so edit that one.

- [Install the app and open your first ROM](#install) (5 min)
- [Change the wild Pokémon on a route](#wild) (5 min)
- [Change which level a Pokémon learns a move](#moves) (5 min)
- [Export movesets, items and moves without changing maps](#export-game-data) (3 min)
- [Safely edit an NPC with lots of dialogue](#npc-dialogue) (5 min)
- [Find game text without opening an event pin](#find-game-text) (4 min)
- [Edit an NPC walking sprite sheet](#npc-sprite-sheet) (4 min)
- [Use a source project (Heart & Soul, pokefirered, pokeemerald)](#source) (15 min)
- [Why the first build is quick, and what to do if it is not](#starter) (3 min)
- [Update the app and keep your work safe](#update) (2 min)
- [Report a bug so I can actually fix it](#bugs) (2 min)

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

This is the one people ask about most. You pick a route, change what appears and what level, then export a new ROM.

**Why it works this way.** Wild encounters are a table in the ROM, one row per map. Studio finds that table, edits the slots you change and leaves every other row alone. If the table needs more room it moves it and updates the pointers for you.

1. Open your ROM, then open the workspace hub and choose Game data.
2. Go to the Wild Pokémon tab and pick the map from the list.
3. Open the Grass table (or Water, Rocks or Fishing). Each slot has a species, a minimum level and a maximum level.
4. Change the species and levels you want, then choose Save encounters. You should see "Encounter table saved."
5. Export: Export, then Save playable ROM (.gba), then Compile & review, then Save .gba only.
6. Load the new .gba in your emulator and walk through the grass on that route.

- If you saw "Only the verified item table is editable for this layout", that was a bug. It is fixed in 4.74.2 and later. Update the app.
- Slot chances are fixed by the game. You change which Pokémon fills a slot, not how often the slot appears.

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
3. Leave Use static tiles on edited maps and Prepare shared native palettes off. In the current source editor these are under Map artwork options; in the signed Android 4.74.7 APK they appear directly in the export dialog. These are artwork options, not switches for writing game data.
4. Choose Compile & review. Open Game data written to this ROM and check for your changes, then choose Save .gba only for a playtest copy. Keep your editable project too.
5. Open the exported ROM in your emulator and check the actual move, item or learnset in-game.

- This exports other pending linked edits too. To export game data alone, use a project without pending map edits.
- If you changed map artwork as well, check the review for palette or animation warnings before saving.

## Safely edit an NPC with lots of dialogue
<a id="npc-dialogue"></a>

Change the words without replacing what the NPC does. Start with one message and try it in-game before rewriting the whole conversation.

**Why it works this way.** An NPC script can contain different messages for different conditions, as well as movement, rewards and flags. The original dialogue editor changes decoded text rather than replacing that script.

1. Keep a clean copy of the source ROM and back up your editable project.
2. Open the matching ROM and the imported map. Open the NPC pin and choose Edit original dialogue (keep script behaviour).
3. In the current source editor, choose the message and type normally. Use New line, New page, Scroll line or Player name to insert controls. Existing effects stay as labelled chips.
4. On the signed Android 4.74.7 APK, the editor uses plain text boxes instead. Leave existing player-name placeholders and text controls in place, including line, page and scroll breaks. The visual composer is not in that APK.
5. Use the preview’s Next and Scroll line buttons to read the conversation in order. The preview uses an example name and is a layout guide, not a screenshot of the game.
6. Do not enable Use this text as in-game dialogue (press A) on the pin. That replaces the imported interaction instead of editing its original text.
7. Choose Save messages, then Export, Save playable ROM (.gba) and Compile & review. Leave the artwork options off if you only changed text.
8. Save a separate .gba and speak to the NPC in-game. Read every page and test the other branches you expect, such as talking again after finishing the quest.

- Some decoded messages are shared, so test other interactions that use the same text. Keep long sentences short enough for the text box.
- If Edit original dialogue is missing, first reopen the matching ROM. The event may not have editable decoded text. Don’t replace the interaction as a workaround.
- On a matching ROM, pin settings only show fields that belong to that event: NPC visibility or movement, a trigger condition, or a hidden-item reward. Scripted conditions, movement and rewards stay untouched when you edit dialogue.

## Find game text without opening an event pin
<a id="find-game-text"></a>

Use ROM dialogue when you know the words but not the map or pin. Use Menu text for supported interface labels.

**Why it works this way.** ROM dialogue searches decoded scripts, including map-entry messages. It is not a whole-ROM text editor: unindexed text and unsupported menu labels are not editable here.

1. Open the matching ROM. Go to Projects, then Game text and rules, then ROM dialogue.
2. Search for a line and pick a result. Review the maps and decoded references that will use it, then edit. The current source editor offers a visual composer; the signed 4.74.7 APK uses the existing text editor.
3. For supported interface labels, go back to Projects, then Game text and rules, then Menu text. This uses a separate editor for verified slots.
4. Save your edit, compile and review a separate .gba, then check the relevant conversation or menu in-game.

## Edit an NPC walking sprite sheet
<a id="npc-sprite-sheet"></a>

Starting from scratch? Open Choose NPC appearance and select an original Studio template. They work offline without a ROM. To collect art from games, open Sprite library and choose Add GBA games. Pick one or more compatible .gba files, then find a sprite by game, name or #number. Select a game and open Manage selected game to rename it in the library. This leaves your project ROM unchanged. In Sprite workshop, choose Trainer portraits under Type to find supported battle portraits. Re-add a previously imported GBA file to refresh its library entry. From 4.74.8, you can switch between all nine walking poses on one canvas and a single frame for close work.

**Why it works this way.** Both views edit the same frames. Importing a nine-frame sheet into a custom group splits it into poses instead of shrinking it onto one frame.

1. Open Sprite workshop, then create a Character group or pick an existing group. Open its Overworld view.
2. Choose Sheet. The rows are down, up and side. Each shows standing, step 1 and step 2. Tap a pose to work on it directly.
3. Choose Single frame for a closer view. Use the Overworld frame list to pick the pose and Ghost previous to see the preceding pose in that direction. The ghost does not export.
4. To import a whole sheet, open File, then Import / resize picture. For 16 × 32 poses, use a 144 × 32 strip or a 48 × 96 grid with no gutters. If the first three poses are standing down, up and sideways, choose Standing poses first. Check the preview before you choose Replace nine frames.
5. Choose Save group to project. This saves the artwork; assigning it to an in-game NPC is a separate step.

- Whole-sheet import is for custom groups. For an existing ROM sprite, use a custom copy for sheet import or replace its frames individually. Locked or layered frames are not overwritten by whole-sheet import.
- A custom group shares its palette across views. Extracting a new palette can recolour its portrait too.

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

1. Download the new APK from the latest release and open it. Android installs it over the old one.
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
