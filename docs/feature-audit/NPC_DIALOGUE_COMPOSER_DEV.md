# Visual editor for original NPC dialogue

On a decoded imported NPC or sign, open **Edit original dialogue (keep script
behaviour)**. Type into the editor and use the buttons to insert a line, page,
scroll or the player name at the cursor. Preview each page and scroll step.
The preview models the text sequence and uses an example player name. It does
not claim to reproduce the target ROM's font, palette effects or timing.

The visual editor retains opaque native controls in order and refuses to save
accidental removals. Advanced mode is explicit, applies only after normal
native byte validation, and can be discarded. Saving validates every changed
message before touching the project. Original address and decoded reference
bindings remain the same; the native exporter still verifies all pointers and
leaves non-decoded pointers alone. Switch messages freely after validation,
and playtest edited initial, repeat and conditional dialogue branches.

There is no generic Bold switch in this change. A ROM-specific font support
path should be verified before one is offered; rendering CSS bold in the
preview would not make a ROM write bold glyphs.

Hosted integration, signed APK, and game-specific appearance validation are
separate gates. Byte fixtures test relocation and re-decode for both normal
and packed text. Phone-sized Chromium exercises the UI path separately.
