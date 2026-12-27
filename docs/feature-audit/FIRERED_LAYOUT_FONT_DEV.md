# FireRed interface layout preview: reported distorted text

Baseline: PokéBacon Studio 4.79.0, ae01278d9800b5d94a74162fcaac090156397ffd (tree 24cdcc2861c2969ecc9f8bb55ea5ad257b60b469).

Reproduced horizontally broken lettering across the Start menu, Options screen and Trainer Card actual mobile previews. All three shared the same font scanner, whose adjacent glyph assumption was wrong for the reviewed FireRed 1.0 input. Its independently decoded normal-font glyph bank begins at 0x1f3100, with width table at 0x1fb100. Reuse the existing normal-font recognition and glyph decoder rather than a second unreliable scanner. Unrecognized inputs use the labeled stand-in.

The three preview dialogs also clipped their native 240x160 canvas in landscape. Scope the landscape rules to these layout editors, retain portrait order, and display the whole preview next to the controls in landscape. No native layout model writers changed.

Validation:
- 41 focused Node tests pass, including synthetic adjacent and backwards font-bank cases and independent native glyph bank comparisons for the authorized exact donor SHA256 3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac.
- Actual browser at 412x915 and 915x412: all three previews, full canvas fit without internal stage scroll, identical canvas pixels through orientation changes, edits, exact downloaded ROM bytes as expected from each unchanged layout writer, and cold project reattachment restoring all three edits.
- Source gate verified 2091 deployed fingerprints and Android app identity/version parity.
- No new native-game execution claim; some preview backgrounds, art and UI components remain the existing stand-ins. This is a font-rendering and responsive editor-layout correction, not a change to the edited in-game layout or an APK release.
