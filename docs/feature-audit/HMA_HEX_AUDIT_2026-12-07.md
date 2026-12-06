# HexManiac Advance hex, anchor and table features: verification notes (2026-12-07)

Run with `node scripts/verify-hex-features.mjs ROM.gba` on a real pokeemerald ROM and on Heart & Soul. Both pass all checks. No bugs were found in the existing code; the first runs failed only because of mistakes in the script. `parityStatus` stays `not_verified` for every item below: the acceptance wording needs the native engine boot and in-game checks that this pass did not do for these items.

| Item | What was checked on a real ROM | Result |
| --- | --- | --- |
| HEX-01 raw edit, search | 300 random ranges (about 25,000 bytes, 2,100 spans) staged, installed and exported byte exact; overlapping edits last write wins; viewport marks edited bytes; staging identical bytes stages nothing; revert restores the original; exact, masked and staged-aware search | pass |
| HEX-02 copy, paste, diff | a 512 byte range copied from one address and pasted at another reimports exactly; diff summary equals the real byte difference | pass |
| HEX-03 goto and history | hex, `h` suffix and decimal offsets; out of range and junk refused; back and forward; a new visit drops forward history | pass |
| HEX-04 pointers | `pointerAt` resolves a real in-ROM pointer; reference search finds it again; reading past the ROM end is refused | pass |
| HEX-05 anchors | HMA TOML named anchors import, rename keeps address and format, raw bytes never change, duplicate names refused | pass |
| TBL-01 generic table | u8, u16 and u32 fields edited; row copy copies every byte including unmodelled ones; export touches only edited rows; CSV export and import reproduce the same ROM; out of range values refused | pass |
| TBL-03 field types | numbers verified; enums, bitfields and text are covered by the existing unit tests, not by this script | partial |
| TBL-08 lookup tables | trainer payouts (`dist/trainer-money.js`) and TM/HM and tutor compatibility exist; Soundproof, Metronome and trade tables do not | partial |

## TBL-07 engine constants (new)

- There was no constants editor. `dist/rom-constants.js` now finds engine constants by matching the compiled code, not by fixed addresses, and the game workshop has an "Engine settings" tab.
- First constant: **shiny odds** on pokeemerald. The shiny test `(otId ^ personality halves) <= N-1` is one standalone function plus **six inlined copies** (Pokémon sprite palettes, the shiny animation, and Pokémon creation). All seven are `imm8` instructions and are changed together, so N can be 1 to 256 (vanilla 8).
- In game: patching only the standalone function did nothing visible, which is how the inlined copies were found. Forcing all six inlined compares (test ROM only) turns the starter Torchic on the summary screen shiny (yellow) while the unforced ROM is orange. An N=256 ROM boots and the starter looks normal (about 0.4 per cent odds, so a visible shiny at 256 cannot be shown from one Pokémon).
- Not done: badges, EXP multipliers, catch rate formula, other builds (FireRed, Heart & Soul: not recognised, the tab says so). The tab does nothing there.
