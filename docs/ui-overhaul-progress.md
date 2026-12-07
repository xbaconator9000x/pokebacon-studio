# UI overhaul progress ("Sheets everywhere")

Target: workspace hub home, full-screen canvas with ONE pull-up sheet per workspace, topbar edit counter, small icons and dropdowns instead of big buttons, no sideways-scrolling button strips (wrapped chips or More menus).

- [x] PR 77: Interface designer preview follows PBUI_Draw
- [x] PR 78: grouped workspace hub and topbar edit counter
- [x] Map editor canvas-first layout, phone: More menu for map actions, peek/half/full pull-up sheet with drag grabber, status bar removed
- [ ] Map editor canvas-first layout, desktop: collapsible sheet in place of the fixed side panel
- [ ] Sprite editing moved inside the Pokémon editor
- [ ] Game data
- [ ] Story
- [ ] Game maker
- [ ] Engine & source
- [ ] Playtest
- [ ] Interface designer (layout), then the later block: Bag, start menu and battle menu previews must match the real game screens accurately (Wade wants to return to this specifically)

Rules: parityStatus stays not_verified. Keep dist/ source, rehash qa/source-manifest.json, add new dist files to sw.js CORE.
