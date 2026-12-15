# Decomp source mode

Goal: open a pret-style decomp project (pokeemerald, pokeemerald-expansion, pokefirered, Heart & Soul) and edit it from its own files, alongside the existing binary ROM path. Binary stays the route for finished or closed builds. Source mode removes layout guessing, because the project says where everything is.

Related issues: #18 (adapters), #15 (feature delivery).

## Stage record

| Stage | Status |
| --- | --- |
| Import | Reader takes the same path-to-bytes map `source-archive.js` already produces. Not yet wired to the Source workshop screen. |
| Inspect | `dist/decomp-project.js`: engine detection, map groups and `map.json`, layouts, layout block data, species names and ids. Checked against the public Heart & Soul checkout (commit 751823a): 954 maps, 878 layouts, 461 species, 0 missing map files. |
| Edit | Layout block write-back only, with the original left untouched. |
| Save / reopen / export | Not done. |
| Execute (emulator) | Not done. Needs a build, see below. |
| Reimport / validate | Not done. |

Unit tests use a small synthetic project (`tests/decomp-project.test.js`). Unit success is not game execution. Parity status stays `not_verified`.

## Compile spike (first measurements)

Run on the cloud workspace with Node 22, not yet on a phone.

- The npm package `romdev-platform-gba` 0.14.1 ships arm-none-eabi GCC 14.2 and binutils 2.42 as WebAssembly (cc1, as, ld, objcopy). Its build code accepts an injected tool runner so the same pipeline runs in a browser Web Worker. Size: about 33 MB unpacked, cc1 alone 28 MB (8 MB gzipped). Licence is GPL-3.0-or-later for the compiler parts, so any use needs the notices.
- A trivial C file builds to a ROM in about one second.
- One real file from the public Heart & Soul source (`src/field_control_avatar.c`, with the include tree mounted) compiled to ARM assembly in about 6.3 s, exit 0, parent process about 130 MB (the WebAssembly worker memory was not measured separately).
- `src/main.c`, `src/pokemon.c` and `src/battle_main.c` fail, as expected: decomp builds run `preproc` (text charmap and `INCBIN`) and use generated headers before cc1. Those steps are not done yet.

Not measured: the full 312-file Heart & Soul build, linking, memory inside a mobile browser, and phone speed. Missing pieces for a full build: a `preproc` replacement (C++ tool, about 2,500 lines), `gbagfx`, `mapjson`, `jsonproc`, `mid2agb`, `aif2pcm`, `scaninc`, a `make` replacement, the linker script and the `agbcc` path for older games.

Verdict so far: not ruled out. Go or no-go still needs a full build and a phone measurement.

## Next

1. Wire the reader into the Source workshop (maps and species lists for a source project).
2. Species and map edits written back as source text and JSON.
3. Build `preproc` and the other helper tools for the browser, then a full-project build with object caching.
