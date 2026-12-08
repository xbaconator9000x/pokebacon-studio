# UI overhaul progress ("Sheets everywhere")

Target: workspace hub home, full-screen canvas with ONE pull-up sheet per workspace, topbar edit counter, small icons and dropdowns instead of big buttons, no sideways-scrolling button strips (wrapped chips or More menus).

- [x] PR 77: Interface designer preview follows PBUI_Draw
- [x] PR 78: grouped workspace hub and topbar edit counter
- [x] Map editor canvas-first layout, phone: More menu for map actions, peek/half/full pull-up sheet with drag grabber, status bar removed
- [x] Map editor canvas-first layout, desktop: panel collapses to a full-width map with a reveal tab (remembered per device), slim title bar in place of the tall tab header
- [x] Sprite editing moved inside the Pokémon editor: hub tile is now Pokémon & sprites, Sprite workshop tile removed, Pokémon browser and editor use a wrapped chip bar with a More menu, sprites are one tap from every Pokémon card
- [x] Game data: wrapped chip bar with a More menu for Abilities, Regional dex, Engine settings and Sprites; all tab strips (Game maker, hex, source, Interface designer tabs) now wrap instead of scrolling sideways
- [x] Story: both Story screens (project cards and ROM story) are a full canvas with one bottom sheet, a slim one-line header with a More menu, and on ROM story the map, view and search controls fold away inside the sheet
- [x] Game maker: full screen on phones, wrapped chip bar with a More menu, tool actions in one bottom sheet, overview button grid replaced by four small counts, switching tabs no longer stacks Back history
- [x] Engine & source: full screen on phones, Features, Sprites, Music and Review chips with a More menu, one bottom sheet holding the status and the current tab's actions, switching tabs no longer stacks Back history (ROM hex and Expanded FireRed screens are unchanged)
- [x] Playtest: the game screen has small sound, pause and close icons in a slim header, a bottom bar with the status and one pull-up Saves sheet (rarely used actions under More); game buttons are unchanged
- [x] Interface designer layout: the preview is a full canvas with a screen dropdown, Undo/Redo icons and a More menu, one bottom sheet (Element, Add, Screen, Colours), selecting an element no longer counts as an edit, redraws no longer stack Back history; the native source layout screen follows the same shape

## Accurate previews (Bag, start menu, battle menu)

Wade wants to return to this specifically.

- [x] Real game picture behind the preview: capture the current screen in Playtest (Saves sheet) or load a GBA screenshot; Game + design, Game only and Design only views; the Native source layouts canvas shows the same Bag, Start menu or Battle menu picture. Pictures stay on the device and are never part of the project or theme export
- [x] Start menu, Bag and battle menu starting templates placed to match those real screens: measured from captures of Wade's Emerald-based Rocket Edition build run in the bundled mGBA core. Emerald layouts corrected, and a Rocket Edition choice added with all five screens including its own Trainer Card and Options. ROM, save and captures are not in the repository
- [x] Preview text and window frames drawn with the game's own font and standard frame, read from attached pokefirered or pokeemerald style source (Game graphics on/off under More; with source attached, the preview is under More, Design preview). Tested with synthetic files only, not yet against Wade's source
- [ ] The same font and frame read straight from a ROM when no source is attached (needs verified addresses per base game)

Rules: parityStatus stays not_verified. Keep dist/ source, rehash qa/source-manifest.json, add new dist files to sw.js CORE.

## Visual rebuild

Steps 1 to 12 regrouped the app but it still looked like the old one. This list makes it look like the approved "Sheets everywhere" prototype. One item per run, in order.

- [x] 1. Design tokens in dist/shell.css (prototype palette, type scale, radii, spacing, Inter bundled for offline use) applied to every stylesheet, and a slim 44px top bar: brand mark, workspace name chip, edit counter, save dot, Export, menu (project name shows on wider screens)
- [x] 2. Real workspace home screen (dist/home.js) shown on launch and from the brand mark or workspace chip: current project card with edit counter, Export and Continue; Open GBA ROM or Browse ROM maps, New project and Import project; grouped workspace cards; other recent projects; Projects & backups, Map notes and Trace reference. It replaces the pop-up list
- [x] 3. Map editor: full-bleed canvas with ONE floating vertical tool rail (Paint, Stamp, Select, Events, Connections, More), sub-tools in a small popover (Paint also holds the terrain brushes), pull-up sheet with Tiles, Maps, Layers and Connections tabs replacing the bottom dock, floating map name, map actions (⋯) and Undo/Redo. Grid, event outlines and Help moved into map actions. A customised toolbar is still honoured
- [x] 4. Same tokens, slim headers and sheets for Pokémon & sprites, Game data, Story, Game maker, Engine & source and Playtest: those workspaces and their sub-screens are full screens with the slim top bar (brand mark, workspace chip, edit counter, save dot, Export, menu), a one-line header with Back and close, and a rounded bottom sheet for actions. Game data and Pokémon & forms actions moved into that sheet. Story and the running playtest use the same header and sheet styling. Checked with a synthetic ROM only
- [x] 5. Desktop layout polish: the map sheet floats on the right over a full-bleed map (collapse tab on the right edge), workspace actions sit in a side card beside a wider page, the home screen has the project on the left and workspaces on the right, and Story has its sheet beside the board. At narrower desktop widths New map, Open ROM, Reference and the view switch fold into map actions and the tool rail while the sheet is open. Phone and short landscape screenshots are unchanged. Interface designer is left for item 6. Checked with a synthetic ROM only
- [x] 6. Interface designer: same slim top bar, header, dotted canvas and rounded sheet as the other workspaces (side card on desktop and short landscape). Add has Start menu, Bag, Trainer Card, Options and Battle menu layouts for FireRed or Emerald on the 240 × 160 screen, with a stand-in pixel font (6 px letters with shadow), 8 px window frame, selection cursor and flat backgrounds (dist/ui-gba.js, no game artwork). 8 px grid and snap are under More; Playtest can also capture Trainer Card and Options. Positions were written from knowledge of the standard decomp layouts and have NOT been compared with a real ROM, source tree or Wade's game
- [x] 7. Finishing pass over every screen: the project menu is grouped lists, Music has one main action and chips, Game data overview is a list of rows, long help text on browsing screens folds to two lines (never on confirmations, alerts or Help), file pickers, disclosure sections and action buttons share one style, and the Game data More menu no longer runs off screen. Checked by screenshots at phone and desktop sizes

### Still open after the visual rebuild

- FireRed and Emerald start menu, Bag, Trainer Card and Options are now measured from Wade's 240 × 160 screenshots (screenshots are not in the repository). FireRed 1.0, 1.1, LeafGreen and a pokefirered build match apart from the trainer ID. The FireRed battle menu is still unmeasured
- Ruby and Sapphire differ from Emerald and have no layouts of their own yet; Monomyth, Odyssey and Unbound use custom menus
- Text colours still come from the theme, so previews do not use each game's exact ink, red and orange
- The Bag and Options screens use a narrower or coloured game font that the stand-in font only approximates
- Font and window frame read straight from a ROM (needs verified addresses per base game)

## Real game graphics

Wade wants menus that match the game one to one and can be edited. Today the Interface designer layouts do not change a compiled ROM, so each screen needs its graphics and window positions read from and written to the ROM.

- [x] Bag pictures: Bag art screen (home, and the Bag screen in the Interface designer) reads the ROM's own bag sheets, pocket order and pocket names; pixel editor, three templates, PNG import and export, palette; saved in the project, included in Export, and also "Save ROM copy". Checked in the emulator on Wade's build only
- [x] Bag screen: Bag (home, and Game Bag in the Interface designer) draws the ROM's own background, pocket dots, text windows and fonts; drawing, fill, colours, PNG import and export, moving or shrinking the three text windows; saved in the project, included in Export and "Save ROM copy". Checked in the emulator on Wade's build only. Not covered: the item icon, arrow sprites, the wording and spacing of text, and the pop-up window frame
- [x] Start menu: Start menu (More in the Interface designer, or Game menu on a start menu layout) reads the window position and width from the ROM's own code and, on Emerald, the twenty window frames. Move or narrow the window, recolour a frame; saved in the project, included in Export and "Save ROM copy". FireRed, LeafGreen and Emerald based ROMs only, and only when exactly one place in the ROM matches (Emerald must keep its stock tile position 0x139; FireRed accepts 0x100 to 0x1FF, which is unconfirmed). Built with synthetic ROMs and compiler output: NOT yet tried on a real FireRed, Emerald or Rocket Edition ROM, or in the emulator. Not covered: item order, text spacing inside the window, FireRed's frame and help bar
- [ ] Try the Start menu editor on a real FireRed ROM, a real Emerald ROM and Wade's build, and fix what it refuses or draws differently
- [x] Trainer Card: Trainer Card (More in the Interface designer, or Game card on a Trainer Card layout) reads the card text window and trainer picture window from the ROM's own window table and moves them; saved in the project, included in Export and "Save ROM copy". FireRed, LeafGreen and Emerald based ROMs only, and only when exactly one table matches the expected shape. Built with synthetic ROMs: NOT yet tried on a real ROM or in the emulator, and the expected table shape itself is unconfirmed. Not covered: card artwork, heading, colours, badges, and the spacing of individual lines (the card text moves as one block); the preview card and picture are stand-ins
- [ ] Try the Trainer Card editor on a real FireRed ROM, a real Emerald ROM and Wade's build, and fix what it refuses or draws differently
- [x] Options: Options screen (More in the Interface designer, or Game options on an Options layout) reads the title, option list and (FireRed) button help bar windows from the ROM's own window table and moves them; saved in the project, included in Export and "Save ROM copy". Emerald previews use the ROM's own first window frame. FireRed, LeafGreen and Emerald based ROMs only, and only when exactly one table matches the expected shape. Built with synthetic ROMs: NOT yet tried on a real ROM or in the emulator, and the expected table shape itself is unconfirmed. The game draws the frames from its code, so they do not move and a moved window can cover them. Not covered: frame places, background and text colours, row spacing and wording. Rocket Edition has its own Options screen, so expect it to be refused or the change to have no effect
- [ ] Try the Options editor on a real FireRed ROM, a real Emerald ROM and Wade's build, and fix what it refuses or draws differently
- [ ] The same for the battle menu and battle UI
