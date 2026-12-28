# R135 — reviewed scripted catching demonstration (source candidate)

Preview only. Based on the R134 reviewed movement editor. This is an early-Pallet-specific
authoring recipe, not generic script execution, a release or a native gameplay claim.

## Editor path

Source workshop → Tools → Catching demonstration. The exact reviewed PikaYellow R7
engine profile is required. The map must have its two northern entrance cells changed to
metatile 13 (native word 0x300d) and both original Oak coordinate events shifted to y0,
with their existing conditional variable unchanged. Six reviewed movements must account
for the extra tile (Oak approaches one tile farther, Oak and player walk one extra tile
down before their usual lead path). The existing source map and movement editors author
those edits. The existing source dialogue composer edits the original warning and
post-encounter text, which remains after the capture. No dialogue from another game is
embedded in this tool.

Import a completed trainer back sprite group in the Sprite Workshop, Back view, four
64×64 frames with one indexed 16-colour palette. The chooser maps Windup, Swing, Release,
Idle to any distinct input frame; for an idle/windup/swing/release sheet select 2/3/4/1.
The source export generates a new indexed 64×256 graphic. It does not replace Wally,
Gold, Kris, or other existing graphics. There is no image payload in this repository.

The new context temporarily backs up the exact runtime player party, uses Bulbasaur with
one Stun Spore, and Pikachu with only Growl. The one scripted Stun Spore skips its accuracy
roll and electric paralysis immunity only during this isolated demonstration. The
existing guaranteed tutorial catch and temporary bag path are used; the real party is
restored and the player does not receive the captured Pokémon in battle. The normal
Wally/Old Man context, battle rules, save layout, sprites and flag IDs remain unchanged.
One previously unused flag in an existing sidecar byte controls the hidden Pikachu actor.
The encounter occurs before the existing post-catch dialogue. The actor approaches from
the opposite entrance tile and is removed before the battle. A non-caught outcome stops
the scene instead of proceeding. The laboratory starter scene is deliberately not changed.

## Evidence and limitations

* Actual authorised 37,186-file R7 source in memory (private local inputs only):
  original profile recognized, unprepared terrain rejected; synthetic temporary indexed
  sprite group and six authored movements produce exactly 17 changed/added paths
  including the two map files, active campaign script, context integration and one new
  PNG. Complete prior-map export accepted with identical bytes; unexpected terrain and
  conflicting engine edits rejected. The donor scripts, Wally map/sprite, bag source and
  save source remained byte identical. No game archive, ROM, save, dialogue or artwork
  was committed.
* Three synthetic Node tests cover group validation, explicit frame permutation,
  native indexed PNG layout, unreviewed-engine refusal and unchanged no-selection path.
* Native compiler, actual mobile UI, and in-game movement, trainer animation, status,
  bag consumption, save/reload, recovery, and comparison of original Wally/Old Man
  gameplay must be verified on the exact project before declaring the scene functional.
  The custom on-device compiler remains blocked by its reviewed target guard. This is
  not a runnable build; the approved trainer sprite, exact user-supplied sound effect,
  laboratory single-starter logic and native acceptance are separate work.

## Saved-layer correction

Sprite Workshop deliberately persists editable layer metadata alongside its merged
frame. Accept a finished four-frame Back view if each stored Back draft merges
byte-for-byte to the committed frame; reject stale or malformed layer data and
blank frames. Other view drafts are unrelated. This permits ordinary saved NPC
art without discarding layer history; synthetic matching/mismatching tests pass.
