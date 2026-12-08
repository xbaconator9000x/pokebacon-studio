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
- [ ] Start menu, Bag and battle menu starting templates placed to match those real screens (needs captures of Wade's own game to check against)
- [x] Preview text and window frames drawn with the game's own font and standard frame, read from attached pokefirered or pokeemerald style source (Game graphics on/off under More; with source attached, the preview is under More, Design preview). Tested with synthetic files only, not yet against Wade's source
- [ ] The same font and frame read straight from a ROM when no source is attached (needs verified addresses per base game)

Rules: parityStatus stays not_verified. Keep dist/ source, rehash qa/source-manifest.json, add new dist files to sw.js CORE.
