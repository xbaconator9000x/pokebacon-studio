# Reviewed source progression controls

Draft parent: ea2d91519542ef86c36284ea3e7f749364bafd45 (4.79.1 development). Not released.

The existing Source Features catalogue now offers the following in reviewed stock FireRed and Emerald source projects. No additional workshop or save editor is introduced.

- Four independently editable traded Pokémon obedience thresholds, for before the second badge and after badges 2, 4, and 6. Range 1–100 (stock: 10, 30, 50, 70). Actual native badge flags, original trainer checks, special encounter protections, battle-type exclusions, eighth-badge unconditional obedience, and above-threshold behavior are kept. For ordinary increasing progression choose increasing values; custom independent values also work.
- Initial wallet amount (0–999999; stock 3000), under Starting options. Only new games are affected, not existing saves, prize money, shops or progression flags.
- A shared new-game source write conflict discovered by this work is corrected: applying National Mode and initial wallet edits together retains both. The National Mode writer now uses the already-patched map of files. Reimport sees both; independent undo restores exact source bytes.

Reviewed whole-function guards verify the original bodies after normalizing only our four literals, wallet literal and existing explicit National Mode edit. The special encounter helper is separately fingerprinted. Wrong engines, altered implementations, duplicate or missing matched functions, and out-of-range values fail closed. CRLF and LF are preserved. Compiled ROM rules remain untouched.

Exact source component git blob pins (public pret stock C files, no ROMs or assets):
- FireRed battle_util.c bb66a0144b6144a72e1d9b22321c541e22302f7e; new_game.c 3768b3ccb98cdad514b858cbc59244f21bedb7b0
- Emerald battle_util.c 8949cdbe5b8936cd595d9048faeb67c587807f18; new_game.c 80746561b03bc467f4554bfb988cdd3b889457d3

Validation:
- 22 focused existing/new tests passed: exact source transformations, independent controls, rejection and line-ending reversal, actual public source project import, JSON settings persistence, exported ZIP readback/reimport with simultaneous National Mode (minimal feature-review envelope; two actual C files plus fixture helper/header), byte equality for all unrelated inputs.
- Source gate verifies deployed files and Android version/identity.
- Mobile browser test utility included for repeatable actual UI search/edit/rotate/cold reload/download/reimport, but current computer lacks the Chromium executable and browser dependency download returns HTTP 403. Browser run was not completed; no mobile, physical-device or compiled native gameplay claim.
