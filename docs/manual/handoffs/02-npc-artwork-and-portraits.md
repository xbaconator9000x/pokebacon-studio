# Work packet 2 — NPC artwork and dialogue portraits

**Suggested owner: Claude or Grok (one owner only).** Independent draft `draft/task-first-npc-artwork`, based on current main after inspecting recent changes. Do not change native map drawing, door/warp, conditional map states, trainer team generation, or expanded bag work. Don't publish/release.

## Outcome
A user opens an NPC in the existing NPC Workshop (or clicks the linked NPC from existing Events), changes front/back battle sprites and creates/edits that character's dialogue mugshot or expression using the existing Sprite Workshop. The UI should carry the NPC identity and native assets through automatically. No manual source symbol, offset, warp index or separate Engine & source journey. Retain ordinary engine-aware palette/size checks. NPCs without battle artwork need a clear optional 'make trainer' route rather than mandatory art. No bespoke single-character tools.

## Starting points
- `dist/npc-workshop.js`, `dist/sprite-workbench.js`, `dist/sprite-ui.js`, `dist/source-trainer-artwork-ui.js`, `dist/source-trainer-artwork.js`, `dist/source-dialogue-mugshot-native.js`, `dist/dialogue-mugshot.js`, `dist/source-map-dialogue-ui.js`. Inspect current code before edits; avoid relying on outdated screenshots or guides.
- Existing manual chapters [battle artwork](https://github.com/xbaconator9000x/pokebacon-studio/blob/main/docs/manual/README.md#trainer-battle-artwork) and [dialogue mugshots](https://github.com/xbaconator9000x/pokebacon-studio/blob/main/docs/manual/README.md#dialogue-mugshots).

## Acceptance
1. Actual normal NPC Workshop flow at 412px width: choose an existing NPC, open its front/back artwork or portrait, draw/recolour/import authorized PNG, return with identity and edits retained. Optional absent assets and cancel/undo/reopen function. No duplicated separate native specialist workflow.
2. Source adapter maps exact identity from attached source internally. Preserve unrelated graphics, palette, frame sizes, existing scripts and trainer metadata. Unsupported targets fail closed. Verify native export bytes/paths and reimport/reopen, not merely visual preview.
3. Actual emulator battle/front or back and dialogue portrait if authorized source/toolchain is available; say exactly what hasn't been tested otherwise. Use only artwork Wade supplied or already authorized/public guide examples, no unapproved private data or music. Do not import random third-party sprites without permission/credit.
4. Rewrite relevant guide chapters around normal UI with actual Yellow examples if available (Oak/Elm or ordinary NPC). Capture app-version captions; never represent synthetic fixture as Yellow. Preserve previous technical evidence in optional advanced reference, not required steps.
5. Separate draft PR, exact commit and tests, no version bump/release/merge. Keep app/nav shared edits minimal and note them for Dot integration.
