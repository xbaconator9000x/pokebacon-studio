# Native acceptance: custom Ability Maker recipes

This harness sends fictional Pokémon and ordinary Ability Maker rules through the actual reviewed Emerald Expansion source compiler. It creates no replacement battle code by hand.

**Requirements:** exact reviewed Emerald Expansion checkout `79dd436920845ebc145577649de624f65298c209`, Node 22+, compatible ARM GCC and upstream headless mGBA test runner. Original source remains unchanged. Keep any locally generated source, ROM, ELF and native assets private.

From PokéBacon:
- Generate an overlay into a new, empty directory: `node tools/species-native/ability-acceptance/run.mjs /path/to/pristine-ee /path/to/new-empty-output`
- For actual native tests, first copy the pristine exact EE checkout into a separate directory (do not hardlink files), then: `node tools/species-native/ability-acceptance/run.mjs /path/to/pristine-ee /path/to/isolated-ee --build`

The harness uses the existing fictional portable species fixture, then compiles Audacity for Squirtle and Storm Guard for the fictional PB Seed, allocating IDs 320 and 321 respectively. The build option invokes the upstream native test runner, restricted to the six PB54 tests:

- Damaging sound attacks use the attacker's primary type.
- Damaging sound attacks bypass native Soundproof.
- Inaccurate damaging Snarl hits every time.
- Ordinary status Screech retains its native 85% accuracy (negative control).
- Storm Guard sets sandstorm and increases Special Defence by two stages.
- Storm Guard halves contact Dragon damage versus the same species with Chlorophyll.

All six passed on actual linked ARM code with GCC 14.2.1 and upstream headless mGBA on exact PokéBacon draft `d7b053162136d83d4418855683f224cb37ce48dc`. This is native proof for these tested rule combinations, not a claim that arbitrary abilities or other game engines support them. The harness is opt-in and does not need private ROM fixtures in ordinary npm testing.
