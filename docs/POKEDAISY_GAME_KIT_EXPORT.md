# PokéDaisy game kit export (first fixed-layout candidate)

This is additive to PokéBacon. It does not patch a ROM or require another emulator build.

**Export → PokéDaisy game kit (.pdkit)**: choose the clean original and exact final .gba. Alternatively, after compiling, select **PokéDaisy game kit** from the playable ROM review. That route binds the plain compiled export, not the separate embedded editable ROM.

The kit contains just a top-level `kit.toml`: author-chosen identity/version/title, exact final raw SHA-1, SHA-1 with header bytes C4–C9 zeroed when different, raw CRC32, game code, size and reviewed layout facts. The ROM bytes remain local. No copied game text, images, ROM, save, executable, signature or official identity.

## Current scope

| Exact stock English revision | Unmodified ROM | Fixed edits |
|---|---|---|
| FireRed 1.0 | candidate kit | reviewed fixed tables below |
| Emerald 1.0 | candidate kit | reviewed fixed tables below |
| LeafGreen 1.1 | candidate kit | refused pending reviewed tables |
| Ruby 1.1 | candidate kit | refused pending reviewed tables |
| Sapphire 1.2 | candidate kit | refused pending reviewed tables |

The original identity must match the exact already-reviewed PokéBacon SHA-256 and CRC32 pins; the header alone never admits a ROM. No arbitrary base choice. Existing clean games are already supported by PokéDaisy; exporting a kit for them is useful only as a reference fixture. Native companion readers remain to be exercised against actual files in PokéDaisy.

For FireRed/Emerald, verified fixed table pointer owners at header offsets 324/328/444/456/460 resolve to the same table locations in the source and final. Accept only fixed species, move and item names (printable encoded glyphs, exact record bounds and terminator); six base stats and types; move power/type/accuracy/PP/chance; item prices. Reject ID-zero edits, other bytes, modified owners, changed sizes and unsupported layout. All remaining bytes are compared, not trusted from a UI change report. The names table supplies exact ROM addresses, counts and vanilla record shapes, so names are read from the player's ROM. PC pointer and default shiny threshold are specific to the two reviewed retail layouts.

This does **not** certify arbitrary map changes, new species/moves/items, expanded saves, custom engines, recomp/xgba sidecars, DS or 3DS support. Do not share as a working kit until comparison on the actual PokéDaisy version. Do not use kits to override the wishes of creators who opted out of support.

## Verification

- `node --test tests/pokedaisy-kit.test.js` exercises SHA-1 against independent Node crypto (including padding boundaries), normalized and raw image identity, malformed metadata and containers, unknown/forged-header denial and archive structure.
- Set `PB_PD_BPRE`, `PB_PD_BPEE`, `PB_PD_BPGE`, `PB_PD_AXVE`, `PB_PD_AXPE` to private local authorized clean images to run the exact per-game optional tests. The FireRed/Emerald tests also change four data rows, validate independent final hashes/only manifest ZIP and reject changed owner, wrong source, malformed record and out-of-scope writes.
- 26 Dec candidate: actual local Node execution 7 pass, 3 optional fixture skips, zero failures. Exact FireRed1.0 and Emerald1.0 local originals matched SHA-256. Edited outputs built in memory only. The exact compiled-output UI handler also produced its ZIP on a local fixed-data edit (DOM boundary stub); independent Python zipfile/tomllib and Node crypto matched the final manifest/CRC/hash. Actual browser positive download still pending. No private ROM or kit generated from it was uploaded. The three other clean images were unavailable locally. Actual PokéDaisy checker/import, native gameplay and physical Android remain pending.
- The real mobile-browser regression checks the actual Export button, file selection, unsupported profile refusal and forged official-ID refusal using a synthetic non-game fixture.
- Before claiming compatibility, use the current upstream `scripts/kit_check.py <kit> --rom <exact final .gba>` and actual app import. Compare PARTY, BAG, BATTLE, DEX, MAP, GUIDE and PC against the original game display on a disposable save, including changed names/values, HP/PP, map change and ordinary save/cold reload. Confirm read-only viewing leaves saves unchanged. Keep the kit disabled if any feature differs.

Upstream references: [Game kits](https://pokedaisy.com/docs/game-kits/), [author format](https://gitlab.com/pokedaisy/pokedaisy/-/raw/main/docs/game-kits/README.md), [checker](https://gitlab.com/pokedaisy/pokedaisy/-/raw/main/scripts/kit_check.py), [actual generated base keys](https://gitlab.com/pokedaisy/pokedaisy/-/raw/main/shared/src/commonMain/kotlin/com/pokedaisy/app/companion/data/NativeConfigsGen.kt). No upstream scripts or game content vendored.
