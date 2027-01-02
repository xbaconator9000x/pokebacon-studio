# PokéBacon Studio

## What is PokéBacon Studio?

**Build and edit Pokémon GBA ROM hacks on your phone, Android handheld or computer.**

The idea is to bring the tools you need to make a Pokémon hack into one place, with an interface that also works on a touchscreen.

You can work on a supported GBA ROM or source project, build maps, write events and dialogue, edit Pokémon and trainers, make sprites and music, playtest your changes, and export a separate ROM where the base supports it. PokéBacon isn't a new game engine, and you don't need to start your hack from scratch.

**Current release: 4.92.0** ([release notes](release-notes/v4.92.0.md))

- [Download the Android APK](https://github.com/xbaconator9000x/pokebacon-studio/releases/latest) (look under Assets for the APK). The app works offline.
- [Open the web editor](https://xbaconator9000x.github.io/pokebacon-studio/) (no installation required).
- [Read the training manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html) and [step-by-step tutorials](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html).

## Why I made it

I originally started this project because I was frustrated by how difficult it was to make a ROM hack on Android. I wanted to be able to work on my own project on my phone, and I wanted to learn how to code. I figured ChatGPT might be able to teach me.

The idea with PokéBacon Studio is to lower the barrier for entry into romhacking. Not everyone has easy access to a computer, and even if they do, learning how to use a dozen different tools can be fairly intimidating if you've never made a hack before.

## AI disclosure

I want to be very upfront about how extensively AI has been used in the development of PokéBacon Studio. When I first started showing people the app, I went so far as to call it Vibeware and say that it was 99.99% AI coded. In retrospect, I don't think that was a particularly fair assessment of my own contribution. I've written a significant amount of code myself, designed the app and its features, and spent a good chunk of my time testing the damn thing (and yelling at ChatGPT and Claude when things inevitably broke).

Having said that, AI has been used VERY extensively. There were plenty of times where I knew exactly what I wanted to do, but couldn't figure out how to get from A to B with my own code. That's where AI was particularly useful. It's also been instrumental in helping me debug things and run regression tests. The ideas, design and creative direction behind Studio are mine; I used AI as a coding and testing tool to help implement them.

Broadly speaking, I don't believe in using AI in creative projects. But I'd like to think that using AI to help develop a tool that allows people to express themselves creatively without having to rely on AI themselves could actually be a net positive. There are optional generation tools in Studio, but you don't need to use them to make your own hack.

PokéBacon Studio isn't going to make a game for you. You still need to put in the work, and that's kind of the point. I'd just like to make it a little easier for people to do so. Hopefully somebody who otherwise wouldn't have tried their hand at romhacking will give it a go.

## Current features

These are available in the current release. What you can actually write into a game depends on the base ROM or source project you're using.

- **Map and region editor:** paint tiles and layers, edit collision, place buildings and trees, link routes and interiors, generate towns or a small region, and import supported Cartographer projects.
- **Events and scripting:** place NPCs and triggers, write dialogue, set conditions and flags, create quests and shops, and preview scenes. Import and export supported events as JSON.
- **Pokémon and game data:** edit supported Pokémon stats, types, abilities, movesets, trainers, encounters, items and evolution data. Edit supported IV/EV displays, nature colours, badges and game settings. Import portable Pokémon packages, including adding new species to reviewed Emerald Expansion source.
- **Sprite workshop:** create and edit front and back battle sprites, icons, overworld frames and palettes, make NPCs from reusable parts, copy/paste pixel selections, draw with layers and edit supported player throwing animations. A sprite group keeps the artwork and palettes for one Pokémon or character together.
- **Battle and engine tools:** edit supported moves and animations, create custom ability recipes and configure held-item type/form rules. Reviewed source projects can compile supported changes; unsupported recipes remain editable drafts.
- **Interface designer:** edit supported menus, battle panels, party screens and Pokédex colours, or draft new layouts using menu references.
- **Music maker:** import MIDI or compatible ROM tracks, edit notes and arrangements, compose new music, and preview it.
- **HexManiac Advance and Porymap:** import and export supported file formats, use reviewed hex, text, pointer, Thumb-1 and source-map tools alongside the existing visual editors.
- **PokéDaisy:** export candidate game kits for reviewed GBA versions. These aren't universal compatibility patches.
- **Playtesting, source builds and export:** check errors, preview maps and events, build supported decompilation projects, and export a separate ROM. Keep editable project backups without altering your original ROM.

There are more detailed examples and guides further down the page.

## What's new in 4.92.0

- Work on existing maps in the ordinary Map Maker with reviewed game source attached. Paint native tiles, edit walking rules, separate a shared layout, set conditional map states, link doors and move original room characters.
- Edit existing NPC movement, dialogue and supported interactions, or place a trainer from Events. Dialogue automatically fits the two-line game box and preserves intentional page breaks.
- Rotate or mirror assets without losing their walking and layer masks.
- Projects now shows whether the matching ROM or source is attached, with backup and restore controls. Normal Export includes source ZIP review.
- Game rules includes trainer prize and blackout money controls for reviewed source projects.
- Review bag capacity for the supported Yellow source, export the expanded bag and convert a copy of an old save.
- Added the Snorlax launcher with optional sound and matching colours.

## What's new in 4.91.0

- Nineteen Ball-themed launchers and a Groudon-themed launcher, with random selection and optional matching editor colours. Light, dark and device-controlled modes remain separate.
- Reworked startup timing to prevent the map flashing before the launcher. Android uses a native sound player when you tap to open.
- The move picker now shows type, category, power, accuracy, PP, descriptions and the available learn methods from supported game data.
- Trainer Pokémon editing shows a stat graph, IVs, EVs and the allocated EV budget. Item pickers sort names alphabetically.
- Create visible or hidden one-time pickups without loading a ROM, with the standard item sequence and optional dialogue. One-time trainer rewards also support optional dialogue before and after the reward.

## What's new in 4.90.0

- Reworked the startup screen with Poké Ball, Great Ball and Ultra Ball clamshell themes, a tap-to-open animation and an optional opening sound. The intro is now on by default for new installs and web users. You can disable it or mute it separately in Appearance; your previous choices are retained.
- Updated the app icon on Android and the web.
- Trainer Workshop now keeps unfinished drafts when you close the window or reload your project. Search for moves by name or learn method, with clearer results for touch users.
- See the actual map artwork, objects and obstacles when placing a trainer, and tap a tile to draw their line of sight.
- Create double battles with one trainer or a pair of trainers in reviewed source projects. Set each trainer's position and facing on the map while sharing the same battle team and defeat flag.

See the [startup guide](https://xbaconator9000x.github.io/pokebacon-studio/startup-intro-guide.html) and the [training manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). Native trainer features depend on the attached source project.

## Previously in 4.89.0

- Fixed placing trainers directly from a map JSON when the matching native source ZIP is attached. You no longer need to open the compiled GBA as well.
- Native Kanto maps with custom names, including the Magnetic Cave, are available from the source Trainer Workshop. Reviewed cave floors can now receive trainer events, with the same collision and occupancy checks.
- Studio verifies the native map identity and its original blocks against the attached source rather than guessing from the name. Your editable map JSON remains intact; native trainer changes are queued for source export.

## Previously in 4.88.0

- Import large collections of individual PNGs as artwork ZIPs (up to 2,048 images in one pack). Keep the original files, folders, palettes and transparency, and search the collection without filling the whole object gallery.
- Turn imported artwork into a new reusable object, tile or plant template. Set its walking rules and visual layer in Asset Workshop without changing the original artwork.
- Export a raw PNG pack or an editable Studio asset set. Supplied, validated native plane and palette references are retained, but an image-only ZIP doesn't tell Studio how to assign native ROM tiles or collision automatically.

See the [reusable asset sets guide](https://xbaconator9000x.github.io/pokebacon-studio/asset-set-guide.html) for the new workflow.

## Previously in 4.87.0

- Asset Workshop can now copy artwork directly from a tile bank or an existing map object. Edit the copy's colours, pixels, collision and layering, then save it as a reusable template. Export selected assets as individual PNGs and editable metadata in a ZIP.
- Added 18 native Trainer class presets for the reviewed Yellow Heart & Soul source. Choose Hiker, Pokémaniac or another available class and Studio links the battle portrait, overworld sprite and encounter music automatically.
- Sprite Workshop now supports custom animation groups with editable frame sizes, sheet layouts, playback and timing, and PNG and JSON exports.
- Added a PokéMart stock editor for reviewed source projects, including individual clerk branches and shared badge-based stock. Item prices remain unchanged.
- Added an optional Android startup intro with three styles and an optional opening sound. Find it in Appearance; it is off by default.

See the [training manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html) and [release notes](release-notes/v4.87.0.md) for the workflows and their current engine-specific limits.

## Previously in 4.86.0

- Reworked Trainer Workshop: put a trainer on the map, set their team, sightline, dialogue, nature, ability, IVs, EVs, held items and trainer bag. Leave their moves at the native level-up default or choose moves deliberately.
- Reviewed Yellow Heart & Soul source projects also support new trainer classes, custom battle artwork, custom money/rewards and loss behaviour, and staged Vs Seeker rematches. The source move picker shows verified level, TM, tutor and egg methods.
- Added native Poké Ball and hidden-item presets, and a native Strength boulder placement tool on reviewed builds.
- Studio now checks for a new stable version when it starts, with an unobtrusive notice that can be dismissed.

See the [training manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html) and [release notes](release-notes/v4.86.0.md) for supported native workflows. Compiled ROMs and source ZIPs have different capabilities.

## Previously in 4.85.0

- Added Title Workshop and a 240 × 160 layered title canvas. You can arrange your own artwork and preview the timing, and edit reviewed native static title layers in supported ROMs.
- Added a tool to change the visible words on FireRed's logo while retaining the original artwork. Original layer import, foreground and background replacement are supported on the reviewed US FireRed 1.0 and 1.1 ROMs.
- Added a Save compatibility review when exporting ROMs, plus an explicit fix for the reviewed legacy Yellow C27 header. Other custom ROM headers are not silently changed.
- Added configurable money loss on blackout in reviewed Emerald ROMs and source projects, including the FireRed-style calculation based on badges and the highest-level Pokémon.
- Fixed map discovery for reviewed layouts with empty map groups, and fixed editing existing packed hidden-item rewards in reviewed Heart & Soul and Yellow builds.

Read the [Title Workshop guide](https://xbaconator9000x.github.io/pokebacon-studio/title-workshop-guide.html) and [full release notes](release-notes/v4.85.0.md) for supported versions and limitations.

## Previously in 4.84.0

- The numeric IV/EV summary on FireRed and LeafGreen now works the way Pokémon Heart & Soul does it. On the Skills page, press R for IVs, L for EVs and Start to go back to the stats. The numbers replace the stats in place, so nothing else on the screen changes. This replaces the old A button title swap, which is what caused the flashes.
- Scrolling between Pokémon now looks exactly like the stock game, frame for frame. The view goes back to stats when you change Pokémon or page.
- L and R normally open the Help system on FireRed and LeafGreen, so the patch stops that on the Skills page only. It works with the default Help setting and the L=A setting. With the L/R setting, L and R still flip pages, and Start steps through IVs, EVs and stats.
- Added FireRed 1.1 and LeafGreen 1.0, so all four FireRed and LeafGreen versions (US) are covered. Emerald, Ruby and Sapphire still use the A button version.
- Already patched FireRed 1.0 and LeafGreen 1.1 ROMs: load it, leave the numeric IV/EV summary On and export again. It upgrades in place, and turning it Off still restores the stock ROM byte for byte.
- Checked on all four versions with a full party, comparing whole screens frame by frame for R, L and Start, scrolling up and down, and the Info and Moves pages. Also checked the L=A and L/R settings on FireRed 1.0, and together with the nature colours option.

## What's new in 4.83.4

- Fixed the title flash when scrolling between Pokémon on the FireRed summary screen, without losing the Pokémon's name. See the [release notes](release-notes/v4.83.4.md).

## Previously in 4.83.3

- Fixed the missing Pokémon name on the FireRed summary screen caused by 4.83.2. See the [release notes](release-notes/v4.83.3.md).

## Previously in 4.83.2

- Fixed the title flash when scrolling between Pokémon on the FireRed summary screen. See the [release notes](release-notes/v4.83.2.md).

## Previously in 4.83.1

- Fixed the title flash on the FireRed summary screen when switching Stats, IVs and EVs. See the [release notes](release-notes/v4.83.1.md).

## Previously in 4.83.0

- Import maps straight from an attached source project, exit side for templates and a Safari Zone step display fix for FireRed 1.0. See the [release notes](release-notes/v4.83.0.md).
- Cave entrances for north, south, east and west walls in the Doors list. See the [release notes](release-notes/v4.83.0.md).
- Map templates: make a cave, route, town, island and more from your loaded game's own tiles. See the [release notes](release-notes/v4.82.0.md).
- Inspect and reduce estimated map palette banks with a lossless grouping search and a near-colour preview.
- The Rules overlay distinguishes actual upper-layer artwork from empty native layers. Berry soil marks a blocked planting tile with the reviewed source rule; soil alone is not a persistent tree.
- The source tools include dialogue mugshots, reviewed map conversion, pre-title voice/effect cues and an optional title-entry fade setting. Native support remains profile-specific.
- The training manual has updated phone screenshots and walkthroughs. See the [release notes](release-notes/v4.82.0.md) for exact scope.

## What's new in 4.80.0

- Tap a map palette warning to see precisely which 8 × 8 tiles are over the limit, inspect their colours and merge a shade in just that map. See how many visible pixels use a colour before changing it. Map layers have separate Paint, Erase and Pick controls; connected walls and fences have their own eraser.
- New source-map tools for compatible projects, including graphical painting, walking rules, safer warp and door editing, and reviewed event additions. Source imports and export/reopen have more recovery checks.
- Cry Workshop, reviewed native title graphics and layered opening storyboard import, optional title-button cry, and a reviewed scripted pair battle tool.
- Reviewed Heart & Soul source can make the regional Pokédex and summary number follow the current region. The training manual now walks through the new editors.

See the [release notes](release-notes/v4.80.0.md) for compatibility and verification scope. Keep a backup of your editable projects, original source and saves.

## What's new in 4.79.3

- Workshop More and Tools menus stay on screen when opened and rotated on mobile.
- NPC Workshop separates overworld, trainer front and backsprite editing, with blank and duplicate back frames. See the [release notes](release-notes/v4.79.3.md) for verification scope.

## What's new in 4.79.2

- Choose Light, Dark or Device default without changing your project, and undo up to 100 recent edits within the existing memory limit.
- Adjust multiple sprite palette colours together and reconnect compatible source projects after reopening.
- Edit supported evolutions and more gameplay settings in reviewed source projects. See the [release notes](release-notes/v4.79.2.md) for details and verification scope.

## What's new in 4.79.1

Fixed distorted lettering in the FireRed Start menu, Options screen and Trainer Card previews, and made the whole preview fit beside the controls in landscape. Tested actual mobile editing, orientation changes, ROM export and reopening, plus 41 focused regression tests. No in-game layout writer changes.

## What's new in 4.79.0

- A much more compact Encounter editor, with readable Pokémon names, sprite icons, searchable routes and direct access from maps.
- Editable native encounter percentages for reviewed stock FireRed and Emerald, plus portable weighted encounter packages and reviewed source editing. Named Emerald caves distinguish floors, empty areas and the read-only Altering Cave variants.
- Region-map artwork and markers, improved Workshop navigation, and searchable Engine Settings.
- Reviewed source settings for Safari admission and balls, indoor/early running, and Mirage Island's extra daily chance and guarantee after defeating the Elite Four.

See the [release notes](release-notes/v4.79.0.md) for confirmed scope and remaining native gameplay checks. Keep a backup of your projects.

## What's new in 4.78.0

- **Pokémon Workshop:** create a portable species from scratch or register an existing sprite group, then work through artwork, typing, stats, evolution, forms, drops, learnsets and breeding.
- **NPC Workshop:** reuse the Sprite Workshop and NPC Creator (including swapping heads and bodies). Build ordinary NPCs or trainers with conditional teams and place them on a map.
- **Tile Workshop:** create tiles, props and tilesets, edit frames and palettes, preview animations and add the artwork to your map library.
- **Check for updates:** open Projects and check for new releases. See your installed version, its release date, the latest release and its notes. Choose whether to install the official Android APK or open GitHub. No automatic downloads or installs.
- **Native source map editing:** reviewed reciprocal warp editing, native coordinate-trigger comparisons and duplication of compatible ordinary NPC events.

The new workshops reuse the existing editors; they don't replace them. Some native installation options are still limited to reviewed source projects, and custom trainer AI or unsupported assets remain drafts rather than pretending to be installed.

## Planned features

Ultimately, I'd like PokéBacon to be the one tool you can use to build a whole Pokémon hack rather than having to jump between editors. A few of the bigger things I want to work towards:

- Full HexManiac Advance and Porymap feature parity, including more of their native editing workflows and file formats.
- Better support for existing ROM hacks, source projects, expanded game bases and PokéDaisy compatibility.
- More freedom in creating custom moves, abilities, evolutions, items, forms and battle mechanics.
- More editable native interfaces, map/event scripting and art/animation tools.
- Configurable crafting, material drops, vendors, lures and catch combos, with reusable recipes and JSON settings.
- Expanded ROM/engine workflows, including XGBA integration where the target supports it.

See the [roadmap](docs/feature-audit/ROADMAP.md) and [feature backlog](https://github.com/xbaconator9000x/pokebacon-studio/issues/15) for more detail. These are things I'm working towards, not a list of features that are already available.

## Compatibility and a few things to keep in mind

The editor is intended for Generation III GBA games. Reviewed stock profiles include FireRed, LeafGreen, Ruby, Sapphire and Emerald, with further profile-specific support for ROM hacks and decompilation projects such as Emerald Expansion, Heart & Soul and Shattered. Not every version of a game exposes the same tables or has the same engine features.

Some changes can be applied directly to a compiled ROM. Others need a compatible source project and a rebuild. If Studio doesn't recognise a native layout or cannot safely export a change, it should tell you rather than guess at ROM addresses.

You'll need to provide your own authorised game files. No ROMs are included. Keep a backup of your project, ROM and saves before trying an update or an experimental export.

## Try it

**[Download the Android APK](https://github.com/xbaconator9000x/pokebacon-studio/releases/latest)** — grab the `.apk` under Assets, open it on your phone and allow installation from your browser when Android asks.

**[Open the web editor](https://xbaconator9000x.github.io/pokebacon-studio/)** — no install needed. Open the link in your browser, choose **Open ROM**, and select your own `.gba` file. You don't need GitHub or a development setup to use it.

[Launcher page](https://xbaconator9000x.github.io/pokebacon-studio/launcher.html) has shortcuts to the editor, Android download and tutorials. The editor link above still opens the app directly.

The Android APK packages the editor for offline use. The browser version is available at the link above. Back up your projects before clearing app or browser data; those saves aren't a cloud account or an automatic sync between devices.

**[Install the web app on your Home Screen](https://xbaconator9000x.github.io/pokebacon-studio/install.html)** — Android gets an install prompt when supported; iPhone and iPad get the short Safari instructions. The Apple web version needs no signing or App Store download. It uses the same web editor; keep exported project backups.

**iPhone and iPad:** the native offline port is available to build from [the iOS project](ios/README.md). It includes Files import/export, Share and a Back button. [Release downloads](https://github.com/xbaconator9000x/pokebacon-studio/releases/latest) include an unsigned iOS device package and an Apple Silicon simulator build. Installing on an iPhone still needs Apple signing; there is no App Store or TestFlight download yet.

**Found a bug or something that won’t work?** [Open an issue](https://github.com/xbaconator9000x/pokebacon-studio/issues) and tell me what you were doing, your app version and device/browser. Screenshots or a short screen recording would be brilliant, plus the steps to make it happen again.

**[Training manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html)** — the whole process in order, with screenshots. The [written version](docs/manual/README.md) and [printable PDF](docs/manual/PokeBacon-Studio-Training-Manual.pdf?raw=true) are in the repo.

**[Tutorials](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html)** — editing wild Pokémon and moves, using source projects, and updating. The [written version](docs/tutorials/README.md) is in the repo.

- [Export movesets, items or moves](docs/tutorials/README.md#export-game-data): leave the two map artwork options off. Only tick **Export only the linked maps** if you're happy keeping unlinked maps and copies out of the ROM. Use **Compile & review** to check what was written.
- [Edit long NPC dialogue](docs/tutorials/README.md#npc-dialogue): open the imported pin and choose **Edit original dialogue (keep script behaviour)**. Test each branch in a separate export. On the current source editor, pin settings only show fields that apply to the event, such as NPC movement, a trigger condition or a hidden-item reward. Editing dialogue doesn't change the original script.
- [Find game text without a pin](docs/tutorials/README.md#find-game-text): go to **Projects → Game text and rules → ROM dialogue** to search decoded messages, including map-entry text. Use **Menu text** for supported menu labels. Unindexed text isn't editable through these tools.

See the [Starting options and Dex expansion notes](docs/feature-audit/STARTING_OPTIONS_DEV.md) for planned engine-specific features and verified FireRed source options.

Development tracking: [capability audit and current roadmap](docs/feature-audit/README.md)
· [feature backlog #15](https://github.com/xbaconator9000x/pokebacon-studio/issues/15)
· [acceptance evidence](docs/feature-audit/VERIFICATION.md).
The audit distinguishes implemented, tested, integrated and released features.

## What's new in 4.77.0

HexManiac Advance and Porymap interoperability, native source map tools, custom ability recipes, and candidate PokéDaisy game-kit export have been added to the existing Studio workflows. See the [release notes](release-notes/v4.77.0.md) for features and supported scope.

## What's new in 4.76.0

Pick a map tile, create an event and choose **Add a character → Create an NPC**. Choose a head and body, adjust the neck or colours, then tap **Use this NPC** and **Save event**. For an existing custom event, start with **Change character**.

You can also start from **Sprite workshop → Sprite library → Create an NPC**. The character becomes an editable project sprite. PNG exports a nine-frame strip. Group JSON preserves the indexed frames and palette.

- Eight Studio templates work offline. Add compatible personal GBA games through **Sprite library → Add GBA games**. Open **Load private parts** for a workshop library.json with Shattered hair, tops and trousers. The optional pack stays local and needs reloading after restarting Studio. Saved characters keep their artwork.
- The preview shows four directions, with east mirrored from west. The editor keeps 16 × 32 or 32 × 32 frames and fits the combined palette to 15 visible colours plus transparency.
- Map placement works in the project. Existing ROM export checks still apply. Some ROMs lack compatible slots or use shared palettes. Keep a project backup before installing an update.

## What's new in 4.75.6

- **Menu Studio:** open **Interface designer → More → Menu Studio**. Pick a game and menu independently, use a local reference screenshot, modify colours, windows and text, and save a reusable layout JSON. Native battle panels, party colours and field-menu position are verified for exact stock FireRed, LeafGreen and Emerald. Emerald also supports native Summary, Hoenn Pokédex and both Bag background palettes. Other cross-engine layouts are editable drafts, not automatic native menu swaps.
- **Custom held-item rules:** **Engine & source → Held-item forms** now supports exact Pokémon/forms, entire evolutionary lines or every Pokémon, and up to four ordered type/form effects. Reviewed Emerald Expansion source accepts supported native items and complete project-created hold-only items. Review and export source, then compile externally. Unsupported rules remain drafts; in-app compilation of this generalized feature isn't enabled.
- **Event JSON:** import or export standalone events on the five reviewed original GBA games. Review bindings and persistent flags; unsupported native instructions are not imported.
- **Stats, badges and Pokémon:** native IV/EV views and optional red/blue nature-stat highlights are checked on all five stock titles. Badge editing is profile-specific; supported portable species JSON/ZIP packages can install new species in the reviewed pristine Emerald Expansion source using the pinned compiler pack.

[Menu Studio guide](docs/feature-audit/MENU_STUDIO_DEV.md) · [Held-rule guide](docs/GENERAL_HELD_RULES.md) · [Event JSON](docs/manual/EVENT_JSON.md) · [Portable species](docs/POKEMON_SPECIES_PACK.md) · [Consolidated acceptance evidence](docs/feature-audit/CONSOLIDATED_CANDIDATE.md)

## What's new in 4.75.5

- **Sprite workshop:** choose **Select**, drag a box, then drag inside it to move pixels. Open **Tools** for Copy, Cut and Paste; after choosing Paste, tap or drag to place it. **Paste as layer** keeps the drawing editable separately. Only flattened visible pixels are saved to the game, transparent copied pixels preserve existing art, and sprite dimensions and palette limits stay unchanged. [Step-by-step guide](docs/SPRITE_PIXEL_SELECTION.md).
- **Mobile layout:** rotating from portrait to landscape and back retains the active canvas, selection and open tools. The Pokémon editor's **More** menu stays inside the visible page.

## What's new in 4.75.4

- **Heart & Soul 2.0.6 source:** in **Engine & source → Ability rules**, bind an incoming damage recipe to Fluffy. Combine Fire, Water, Ice, Electric, Ground and contact conditions. This replaces the existing ability for every Pokémon that has it. It does not create a new ability ID, implement arbitrary switch-in effects or patch a compiled H&S ROM.
- **Heart & Soul source ZIP builds:** the included external build helper now selects the correct H&S target, keeps native source multiboot files, and handles ZIPs without Git history in a temporary copy. Export, then use `python3 studio/build-source-project.py --build` on a computer with the project toolchain. Always try a copied save first.
- Verified 20 native battle cases (10 stock and 10 edited), the phone-sized source editor, project reopen, complete source export, actual native build and Save/Continue. [Technical evidence](docs/feature-audit/HNS206_ABILITY_CANDIDATE.md).

## What's new in 4.75.3

Reviewed Emerald Expansion source supports new move and ability slots, ordered secondary effects, animation selection, switch-in rain rules, and held-item forms including the Snag test binding. See [compatibility and build checks](docs/feature-audit/BATTLE_AUTHORING_INTEGRATION.md).

## What's new in 4.75.2

- **Engine settings:** in **Game workshop → More → Engine settings**, turn on National Mode for new games, change Safari Zone steps (1–65,535), or simplify Hoenn fishing so only one successful hook is needed. Availability depends on a verified native code layout. These edit the exported ROM, not just a Studio project note. National Mode doesn't hand out the Pokédex early or remove other story restrictions.
- **Player throwing animations:** open a compatible ROM, then **Sprite workshop → ROM · Player throwing animations** (or **Player & custom characters**). Edit each original throwing pose, use the original pose as a trace ghost, copy a template or use a blank frame, and preview the game's original sequence. Trace ghosts don't appear in your export. The throwing palette is separate from your other sprites.
- Checked native slots for FireRed US 1.0/1.1, LeafGreen US 1.1, Emerald US 1.0, Ruby US 1.1 and Sapphire US 1.2. ROM slots stay separate, and the source ROM stays untouched. Unsupported revisions and custom frame layouts are not guessed.

Compatible FireRed and Emerald source options are also available in **Engine & source → Features**. Rebuild the source to use them; source export checks are separate from the compiled-ROM gameplay tests.

[Engine settings walkthrough](docs/tutorials/README.md#native-engine-settings) · [Player throwing animation walkthrough](docs/tutorials/player-throwing-sprites.md)

## What's new in 4.75.1

- **Preview move animations before saving.** Open **Game data → Moves**, select Scratch or Tackle on original US Emerald or FireRed 1.0, then tap **Preview animation**. On original US LeafGreen, Ruby and Sapphire 1.0, use Scratch. The preview runs the current visuals in a separate mGBA battle without changing your project or save.
- **Sprite workshop → Move animation timing** lets you preview and adjust Scratch’s original impact shake on original US Emerald and FireRed 1.0. It doesn’t draw new effects or change damage.

[Move animation walkthrough](docs/tutorials/README.md#battle-editing)

## What's new in 4.75.0

- **Game data → Moves:** copy settings from another move and use verified built-in battle effects. Stock English GBA games support specific presets, not arbitrary battle scripting. Heart & Soul 2.0.6 lets you set Physical or Special damage in Modern mode and toggle contact separately. On supported stock ROMs, Scratch can borrow Thunderbolt's animation or adjust its original impact shake; Emerald also exposes timing controls.
- **Ability recipes:** reuse and share rule recipes between Studio projects. Native compilation is limited to the recognised Shattered profile and the rules its exporter accepts. Move rules under **Plan extra effects** are notes for your project, not executable game logic.
- **Engine & source → Features → Starting options:** supported pokefirered source projects can turn on National Mode for new games, enable direct-use trade evolution items or add the Link Cable, and use an optional one-hour gameplay clock for Eevee’s day/night friendship evolutions. Rebuild the source; these are not switches for editing an already-compiled ROM.
- **Sprite workshop:** import supported sprites from your own GBA games into an offline library and use original Studio templates. Trainer portraits are separate from NPC walking sprites. In a custom group, choose to keep the palette or extract colours for just the selected view and variant, without recolouring other views.
- **Help:** print the entire training manual or [download the PDF](docs/manual/PokeBacon-Studio-Training-Manual.pdf?raw=true).

[Battle editing tutorial](docs/tutorials/README.md#battle-editing) · [Sprite library tutorial](docs/tutorials/README.md#sprite-library) · [FireRed starting options](docs/tutorials/README.md#starting-options)

### Earlier updates

- Edit nine overworld poses on one canvas or switch to a single frame with a previous-pose guide. Import a whole walking sheet into a custom Character group without shrinking it.
- Heart & Soul 2.0.6: recolour Johto flowers, shore water and edges, or waterfalls under **Projects → Animated tiles**. The original animation timing stays in place.
- You can now build a ROM from decomp source on the device (pokeemerald, pokefirered, pokeemerald-expansion and Heart & Soul). Import the source, edit it, then use Build ROM here. Nothing gets uploaded.
- The first build starts from a ready-made build of the same game, so only the files you changed get compiled. If that starter can't be loaded, the build now stops and tells you, instead of quietly compiling everything.
- Projects now hold up to 300 maps instead of 80, and you can unload finished maps to make room. Heart & Soul has 981 maps, so you load the area you're working on and the rest stay as they are in the ROM.
- Wild Pokémon and level-up move edits now save on ROMs where only the item table used to be editable. That was a bug, and it's fixed.
- Heart & Soul builds now open for Pokémon, moves, trainers and wild encounters.
- The Android app can download the compiler and starter builds, and only those, from the published page.
- There's now a full [training manual](docs/manual/README.md) that walks through making a hack from start to finish, with screenshots, plus an [interactive version](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). It's in the app under Help too.
- There are now step by step [tutorials](docs/tutorials/README.md), and an [interactive version](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html) that's also in the app under Help.

## On a phone

Here’s what it looks like on a phone. The clips show Projects, workspace switching and returning to the map, captured from the native iOS and Android builds. System bars are cropped.

| iPhone · development build | Android |
| --- | --- |
| ![Opening projects and switching workspaces on iOS](docs/previews/ios-phone.gif) | ![Opening projects and switching workspaces on Android](docs/previews/android-phone.gif) |

[Compare the native layouts](docs/previews/native-phone-layouts.png) · [iPhone screenshot](docs/previews/ios-phone.png) · [Android screenshot](docs/previews/android-phone.png)

## Expanded FireRed

Open **Engine & source project → Create expanded FireRed ROM**, choose clean FireRed USA 1.0, and save a separate ROM with Shiny’s CFRU Expansion and DPE Gen 9. The prepared pack runs offline, includes expanded Pokémon/data and sprite editing, and reserves its own space for Studio quest progress. Open the resulting ROM to edit it. Start a new game for this save layout.

This is an **engine preview**. Boot, the opening, native saving and fresh-boot loading, and expanded data edit round trips are checked. Every battle mechanic and a complete campaign have not been audited. The pack uses a fixed configuration; arbitrary compile-time switches still need rebuilding. Extended evolution authoring and time-of-day encounter overrides remain source tasks.

Engine versions and upstream credits are included in [the engine notices](dist/assets/engines/notices/README.txt). The [build helper](scripts/build-expanded-engine.py) and [source patches](scripts/engine-patches) reproduce the engine changes using the pinned upstream sources and your own base ROM.

## Region builder · beta

Start with **Projects → Build a region**. Pick the number of outdoor maps and settlements, choose meadow or forest geography, then reroll until you like the layout. Select a location to rename it or change its terrain. Add extra connections, or remove one—the planner stops you isolating part of the region.

Build the plan into editable maps with scrolling exits, whole trees and buildings, and optional linked interiors. Pick from the included building sources, with Pokémon Centres, marts and gyms available. The walking checks cover exits and entrances before anything is added to your project. Adding a region is one undoable edit.

![A generated region with connected settlements and routes](docs/previews/generated-region.png)

This is a starting world to build your hack around. The first version supports 6–20 outdoor maps, 2–6 settlements, meadow/forest terrain and village/town layouts. Encounters, quests, progression, other region biomes and native Town Map artwork still need authoring. Your ROM's export capacity is checked separately. [Region builder guide](docs/region-builder.md).

## Cartographer region imports

Generate a region in Cartographer, then bring its project ZIP into **Projects → Import Cartographer region**. Studio converts the actual map layouts, source movement tables, drawing priorities, edge connections and supported doors into editable GBA maps. The review lists anything that needs manual conversion. Cartographer itself runs on a computer; it is not bundled in the APK. [Import guide and limits](docs/cartographer.md).

## Map maker

Paint your maps, sort out the layers and collision, link the exits, then see how they play. Ground, details, objects and overhead tiles stay separate. Imported ROM maps are editable—not just pictures to paint over.

![Drawing a connected path and placing whole objects](docs/previews/map-workspace.gif?v=editing-435)

## Map generator

Want a starting point? Pick a village, town or city, choose the biome, buildings and exits, and generate it. Don't like the layout? Change the seed and have another go. Interiors can be created and linked too. Everything stays editable afterwards.

![Town generator and generated coastal city](docs/previews/town-tools.gif)

## Stamps and asset library

Place a whole house or tree instead of hunting down every tile. Browse buildings, furniture, interiors and decorations by pack or category, save favourites, and keep your own reusable pieces.

![Placing whole houses, a laboratory and trees](docs/previews/asset-library.gif?v=editing-435)

## Brushes

Draw connected paths, mix tree varieties, paint terrain, or build walls and fences. The building brush paints rows of complete, solid background buildings for dense city blocks, with room left in front. Use the normal building tools for working doors and interiors. The brushes handle matching edges and corners; you can still edit individual tiles when you want to.

![Drawing path corners and a junction, then undoing and redoing a stroke](docs/previews/brush-tools.gif?v=editing-435)

## Sprite maker

Draw and edit pixels, trace a reference, change palettes and work across front, back, menu and overworld frames. Normal and shiny palettes, animation frames and editable layers stay with the sprite group. Open a compatible ROM to use its existing artwork as a template.

Draw an icon from a blank canvas, fill its colours, add highlights and shadows, change its palette, and undo a pixel edit. The demo below shows those edits in the app, sped up.

[Edit an NPC walking sheet](docs/tutorials/README.md#npc-sprite-sheet): switch between all nine poses on one canvas and single-frame editing with a previous-frame guide.

![Drawing, filling, recolouring and editing a sprite](docs/previews/sprite-maker.gif)

## Music maker

Import MIDI or compatible ROM tracks, choose the track you actually want to work with, and edit the notes and arrangement. Select an A–B motif visually, then control how closely a composition follows it, how often it appears and which sections use it. Set the intro, main theme and bridge lengths, instruments, tempo, key and scale.

![Music notes and visual motif selection](docs/previews/music-notes.jpg)

## Music generator

Pick a vibe—route, forest, cave, town, ocean, gym, battle, villain and more—then make a track and tweak it. Quick Track builds sections, not just a short loop. Keep the take you like, change the seed for another, or take it into the note editor.

![Music library and Quick Track generator](docs/previews/music-workspace.gif)

### What's doing the composing?

**Hybrid is the recommended mode.** It combines a contour suggested by a GAN checkpoint from MusiGAN's Pokémon MIDI experiments with a general music model that develops that idea over the song's chords. The first stage gives the melody a direction; the second turns that into phrases. Studio supplies the arrangement and fits the result to GBA timing and voice limits. These are two models working in sequence, rather than one model retrained by combining their weights.

There are three choices:

| Mode | What it uses |
| --- | --- |
| **Hybrid composer · recommended** | MusiGAN suggests a melodic contour. Studio fits that to the arrangement, then Magenta MusicRNN develops it into chord-aware phrases. Studio handles the song structure, harmony, rhythm, cadence and GBA limits. |
| **Melody composer** | Magenta MusicRNN develops the melody over Studio's arrangement, without the MusiGAN contour stage. |
| **Phrase composer · instant** | Studio's preset and phrase rules create the score directly. This is the quickest option and doesn't run either pretrained model. |

The bundled models run locally. Magenta uses the **MusicRNN `chord_pitches_improv` checkpoint**, through **Magenta.js 1.23.1** and **TensorFlow.js 2.8.6**, with a WebAssembly backend where available. It is a general melody model. The MusiGAN stage uses the converted pretrained GAN generator identified in its [model metadata](dist/vendor/musigan/meta.json). This integration uses that GAN, not the upstream project's separate LSTM or GRU experiments.

The models help write note sequences. Instrument sounds come from the Studio cartridge palette or a compatible imported ROM bank. You can still edit the notes, motifs, instruments and song sections afterwards.

### Music credits

- **[MusiGAN](https://github.com/elsalmi/MusiGAN)** — elsalmi and the upstream contributors; source of the pretrained GAN generator used for contour suggestions. The converted model retains its source identity in the bundled metadata. Upstream does not provide a blanket licence in its repository root; credit here does not assign redistribution rights to its material.
- **[Magenta.js / MusicRNN](https://github.com/magenta/magenta-js)** and the `chord_pitches_improv` checkpoint — The Magenta Authors / Magenta Team, Apache-2.0.
- **[TensorFlow.js](https://github.com/tensorflow/tfjs)** and its WebAssembly backend — Google LLC and contributors, Apache-2.0.
- **Tonal** (MIT) and **protobuf.js** (BSD-3-Clause) — their respective authors and contributors; included in the MusicRNN browser bundle.

The applicable Magenta, model and runtime licences are included in [the bundled music notices](dist/vendor/magenta/NOTICE.txt) and [licence files](dist/vendor/magenta). Studio's arrangement, motif controls, GBA conversion and playback integration are credited to xbaconator9000x.

### Have a listen

**[Open the music demo player](https://xbaconator9000x.github.io/pokebacon-studio/examples/)** — five tracks with proper audio controls. Open this in your browser, not GitHub's file viewer.

- **Sunny route:** upbeat travelling theme.
- **Forest trail:** winding woodwind-style phrases.
- **Deep cave:** slower, darker and more spacious.
- **Trainer battle:** faster and more driven.
- **Town after dark:** softer and calmer.

Each has an MP3 and an editable MIDI download on the player page. All five 65-second previews use **Hybrid composer**, with both MusiGAN and Magenta stages completed, followed by the original Studio cartridge sound palette. Seeds, model-stage records and playback notes are listed there.

## Scripting, events and quests

Write dialogue, place triggers, move NPCs and arrange action sequences. Use conditions, flags and counters to remember what the player has done. Start with an event or linked quest template, then change the stages to suit your story.

![Event tools, visual scenes and quest templates](docs/previews/script-tools.gif)

## Doors and gates

Link doors to interiors, set arrival points, and place opening gates. Choose existing gate artwork or make your own, including horizontal and vertical layouts.

![Opening gates and customisation controls](docs/previews/gates.jpg)

## Game data, field rules and playtesting

Edit supported Pokémon data, trainers, encounters, items and text. Change each HM's requirements, use items or quest progress instead, and configure persistent cleared obstacles. Add compatible weather and scene effects, check the project for problems, and playtest before exporting.

![Generated map with linked buildings and interiors](docs/previews/generated-coastal-city.jpg)

## What's in it?

### Maps and world building

- Paint individual tiles or stamp whole buildings, trees, furniture and other objects. Search asset packs, keep favourites, and make your own reusable pieces.
- Separate ground, detail and overhead layers, automatic collision defaults, and manual movement/footprint editing. One-way ledges, water and obstacles have their own behaviour.
- Terrain, path, tree and rocky-wall brushes; map resizing and cropping; colour picking and palette tools.
- Generate towns, villages, cities and interiors with biome presets, building choices, source families, exits and variation seeds. Generated layouts are a starting point you can edit, not a substitute for checking your map.
- Building/interior templates, Pokémon Centres, marts, gyms and multi-floor department stores.
- Connect neighbouring maps, position scrolling exits, edit doors and warps, and arrange the world visually. Edit supported Town Map artwork and location bounds too.

### Events, quests and field rules

- Place NPCs, write dialogue, draw movement paths, and build scenes with triggers, conditions, branches and repeatable or one-time events.
- Exchange standalone event JSON files through Events & triggers → Import event JSON or Export JSON beside an authored event. [Event JSON format and examples](docs/manual/EVENT_JSON.md). Numeric native data IDs still need to match the opened game, and native scripts/pointers are never imported from these files.
- Quest templates, stages and prerequisites, plus shops and interactive objects.
- Weather and compatible field effects, including screen shakes, rock falls and reflections.
- Adjust requirements separately for each HM: badges, items, possession, events or quest progress. Configure persistent cleared obstacles and conditional Strength puzzles.
- Preview maps and events in the playtester, with validation and debugging tools to help catch broken links and movement problems.

### Game data and sprites

- Edit supported Pokémon data, trainer parties, encounters, items, dialogue, menu text and game rules.
- Browse compatible ROM sprites, edit copies or use templates, work with palettes and animation frames, and manage imported artwork.
- Supported animated tiles, door animations, cries and asset-usage tools appear when the source exposes the required data.
- Source-project tools for supported decompilation workflows. Native features depend on the actual base and adapter; opening a ROM doesn't magically make every engine extension compatible.

### Music

- Import MIDI or compatible ROM music, preview individual tracks, and choose which reference to compose from.
- See and edit notes, select an A–B motif, and decide how closely the new track should follow it, where it appears and how often it returns.
- Quick Track presets for different settings and moods, with genre, key, scale, tempo and variation controls.
- Build intros, main themes and bridges with section lengths and a repeating song structure, rather than just a tiny loop.
- Hybrid composition, arrangement and instrument controls, playback with a stop button, and GBA-aware timing and voice limits.

### Import, export and backups

- **Menu Studio:** [Menu Studio](docs/feature-audit/MENU_STUDIO_DEV.md) lets you choose independent menu references, edit colours and draft layouts, and save portable layout JSON. Native battle panels, party colours and field-window positioning are reviewed for exact stock FireRed, LeafGreen and Emerald; stock Emerald also has reviewed Summary, Hoenn Pokédex and male/female Bag colours. Other layout/engine combinations remain drafts until verified.
- **General held-item rules:** [General held-item rules](docs/GENERAL_HELD_RULES.md) support exact Pokémon/forms, whole evolutionary lines or all Pokémon, ordered type effects and reviewed exact-species substitution. The reviewed Emerald Expansion source adapter exports editable source for an external build; unsupported combinations remain drafts and in-app compilation is not represented as verified.

- **Portable species:** [Portable Pokémon JSON/ZIP packages](docs/POKEMON_SPECIES_PACK.md) import editable semantic designs and sprites for one Pokémon or a line. The reviewed pristine Emerald Expansion 1.17.2 source can now compile a new species line in the app with the exact pinned compiler pack; native encounter, capture, evolution, National Dex, save and cold Continue have passed in a diagnostic game. Other source revisions or existing saves are not certified. The 4.75.6 source includes this reviewed adapter; older APKs do not.

- Import supported ROM maps with editable layout and movement data instead of treating them as one flat picture.
- Save editable project backups, review export warnings, and compile a separate edited ROM where the source supports it. Your original ROM stays untouched.
- In-app help and shortcuts. Compatibility checks make unsupported native features explicit instead of pretending they were exported.

## Running locally

The editor is a static web application. Serve the repository root over HTTP, then open `dist/index.html` in a browser:

```sh
python3 -m http.server 8080
```

Open <http://localhost:8080/dist/> and choose **Projects → Help & shortcuts** for the in-app guide.

The included **Publish editor page** workflow deploys `dist/` to GitHub Pages on pushes to `main`. After the first successful workflow run, GitHub shows the published page under the repository's **Deployments** menu.

1. Choose **Open ROM** and select the `.gba` file you are authorised to edit. The original file remains unchanged.
2. Import maps or create a new planning map.
3. Paint the ground first, then use **Layers** for details, objects and overhead tiles. Use **Connections** to join maps and **Collision** to check movement before exporting.
4. Use **Game workshop** for scenes, dialogue, quests, shops, Pokémon data, trainer parties, encounters, sprites, and native game options.
5. Use **Export → Edited GBA ROM** to compile a separate playable copy. The review step reports unsupported features, map limits, and unresolved links before writing the file.

## Authoring notes

- Imported maps retain the ground, detail, overhead, and movement layers exposed by the source layout. If a layout cannot be decoded safely, it is shown as a planning map instead of being silently flattened.
- Objects use transparent cutouts and movement masks. The **Footprint** editor shows which cells block movement, allow walking behind, or remain walkable.
- Ledges are one-way by default. Water, HM objects, gates, doors, and portals have explicit previews and validation.
- Generated towns and interiors are bounded to the selected tile family. The generator checks edges, corners, building footprints, entrances, collision, and exits before accepting a layout.
- Projects can be backed up as editable `.pokebacon.json` files. Keep a backup before clearing browser or app data.

The **World map** tool arranges maps visually and can edit supported Town Map artwork and location bounds. The **ROM dialogue**, **Menu text**, **Game rules**, **Animated tiles**, and **Asset usage** tools appear when the opened source exposes the matching native table.

## Music

Music tools import GBA/Sappy and MIDI material, show track names and parts, and let you select a visible A–B motif. A reference composition can use an exact motif or an inspired motif, with controls for resemblance, placement, section scope, key, scale, genre, tempo, and variation seed. Quick Track presets create an intro, repeating main theme, and bridge in one pass. **Hybrid composer** is the recommended mode; it runs offline and keeps the result within GBA timing and voice limits.

## Test the source

Node.js 20 or newer is recommended. The test suite has no install step or network dependency:

```sh
npm test
```

The portable tests exercise models, import/export logic, map validation, native data handling, music composition, and editor utilities. ROM-specific emulator fixtures are intentionally not part of the public repository.

## Build the Android package

The wrapper uses the Android SDK and JDK 17 directly; Gradle and Maven are not required. Set the SDK and signing variables locally, then run:

```sh
export ANDROID_SDK_ROOT=/path/to/android-sdk
export MAP_STUDIO_KEYSTORE=/path/to/your/release-key.jks
export MAP_STUDIO_KEY_ALIAS=mapstudio
export MAP_STUDIO_KEY_PASSWORD='use-a-local-secret-store'
python3 android/build.py
```

The signed APK is written to `dist/`. `android/repack-assets.py` can update web assets in an existing signed shell when the native source and signing certificate are unchanged.

## Compatibility and limits

The editor supports common Generation III map, graphics, event, and music layouts and can discover compatible tables in many ROMs. Native features are enabled only after table and pointer checks pass. Unsupported native code does not disable map planning, asset organization, or project backup.

New battle mechanics, arbitrary script code, extra native capacity, and unknown save layouts require a compatible source adapter. The export review explains a limitation before writing anything and leaves the source ROM untouched.

## Credits and permissions

Developed by xbaconator9000x. Bundled art and reference libraries retain their original credit and usage terms in [`dist/assets/credits`](dist/assets/credits). Imported artwork remains the responsibility of the person who imports it. ROM-format research references PokéWebKit, [pret/pokefirered](https://github.com/pret/pokefirered), and [pret/pokeemerald](https://github.com/pret/pokeemerald). Third-party licenses and notices are preserved with the relevant files.

No blanket license is asserted for bundled game-derived or third-party artwork. Check each credit file before redistributing assets or a derivative ROM.

## Contributing

Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening an issue or pull request. Bug reports should include the browser or Android version, source type, reproducible steps, and a redacted project sample when one is necessary. Do not upload ROMs, save files, signing keys, passwords, or other material you are not authorised to share.
