# Advanced Trainer Workshop (4.85.0 development draft)

In the attached reviewed Yellow source, open **Trainer Workshop → Place trainer → Advanced battle**. Defaults keep native whiteout, class-based prize money and no bonus item. To continue the scene after losing, turn off whiteout, choose **Retry later** or **Count as defeated**, and enter a loss line. For a special trainer, choose a fixed base prize (zero is allowed) or an optional one-time reward. A full bag leaves the reward pending: make room and talk to the trainer again. The base prize still participates in native money effects such as Amulet Coin and Mom’s savings.

Trainer bag items are items the trainer can use in battle, not the Pokémon’s held item. Common AI checkboxes stay visible. Expand advanced switching to choose supported native flags; dependent and contradictory combinations are checked before adding the trainer.

Advanced outcome, custom prize, reward and 64-bit AI writing require the reviewed source profile. Compiled-ROM authoring does not silently add these engine hooks.

## Verification

- 412px mobile browser on a synthetic reviewed fixture: loss/prize/reward/AI and bag controls, edit the same record, undo/redo, source ZIP export, reattach, and exact generated source readback.
- Isolated native Yellow source candidate SHA-256 `e587ff2dc8bf81efeea9ff25e38106c215c5a3f9fc9daf32a213f8c452cd26af`: native automatic sight battle, trainer party and 64-bit AI readback, ₽1234, one Rare Candy, no duplicate upon interaction and cold Continue. Full-bag win retains a claim; cold Continue with room awards it once. Retry loss and completed loss heal without money loss; ordinary unrelated trainer whiteout still works. Explicit zero prize preserves the wallet; Amulet Coin and Mom’s savings follow the engine’s existing policy.
- No user map or released build edited. No arbitrary binary, wider engine or physical-device support claimed.

## Class and party

1. Pick the **Artwork and music template** for the trainer. Under **Class type**, keep that class, pick a different existing class, or choose **Create new class**. Enter a name (up to 12 letters, digits or spaces) and the payout factor. A new class uses the chosen art template and the normal prize calculation unless you override the trainer's prize. Existing classes and IDs are not replaced. Once you rebuild and reattach the source, the new class is listed for reuse.
2. Under a Pokémon, set its held item, level, optional ability or nature and up to six IVs and EVs. IVs range from 0 to 31; EVs have a 252-per-stat limit and a 510 total. The trainer's own battle items are under **Battle behaviour & rewards**.
3. Leave **Moveset** on **Level-up (engine default)** if you want the game to choose moves. Where the data is reviewed, Studio previews the Classic and Modern moves at this level. The saved game settings can still affect the result.
4. Choose **Custom moves** to set slots yourself. Each option shows verified learning methods beside the move, including exact Classic/Modern levels, TM/HM numbers, tutor and egg moves. Search by either the move or its method. **Allow non-standard moves** opens the reviewed native move list beyond that species's own reviewed methods; uncertain methods are labelled, not guessed.
5. Queue the trainer, then use **Review & build** to export the source. Reattach the exported project to check the saved class and party. The existing Normal roster editor shares the new stats and move controls for exact reviewed records.

The attached source profile, its native move data and matching trainer file are the authority. The UI does not copy normal level-up moves into the source; an omitted move array lets the game's ordinary builder choose a moveset. Learning methods come from the current, independently verified Gen 1–9 family headers on this native source profile. Missing or modified family headers, unresolved alternatives, and unsupported expressions are not guessed; an unknown label is not a claim about attainability. Challenge settings in game may override authored IVs or EVs. Compiled review extension: only the exact original Yellow BPEE profiles support per-stat IVs and EVs for newly authored trainers. The adapter writes verified 36-byte TrainerMon fields (32-bit packed IV at +8, optional six-byte EV data by pointer +4); unedited fields keep the previous native defaults. Compiled still cannot create a class, install authored portraits, change custom loss/prize policy, edit rematches, or make nonstandard move overrides; attach the reviewed source ZIP for those. Data-only — no compiled code or save patches.

- Actual 412px browser synthetic replay: create Trail Scout, set IV/EV, inspect level/TM/tutor/egg columns, allow a deliberate non-standard move, keep the second Pokémon on level-up, export native source, and find Trail Scout after reattachment.
- Actual Yellow trainerproc output was byte-identical to Studio's generated header for the authored class, IVs, EVs, overridden moves and empty/default move array. Separate rebuilt native candidate reached both battles automatically. Bulbasaur Lv 15 used the Modern save's Vine Whip, Poison Powder, Sleep Powder and Take Down; the authored Shellder held the correct berry and received the chosen move and EVs.
- Native readback after automatic sight, candidate SHA-256 `e764cbd67e19cb8c7fb5ddb8a3f8dd41e730d59e0a38444fcd835d11493323e1`: class ID 172 with TRAIL SCOUT and factor 13, assigned only to authored trainer records; Shellder LV23 authored IVs 31/29/17/4/8/26 and EVs 4/252/0/0/0/252 in UI order, Jolly/Skill Link, Oran Berry, Thunderbolt/Icicle Spear/Water Gun/Protect. Independent native win and normal save for both trainers. Source-only incremental builds must rebuild all translation units that include the class enum, including generated assembly constants; normal source builds handle those dependencies.

### Integration boundary

Class creation touches only the reviewed `include/constants/trainers.h` class enum and `src/battle_main.c` class table plus the authored trainer record. Portraits are reused by template, not inserted into graphics tables. Independent new portrait writing must canonicalize both sets of verified generated blocks before validating the shared constants header. The app should not guess through a changed shared header.

## Combined draft

This review branch integrates the separately checked outcome/party, rematch and artwork drafts without changing main. A new trainer can receive an imported front picture in the same source export. The picture is bound to the exact queued placement; changing the placement requires choosing its art again rather than reusing the wrong reserved trainer ID. Existing artwork and classes stay reusable after reattachment. The native rematch and battle-outcome hooks retain their separately verified source changes, and their distinct persistent flags do not overlap.

Imported front art uses the Trainer battle artwork tool. It is not the map sprite or the ally backsprite. Native Vs Seeker rematches are limited to trainers with reviewed, distinct source stages. To edit a separate stage team while authoring a new trainer, export and reattach the new-trainer changes before editing that roster.
