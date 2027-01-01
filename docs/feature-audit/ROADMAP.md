# Dependency-aware roadmap and gap backlog

Canonical tracking: [audit #20](https://github.com/xbaconator9000x/pokebacon-studio/issues/20), [feature backlog #15](https://github.com/xbaconator9000x/pokebacon-studio/issues/15), [adapters #18](https://github.com/xbaconator9000x/pokebacon-studio/issues/18), [release acceptance #14](https://github.com/xbaconator9000x/pokebacon-studio/issues/14). Reuse those issues and draft event-page PR #11; do not create a fresh issue for each inventory row.

Complexity is a relative planning label, not a duration promise: M is a bounded cross-module slice, L is multi-system integration, XL needs engine/runtime work and substantial acceptance.

## Hex Maniac Advance parity crosswalk

The full [101-function HMA checklist](HMA_PARITY.md) and its [verified-only-with-native-acceptance JSON contract](hma-parity.json) are now additional planning gates. **Keep HMA feature parity as a long-term non-negotiable objective**, but never interpret a broad item such as `EVT05` or `MON01` as evidence of all its HMA subfunctions working. The nine functions not individually mapped to the original 98-capability inventory are openly tracked there; most urgent are raw hex editing, generic typed tables, TOML anchor compatibility, THUMB source tools, IPS generation and safe automation. Batch implementation by resource ownership and runtime relevance; preserve the existing Shattered milestone and Android-first UX.

## Immediate delivery sequence

| Batch | Priority / complexity | Dependencies | Coherent deliverable and stop gate | Tracking |
| --- | --- | --- | --- | --- |
| REL | P0 / L | none | Reconcile delivered source; fix history save scope; prove storage/exports/reimport, ownership and failure recovery. Gate: data preserved through reopen and native export on target fixture. | #18, #14 |
| EVT | P0 / XL | REL | Imported-event inspector + visual/advanced editing, unknown command retention, shared-root review, conditions/IDs, reconcile draft pages. Gate: edit an existing Shattered gate/Aipom event and execute both branches. | #15, PR #11 |
| SCN | P0 / XL | EVT | Draw movement paths; action tracks and join/cancel semantics; human-readable conditions; scene diagnostics. Gate: multi-actor cutscene behaves and saves correctly in game. | #15 |
| QST | P0 / L | EVT, SCN | Quest graph, named state, composed recipes, failure/retry, repeatability and rewards. Gate: quest accept/refuse/complete/revisit tests with native persistence. | #15 |
| NPC | P0 / L | REL, EVT | Searchable NPC context, actual appearance/profile, trainer team/range/approach/rematch controls. Gate: complete trainer win/loss/rematch and reimport round trip. | #15 |
| MAP | P1 / L | REL; EVT for triggers | Connected canvas, intelligent path/water/room handling, seam/border diagnostics, resize and cross-map references. Gate: traverse all edited exits and borders in both directions. | #15 |
| ART | P0 / L | REL; MAP for tile ownership | Reconcile latest sprite workspace, touch canvas/docks, player/outfit navigation, palette/VRAM ownership. Gate: edit real player/NPC/mon and see exported frames/colours correctly in game. | #15, #14 |
| SHA | P0/P1 / XL | EVT, NPC, ART; source/symbol manifest | Versioned Shattered extension metadata for HUMAN, equipment, stamina, classes, partner/riding and custom calls. Gate: existing custom behavior remains intact after visual edit. | #15, #18 |
| MON/ITM | P1 / XL | REL, SHA where custom | Native data CRUD, teachability/evolution/form slot validation, items/equipment/shops and cross-references. Gate: actual encounter/evolution/equip/battle/save tests. | #15 |
| UI | P1 / XL | REL, ART, SHA | Reconcile 4.72.5 UI work; source screen ownership/templates, compiled layouts and text/fonts/HUD. Gate: altered bag/trainer/options/battle screen running in target engine. | #15 |
| AUD | P1/P2 / L | REL | Retain existing composition stack; close detection/SFX/sample and on-device model gaps. Gate: native audition with correct loop/voices and reopened score. | #15 |
| UX | P0 cross-cutting / L | every batch | Phone interaction/accessibility/performance, contextual help, recovery, original-key update. Gate: independent user can complete task without programming or hidden controls. | #14, #15 |

Do not wait for every parity item before delivering REL → EVT plus NPC/ART. MAP and bounded ART work can proceed once REL contracts are stable. QST depends on actual event-state semantics; UI cannot bypass asset ownership. DS remains deferred.

CUBHMA follow-through is assigned to these existing batches, without a second writer or duplicate issues: ART09/ART10 shared sprite and outfit bindings, ART11 native animation commands, NPC06 expanded party schemas, AUD06 per-song voicegroups, UI07 intro/spawn, UX07 revision-aware galleries, and REL09/REL10 guarded engine migration/recompression. REL09 is P2 and must not delay the single-version Shattered milestone. Their upstream implementations are evidence for requirements and reuse evaluation, not proof that PokéBacon already supports them.

## Status update 2026-12-02: export friction and the all-in-one direction

**Headline goal remains 100% HMA parity** ([101-item checklist](HMA_PARITY.md); all 101 are still `not_verified`). First pass on the 16 Pokémon/trainer/move/encounter items: [HMA_MON_AUDIT_2026-12-02.md](HMA_MON_AUDIT_2026-12-02.md) (5 have code, 7 partial, 4 missing; none verified). Everything below is extra to that goal.

Direction: PokéBacon is the one program that builds a whole game. Project-specific content (for example an Australian dex) is imported, never built in. The [portable Pokémon package draft](../POKEMON_SPECIES_PACK.md) adds a lossless project-only interchange; the next gate is explicit native source integration and actual playtesting.

### Done
- [x] Exports never stop to ask: event overlaps, moved exits, layer overlaps and palette overflow resolve automatically, with recoverable records and notices (EXPORT_NEVER_BLOCKS_DEV.md). Verified headlessly on the Shattered project and experimental ROM; not yet played in an emulator.
- [x] Better palette packing, plus a live palette meter in the map bar (PALETTE_PACKING_DEV.md).
- [x] Compact phone-first UI and accessibility pass.
- [x] Visible Generate region button on the Maps screen.
- [ ] Regional dex builder, spawn planner and CSV import (PR #58, REGIONAL_DEX_DEV.md): built and tested with stub data and the Opal dex sheet; needs a ROM with a verified species table. Merge pending.
- [ ] Export Doctor boot test (PR #53), exit-decision persistence (PR #54): merge pending.

### Next: Game hub (one project home screen)
- [ ] Progress checklist per project: dex size, dex entries with no wild spawn, maps with no encounters, species with no sprite, unresolved notices. Each item opens the tool that fixes it.
- [ ] One-tap Build and run: apply dex and spawns, export, launch the Playtest.
- [ ] Fill spawn gaps from dex habitats as a reviewed proposal, then save.
- [ ] Write the regional dex order into the in-game Pokédex (needs a verified adapter).
- [ ] Bundled species list so the dex builder can plan on any ROM without a readable species table.
- [ ] Legendary and unlock rules: spawn conditions and story flags (for example three guardians unlocking a fourth encounter).

### Still open from earlier work
- [ ] HMA parity verification pass: needs a real FireRed/Emerald base ROM with a verified species table; order proposed in the MON audit.
- [ ] Play an exported ROM end to end (Shattered and a base game) and check overlaps and exits behave in game.
- [ ] Palette overflow path exercised on a real project with prepared artwork packs.
- [ ] Monomyth unknowns: about 180 opaque script commands.
- [ ] REL reconcile: finish the refresh-reconcile roadmap item.
- [ ] Accessibility audit of the remaining workspaces.
- [ ] Unit test harness for `refreshProjectFromROM` (the overlap fix was checked manually only).

## Highest-priority findings

4.72.7 closes a bounded EVT06/EVT02 slice: existing-state names and guided native
branch construction, with storage/native-byte/browser tests. See DELIVERY_4_72_7.md.
Next unmet EVT dependencies include structural-flow refresh reconciliation,
event-page draft reconciliation, native state allocation and actual gameplay.

1. **Version/source drift:** recovered 4.72.5 web assets and Git improvements are reconciled in the 4.72.6 signed test candidate. Native code/resources are preserved from the delivered APK. Physical update and private gameplay acceptance remain open; do not restart this reconciliation or claim the branch is merged.
2. **History persistence:** sourceEngine/text/region/cry/door/HM undo/redo could be saved with a map-only scope. Current batch fixes that caller using one shared section registry. Direct mutations must still use the documented scope contract.
3. **Unknown scripts:** native graph preserves unresolved entries, while raw disassembly throws on unknown opcodes. There must be one clear read-only/unsafe-relocation policy across both views.
4. **Two authoring models:** native story graphs and authored scene templates are not identical. Bridge them through stable typed actions or explicitly linked source nodes; do not discard advanced/native data when opening a simplified view.
5. **Native versus preview:** scene previews, presentation timelines and creature designs cannot count as native functionality without a matching compiler/profile and execution evidence.
6. **Profile-specific support:** Shattered's guarded data/hook adapters do not support arbitrary updated custom code. Refine capability declarations per revision and require source/symbol manifests.
7. **Resource ownership:** isolated free-space, sprite, palette, tileset and script guards need a common review of aliases, shared changes and capacity before export.
8. **Phone acceptance:** repeated historical screenshots show canvas occlusion/scrolling issues. Preserve touch target sizes, move secondary tools into docks/sheets and prove the task on a representative phone viewport/device.

## Deferred parity work

Battle AI/effect/animation scripting, arbitrary fonts/native menu code, comprehensive source-map conversion, crafting, generic plugin execution, save-editor integration and advanced bulk data balancing follow the immediate usability milestone. Each remains in inventory with priority/acceptance, not silently dropped.

## No automatic completion

“Implemented” requires a code path; “tested” names exact fixtures/stages; “integrated” requires inclusion in the canonical source; “released” requires the delivered build identity and user-facing acceptance. Update each independently. Existing green CI is evidence for that commit, not all future branches or game engines.

### Reusable asset-set ZIPs and Workshop template copies (draft)

The shared library can export selected templates and all referenced lossless PNG files with an explicit manifest. Import reuses project/library validation; arbitrary image-only archives are not treated as trusted template manifests. Visual-copy painting and recolouring are independent of a source asset. Placement defaults travel with a copied template. Native stamp copying uses the existing source atlas, native planes and exact recorded default collision/elevation/behaviour, with compatible placement and no automatic native graphics allocation. A Plant category does not create a scripted berry patch. Native artwork and source-map recompilation of arbitrary pixel edits remain separate acceptance work.

### Native shop stocks (source-only draft)

Engine & source → PokéMart stock covers readable native assembler stock tables, with a separate explicit shared badge/challenge tier list for the reviewed Heart & Soul C dispatcher. Yellow’s active conditional map-script graph is resolved before offering edits; inactive FireRed fallbacks are left alone. An isolated script branch copies a static list; a dynamic clerk receives a fixed list only on an expressly queued local edit. Unrecognised stock formats are inspect-only. No compiled-ROM adapter or price changes. Acceptance: fixture parse and validation, mobile queue/undo/export/reimport, exact native shop code/records assembled and real purchases with a linked or independent untouched comparison. Do not count a fixture or assembly as an in-game purchase.

### Large raw PNG artwork packs (draft)

Separate artwork-only ZIP import/export retains individually named PNGs, original image bytes, safe source paths and validated supplied native plane/palette references. Artwork is not placeable until a separate editable template has explicit walking and visual-layer rules. The gallery pages large collections and supports path/collection search. This is not automatic native metatile allocation, movement-rule inference or a compiled-ROM converter. Acceptance includes raw and typed export roundtrips, large bounded collections, actual mobile rule-only assignment and map model placement, independent shadows and solid bases. Native source/ROM proof requires the actual compatible native map and banks; image-only archive metadata is insufficient.

### Native trainer coverage (source-only draft)

Trainer coverage is a read-only audit of attached Yellow / Heart & Soul native source records, not an authoring engine or a save-state tool. Separate Normal and Hard source parties are matched against generated records (identity, species, party size and levels); missing or mismatched data remains pending/unverified. Native H&S phone contacts and linked stage IDs, ordinary early-Kanto rematch candidates and explicitly authored VS Seeker gates are displayed separately. Repeated native stage IDs are shown as reused tiers. No phone upgrade, current permanent minimum tier, pending phone challenge, Champion challenge route, battle outcome, or gameplay legality is inferred from the existence of a record. Source-only generation and native region range fallbacks are explicit. The 412px synthetic browser proof exercises source ZIP selection, search, independent Normal/Hard, phone and standard stages, and JSON export without changing source. Runtime phone promotion, new contacts, Hard selection and separate Johto route team authoring remain separate native acceptance work.
