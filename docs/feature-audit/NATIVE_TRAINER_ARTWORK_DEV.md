# Native trainer artwork

Source-only draft for the exact reviewed Yellow Heart & Soul picture tables,
stacked on the native rematch draft. Adds a distinct front picture for an
existing Studio-authored opponent, and an optional four-frame back picture
for a supported battle partner row. Neither changes a class’s shared art, the
overworld sprite, an unrelated native trainer or a player's sprite. Ordinary
opponents do not display a back picture. No compiled-ROM injection or new
partner allocation.

The exact packed picture enum and native asset table are guarded before editing.
Up to eight dedicated source slots append after existing identifiers, so original
front and back IDs remain stable. A private manifest binds each slot to the
exact edited native record and indexed asset hashes. Reimport checks the
registry, picture table, record and assets again. Replacing a picture for the
same record reuses its slot. Unknown sources, occupied paths, partial
transparency, too many opaque colours and palettes with collapsed GBA shades
are refused rather than automatically resampled or quantized.

## Verification

- Actual 412 × 915 browser: imported exact source, assigned distinct opponent
  front and four-frame ally back PNGs, queued both, undid and redid, exported,
  compared all ten changed paths byte-for-byte, and reattached. All four
  back frames display with their order and no page errors.
- Native trainerproc rebuilt identical opponent and ally headers. The standard
  graphics tools emitted 2,048 front and 8,192 back 4bpp bytes and a 32-byte
  native palette; front native compression also passed. Rebuilt graphics,
  trainer and partner objects and linked disposable copies only.
- Native single battle reached the authored opponent by walking into its actual
  sightline. The exact synthetic front pattern and native palette appeared;
  existing species/level/moves/ability/item and native victory/defeat flag were
  unchanged. The test made no Flash changes.
- An isolated diagnostic native 2v2 scene activated the existing Lance battle
  partner ID 1490. Native LCD frames confirmed both the opponent’s custom front
  and the ally’s custom back on the correct sides simultaneously, including
  all 2,040 expected two-colour pixels in a fully visible frame. No Flash was
  written. The diagnostic battle script is not included in the product draft.
- Standalone PNG and role guards have synthetic automated tests. No physical
  device test or actual late-story Lance cutscene walkthrough was claimed. The
  compiled game, QA save, user projects and private source are not distributed.
