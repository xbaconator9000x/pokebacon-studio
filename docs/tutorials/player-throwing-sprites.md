# Player throwing animations (4.75.2)

This is separate from a Pokémon's battle back sprite, a trainer portrait, or a walking NPC.

1. Open your own compatible GBA ROM and go to **Sprite workshop**.
2. Under the sprite picker, choose **ROM · Player throwing animations**, or open **Player & custom characters**. Choose the trainer slot you want to edit.
3. The original indexed artwork is the starting point. Change the palette or edit pixels directly. Use the arrows or pose selector to move between frames; the original frame count stays intact.
4. Open **Trace** on a phone (or **Throwing pose template** on desktop). Choose a compatible template, enable the ghost and set its opacity. The reference follows the selected frame, but is never included in the edited sprite, saved PNG or ROM.
5. **Blank current frame & trace** gives you an empty canvas over the template. **Copy template pose to current frame** copies that pose into the editable artwork using the destination palette. **Use template as base for all poses** replaces all poses and the sequence palette after confirmation. You can then recolour that base. Single-frame edits leave other frames alone.
6. **Animate** plays the original sequence and timing without changing it. Export a single PNG or the whole sheet, or save the project and compile the ROM through the existing native export workflow. The ROM you opened isn't overwritten.

### Supported originals checked

| Game (English US) | Slots and pose counts |
| --- | --- |
| FireRed 1.0 and 1.1 | Red and Leaf 5 each; RS Brendan, RS May, Poké Dude and Old Man 4 each |
| LeafGreen 1.1 | Same six slots as FireRed |
| Emerald 1.0 | Brendan, May, RS Brendan, RS May, Wally and Steven 4 each; Red and Leaf 5 each |
| Ruby 1.1 and Sapphire 1.2 | Brendan, May and Wally 4 each |

The picker refers to the original engine slot names. A hack may have different artwork in those slots. Studio checks the native table and battle bindings before enabling writes. Other revisions, custom throw tables and new animation IDs are not enabled just because a game uses a compatible GBA header. Ruby and Sapphire expose this independently of unverified Pokémon sprite tables.

Frames are 64 × 64 indexed 4bpp; colour zero is transparent. A throw sequence has a separate native palette. The frame count, coordinates, animation scripts and other characters are not changed. FireRed/LeafGreen/Emerald use raw sheets that are addressed directly by the live frame descriptors, so those pixel bytes are updated in place in the **export copy**. Ruby/Sapphire decompress their sheets through the native table, so their compressed sheet pointers are updated instead. Palette edits update only the selected slot's palette pointer.

### QA

- `node --test tests/throwing-sprites.test.js`: synthetic data checks all six layout variants, independent frame and palette edits and refusal of broken bindings.
- Private original ROM checks: extract all existing slots, edit a frame, export and rediscover it; other poses remain identical. The FireRed 1.0 mobile component test uses an actual ROM, selects another template, checks the blank frame's exported PNG contains no reference pixels, changes frames, copies a pose, uses per-frame undo, cancels all-pose replacement, then confirms it.
- For the local mobile browser test, provide your own authorised ROM using `PB_THROW_TEST_ROM`, and the existing browser QA dependencies using `MAP_STUDIO_QA_RUNTIME` and `MAP_STUDIO_CHROMIUM`, then run `node scripts/test-throwing-sprite-ui.mjs`. The test serves the ROM only to loopback and does not upload or publish it.
- Emerald 1.0 private mGBA proof: original save fixture, native encounter and four visibly distinct test pose colours during the normal trainer send-out. This is not a new battle animation engine.
- Browser and native ROM tests cover the stated layouts. A physical Android install and complete send-out playthrough on each supported game remains unverified.
