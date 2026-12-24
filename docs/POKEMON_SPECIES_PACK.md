# Portable Pokémon packages (development preview)

Bring externally designed Pokémon into the same local project without re-typing the stats or painting over existing art. In the development build, open **Pokémon & forms → Import Pokémon JSON/ZIP**. This is separate from the older numeric-ID **Import legacy data only** option.

- Import one Pokémon or its whole evolution line; the review lists new, identical, changed and blocked designs. Changes are skipped unless you explicitly select replacement. An existing group keeps its project UUID; a group with editable sprite layers or native references cannot be replaced.
- Use **Edit definition** for the common data fields. The complete JSON definition includes less common/custom evolution conditions, EV yield, held items and notes. The Pokémon remain editable in Sprite workshop.
- Select one or several portable Pokémon under **More → Export Pokémon or line**. JSON bundles the lossless indexed sprites in the file. ZIP also includes individual transparent normal and shiny PNG frames.
- The review flags absent fields and external species references. Unknown values remain unknown, not fabricated defaults. An explicit empty list denotes none.
- Imported data stays in the local project, including a normal project backup and cold reopen. The original ROM is untouched.

**Native status:** a portable package on its own is still an editable project draft. The reviewed pristine Emerald Expansion 1.17.2 source can allocate actual new IDs and National Dex numbers for the supported package subset. In Engine & source, attach that exact source archive, choose Pokémon, select the intended species, confirm a fresh save, review allocation and export source. The guarded Build ROM here candidate additionally requires all 197 pinned compiler files. The ordinary mobile app-originated 32 MiB ROM and native mGBA gameplay passed: an imported fictional two-species line was encountered through the existing diagnostic outbreak controls, caught, registered in the National Dex, evolved with a normal Rare Candy, saved and cold reopened with the same individual and byte-identical Flash. Physical Android deployment remains unverified. Unsupported fields and unreviewed engines fail closed; no native insertion claim for other ROMs, arbitrary hacks or existing saves.

## Format version 1

Start with [a two-Pokémon sample](examples/pokemon-species-line.json). The format is strict, not a dump of an engine's numeric tables.

```json
{
  "format": "pokebacon-species-pack",
  "version": 1,
  "species": [
    {"key":"my-region:example","name":"Example","kind":"new","art":{}}
  ]
}
```

`key` is a persistent, lower-case `namespace:species-key`, e.g. `gondara:platy`. Never reuse a key for another design. Evolution targets, parent and hatch species use keys, not array indices or game ROM IDs. These can refer to species in other packages; the review flags unresolved references. Move, ability and item references use semantic names (or your own namespaced symbol). The adapter must later resolve them against the selected engine. Numeric references are rejected. No automatic ID assignment happens at import.

| Field | Values |
|---|---|
| name, kind, parent | Display name, new / regional / alternate / evolution, optional species key |
| types | One or two of the 18 standard type names |
| stats | Object with hp, attack, defense, speed, specialAttack, specialDefense (1–255) |
| abilities | primary, secondary, hidden; null explicitly means no ability in a slot |
| abilityDesigns | Optional custom semantic ability specs: key, name, description, rules with when, condition, effect, optional target/parameter/value; no native binding |
| learnsets | levelUp rows with level (0 is evolution-specific), move; tm, hm, tutor, egg lists of names |
| evolutions | method, target plus optional level, item, condition. Custom method/condition text is retained as a specification, **not executed** |
| breeding | eggGroups, genderRatio (female percentage 0–100 or "genderless"), eggCycles, hatchSpecies |
| dex | category, entry, heightDm, weightHg, optional regionalNumber/nationalNumber |
| other optional data | catchRate, baseExperience, friendship, growthRate, evYield (six named stats, 0–3), heldItems (`{item,chance}`), notes |

Only key and name are required; unknown fields can be omitted or null. The app still checks for gaps. It rejects unknown field names instead of silently losing extensions, malformed values, duplicate keys, numeric engine references and any native binding field. Up to 128 Pokémon, subject to local project's sprite limits.

### Sprites

The optional `art` object supports `front`, `back`, `icon`, `overworld`, and `follower` views. Each view has its own width, height, normal palette, optional shiny palette and frame list. Dimensions are multiples of 8, up to 128 px. There are no automatic resizes. Palette index 0 is transparent; indices 1–15 are visible. A palette can contain duplicate RGB colours: JSON and ZIP with lossless indexed frames preserve those index distinctions. The sprite workshop's native layout helper can show target-specific differences later.

For standalone JSON, each frame is an array of exactly width × height integer indices in row-major order. Palettes are hex RGB arrays up to 16 colours including index zero, padded to 16 on import. Missing shiny palettes are identified; the sprite editor's display fallback doesn't invent a shiny design.

For a manually assembled ZIP, put `pokemon.json` at the root and PNG art under `sprites/`. Each `frames` path names one full pose.

```json
"front": {
  "width": 64,
  "height": 64,
  "frames": ["sprites/my-region/example/front.png"],
  "shinyFrames": ["sprites/my-region/example/front-shiny.png"]
}
```

The editor derives an exact palette from fully opaque pixels and alpha-zero transparency, or accepts explicit normal/shiny arrays. Partial transparency, greater than 15 visible colours, mismatched dimensions and a shiny PNG that changes shape or isn't a palette swap are rejected; the whole package remains unapplied. Supply separate frame images for each pose, not a sprite sheet. ZIPs generated by Studio contain the lossless index grids **and** reviewed transparent normal/shiny PNG previews referenced in the manifest. A preview differing from its grid is rejected rather than silently substituted. Images not referenced by the manifest, executable or ROM files, ZIP path traversal, symlinks, overlaps, duplicate paths, corrupt CRCs and bounded decompression violations are rejected. Maximum input size 24 MiB, expanded ZIP payload 32 MiB, 2,048 files.

### Known gaps

This is an engine-independent format, not a ROM converter. It preserves custom ability specs but does not yet provide an editable engine-native binding for them, cry data, gender-specific art or different shiny pixel layouts, nor a complete native installation pipeline. Metadata for the current supported fields and every imported sprite index is preserved; unsupported data is never represented as compiled. Legacy groups can still be exported by the existing data/sprite group tools; portable keys must be created explicitly rather than assigned from old ROM IDs.
