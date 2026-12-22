# Battle authoring integration candidate

This is a source-only draft based on 4.75.2 (322d9a1). It consolidates the #209 source stack without replacing the shipped animation previews, National Mode, Safari/fishing controls or player throwing editor. The Android package and required signing identity remain unchanged. Candidate version metadata is 4.75.3 / 163; 4.75.2 remains the live version until release. This branch is not an APK release.

## What can actually build

| Target | Reviewed support | Limits |
| --- | --- | --- |
| Exact reviewed Emerald Expansion 1.17.2 (79dd4369) | New move and primary ability, ordered effects, damage conditions, switch-in rain, held-item form rules and Snag item | One allocated move (935), one allocated ability (320), starter-only learner/ability slots, checked Dialga/Palkia pairs, limited effects and donors |
| Exact older Emerald Expansion 4da9230 | Reviewed move and damage/ability adapter | Held-item rules require the checked 1.17.2 runtime; other source profiles remain gated |
| Original US Emerald and FireRed 1.0 | Existing classic move templates, contact, recoil/recharge, low-HP preset and two-slot animation choices and timing | No new native IDs or executable arbitrary effect plans |
| Original checked LeafGreen, Ruby and Sapphire | Existing classic move export, verified recoil/recharge presets, Scratch animation subset | No new IDs; no unrestricted animation scripts |
| Exact Heart & Soul 2.0.6 | Existing editable move settings, category and contact | No new native rule compiler |
| Exact supported Shattered | Existing guarded native ability recipes | Only the recognised combinations |
| Other ROMs/source revisions | Portable editor designs when supported | No guessed native writes |

## Workflow

Import a checked source folder, open Engine & source, choose New move, Move effects, Ability rules or Held-item forms. Queue changes, save and reopen your project, then open Review & build and export the source ZIP. Build the resulting project with its own toolchain. Test it with a fresh game or copied save first. Source export does not alter an existing save.

For the combined fixture, run `scripts/verify-combined-battle-authoring.mjs` against a clean git checkout of 79dd4369 and a second pristine disposable copy. It uses the same import and export code as the editor, imports all 30,216 tracked files and verifies 15 exact changed paths for Ash Claw, Rain Shell, Scratch and the Snag form trigger. No ROMs or saves are distributed. The separate source workshop regression scripts exercise editor controls, reopening, queuing and ZIP export.

Do not present the original draft battle fixtures as evidence that a new combined APK is live. Current-branch native execution, browser regression and a disposable cold Flash fixture passed. The remaining release gates are hosted CI, final signed APK build, verifying the original Android signer and update safety on an existing installation. See [battle authoring compatibility](BATTLE_AUTHORING_COMPATIBILITY.md) for the individual proof records.


## Combined acceptance on the current candidate

- Full unit suite: 1,080 total, 1,066 passed, 0 failed, 14 skipped. The reviewed source tests were enabled. 23 focused source tests independently passed.
- Three source workshop UI scripts passed queue, reopen, exact ZIP export, unsupported-profile rejection and removal. The 412px Chromium regression passed sprite tools, IndexedDB reload, event search, branch creation, saved structure and shared-script confirmation. Source integrity: 2,015 deployed fingerprints and unchanged Android identity passed.
- The exact combined source exported from all 30,216 tracked files. ARM linking and three native mGBA battle tests passed: learned Ash Claw applies conditional burn then confusion; custom Rain Shell activates on switching in; contact reduction and stock Drizzle remained correct.
- Separately, ordinary ARM ROM build with the test-only held-item boot probe linked to 32 MiB (26,752,872 used ROM bytes including the probe). On three fresh mGBA libretro processes: first, Snag 874 changes Dialga to Origin 1069 and native Save writes 131,072 bytes of Flash; second, the standard boot load finds that held item and form, then removes it, reverts to base 483 and saves; third, the standard boot load finds base form and no held item with unchanged Flash bytes. Save states are read only for probe observation, never restored or carried between processes. This proves the native held-item handler, Flash save and fresh boot load, not Bag UI or interactive Continue.
- Reproduction: materialise the combined export into a disposable clean source copy, apply `qa/native/emerald-held-form-cold-save.patch` with `patch -p1`, build normally, locate `gPokeBaconHeldSaveProbe` with ARM nm, then run `scripts/verify-held-form-cold-save.py /path/to/mgba_libretro.so /path/to/disposable.gba 0xPROBE_ADDRESS`. The script creates its own temporary Flash file and removes it at exit. The fixture depends on the reviewed libretro state layout; no regular player save should be provided. Do not include the probe in release builds.
- Existing binary compatibility regression: 19 passed, 0 failed, 5 skipped out of 24. Exact stock US Emerald verified preset/low-HP writes, individual animation pointer, impact command and byte-identical reset; exact Heart & Soul 2.0.6 verified move templates, category and contact writes, preserving status moves and unrelated bits. FireRed, LeafGreen, Ruby and Sapphire private exact ROMs were not available to rerun; their earlier proof records and synthetic guard tests remain intact. No additional effects, IDs or held-item compiler support was enabled for these binary profiles.


### Player-facing menu and Save/Continue acceptance

A separate ordinary ARM ROM build (not the early boot test) used a fixture that only starts a fictional new adventure at Oldale Center, supplies one healthy Lv40 Dialga with 20 IVs and one Snag, and exposes read-only party observations. It leaves the actual Bag, item and Save/Continue handlers unchanged.

1. Start menu > Bag: Snag x1, approved icon and description displayed. Select Give, then Dialga. The game displayed “Dialga was given the Snag to hold.” Native species 1069, held item 874, level 40, full 138/138 HP.
2. Normal field Save, confirm and wait until complete. Close mGBA. Transfer only the 131,072-byte native Flash data into a fresh emulator process; select Continue and open the party. Origin Dialga and held Snag survived.
3. Party > Item > Take. The game displayed “Received the Snag from Dialga.” Native species 483, held item 0, full HP. Open Bag and verify Snag x1.
4. Normal field Save, confirm overwrite of the fictional save, then quit. Another cold mGBA process selected Continue and opened the party: base Dialga, no held item, 138/138 HP.

To reproduce, prepare the combined source export and apply only `qa/native/emerald-held-item-menu-fixture.patch` with `patch -p1` (do not apply the prior boot-probe patch too). Build normally; find `gPokeBaconUiObserved` with ARM nm; run `scripts/verify-held-item-menu.py /path/to/mgba_libretro.so /path/to/fixture.gba 0xPROBE_ADDRESS`. The replay drives only button presses and observes the emulator; no save state is loaded. Two Flash files and screen review images stay in a temporary directory and are discarded when the test exits. Do not use an existing player save or ship the fixture or ROM.

### Version and editor project upgrade

Candidate metadata 4.75.3 / 163 passes the source integrity gate (2,015 deployed files and original Android identity), and the 100-record capability audit. The phone-width browser harness now optionally runs with the exact 4.75.2 distribution first (`PB_UPGRADE_OLD_DIST`); it creates an original sprite pixel, persists the project to IndexedDB, switches the served files to 4.75.3 on the same origin, and reloads. The project ID, sprite group ID/name and exact pixel survived, followed by the full mobile regression. This checks browser editor storage, not a separately installed signed Android APK upgrade. The isolated computer lacks Android SDK/signing tools; hosted build, certificate verification and app update still need confirmation.
