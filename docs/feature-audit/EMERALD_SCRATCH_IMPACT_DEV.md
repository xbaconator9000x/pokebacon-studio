# Scratch impact shake on stock US Emerald

In **Game data → Moves → Scratch**, leave **Battle animation** on **Default (Scratch)**. Set **Impact shake** to **Subtle** (1 pixel), **Original** (3 pixels) or **Strong** (7 pixels). Save the move, keep the editable project and compile a playable copy. Choosing Thunderbolt clears the shake override: the setting never edits the donor animation.

This edits the X displacement in Scratch's original target shake command. No sprite, shape, movement speed, move damage or timing field is changed. It is not a general-purpose battle animation timeline. The source must be an exact original US Emerald 1.0 match. Export checks the original digest, the move-animation pointers and the full expected shake command before writing. Other moves, revised ROMs and concurrent donor-plus-shake edits are refused rather than guessed.

## Verification

- The optional private stock-ROM test (`PBS_STOCK_EMERALD_ROM`) runs the regular ROM compiler and verifies that each override changes exactly one byte. Restoring Original produces a byte-identical stock ROM.
- The matching clean and two modified ROMs replayed the same Torchic Scratch against Wingull in mGBA. Wingull's visible sprite shifted 3, 1 and 7 pixels respectively, on the same captured frames, with no vertical shift. The settled opponent HP and critical-hit text matched exactly.
- The editable project carries the setting across reopen. Reopening a modified ROM alone is not a substitute for the original ROM plus project; the source-only guard intentionally stays closed on modified input.
- No commercial ROM, save or savestate is included. No release is claimed.
