# Reviewed stock Repel controls (draft)

Source Features → Encounters & Repels provides independent duration
overrides for Repel, Super Repel and Max Repel (1–65,535 steps). Zero
preserves the attached game's item parameter, rather than assuming the
item's existing data is stock. No change to item prices, consumption,
active-Repel refusal, or the existing save variable. Existing active
Repels retain their remaining steps. Other items using the same handler
still use their original parameter.

An independent toggle blocks all wild levels for encounters which
already call the native Repel level predicate. This does not add checks
to fishing, gifts, scripted battles or other bypasses. Existing countdown
and its original special-map exclusions remain unchanged. All four
options can be restored byte-exactly; reviewed FireRed and Emerald
function fingerprints and native callers reject modified implementations.
No arbitrary binary/hack support is claimed.

Exact reviewed public blobs:
- FireRed src/item_use.c 954f4821d469a342865875f4e36cd1abec91409f
- FireRed src/wild_encounter.c fa358c0280880b741161fb14807beea6779d3060
- Emerald src/item_use.c 1884801d69f341abba8cff6f2699e503f0ccc8c8
- Emerald src/wild_encounter.c e50855a573c09e3faec5c8f6d6bde6492789ce63

Actual extracted C functions in original minimal harnesses verify the
native item parameter fallback, sound wait, consumption count, 16-bit
maximum, independent duration overrides, special-map exclusions,
expiry boundary, all-level suppression and disabled/stock predicate.
Actual source ZIP edit/export/reimport, LF/CRLF, invalid values, exact
reversal and changed function refusal pass. Hosted mobile test added for
both profiles; actual mobile run pending. No native cartridge gameplay
or released package claim.
