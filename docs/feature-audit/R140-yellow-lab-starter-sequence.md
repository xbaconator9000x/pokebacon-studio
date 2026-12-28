# R140 — single-ball lab starter and first rival scene

Source-only preview candidate for the exact reviewed early Kanto source and
completed R135 catching demonstration. The earlier staged one-ball design remains
reversible and explicitly blocks export until the complete starter route is queued.
No existing lab object IDs or map cells are removed; only the centre ball is visible
using the existing hide flags. The player is released on arrival and interacts with
the centre ball; the rival's native centre-walk takes it. The player is released
again and approaches Oak to receive the caught Pikachu, with the existing optional
nickname flow. The native leave guard and three first-rival trigger approaches
remain. Only the already reviewed immediate centre-slot opponent record is changed
to level-5 Eevee; later rival teams and evolution choices are not redesigned.

The capture verifies its fixed tutorial personality and records actual IVs, ability and shiny state
using two previously unallocated flags and three previously unallocated variables
in the existing R7 campaign storage, with the player OT used consistently from
capture to gift. Storage layout and save signature do not change. The permanent
player party remains empty after the tutorial. Both the pre-ball and pre-gift save
windows retain the pending record and Eevee-taken state. The native explicit party
slot gift is guarded by empty party, pending identity and rival progress; it
preserves the stored IVs/ability/shiny state, restores playable level-five
Thunder Shock/Growl and health, sets the native seen/caught and starter flags,
then consumes the pending record. Repeated interaction cannot gift another
Pikachu. Invalid/missing pending data is refused rather than silently inventing
a Pokémon. Use a fresh game for this changed opening; old in-lab prototype
saves without a pending catch are not migrated.

## Studio workflow

Tools → Lab arrival & starter. The reviewed centre position is fixed; other
objects remain hidden, not destroyed. Choose any of the sixteen editable
dialogue stages and use the existing native dialogue composer, or import a
JSON file containing all sixteen string fields (plain mapping or dialogue object).
The received message requires the dynamic `{STR_VAR_1}` species placeholder.
Queue the complete sequence, then Review & build and export source. A completed
reviewed catch source is required, either attached already or queued earlier.
Public defaults are original concise placeholders; no supplied game dialogue
or media are embedded in this tool.

## Evidence and limitations

Exact private recovered 37,186-file campaign plus actual approved capture
source was inspected and transformed in memory. Eight source paths changed,
no files added; native previous catch script/controller, lab map, layout and
other trainer records remained untouched. The exact alternate reviewed
level-13 Sleep Powder capture C output also passed, preserving all four
moves. The actual private imported sixteen dialogue fields passed the native
charmap guard, without publication. Two synthetic tests passed, including
staged export refusal, required complete text and native placeholder validation.
Actual mobile UI, native compile, natural ball/rival/gift/battle playthrough,
both pre-gift ordinary saves/continues and exact identity comparisons still
require acceptance. No release or raw user data.
