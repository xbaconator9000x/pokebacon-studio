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

### Full build with WebAssembly compiler and preproc (cloud workspace)

- `preproc` built to WebAssembly (WASI, 530 KB) with `scripts/wasm-tools/build-preproc.sh`. On `src/pokemon.c` its output is byte-identical to the native tool (92 ms).
- The WebAssembly cc1 compiled the preprocessed `src/pokemon.c` in about 20 s.
- Full Heart & Soul build (commit 751823a) with `make -j2 MODERN=1 CC1=<wasm cc1 wrapper> PREPROC=<wasm preproc wrapper>`: all 312 C files compiled, exit 0, 25 min 21 s wall time on two cores. Output is a 32 MB ROM.
- The ROM differs in bytes from the native build (the WebAssembly GCC is 14.2, the native one 13.2.1), but it boots: after the same 30 A presses in the headless emulator its screen is identical to the native build's (Oak's intro, `evidence-hns-wasm-build-boot.png`).

Still native in that build: the C preprocessor (cpp), the assembler, the linker, objcopy, gbafix and the graphics, map, script and sound tools. The WebAssembly package has as, ld and objcopy, so those are next, then cpp via `cc1 -E`, then the helper tools. Nothing has run in a browser or on a phone yet, and the 25 minutes is a full cold build: a phone build needs cached objects so edits only rebuild changed files.

### Assembler, linker and objcopy in WebAssembly too

`scripts/wasm-tools/binutils-wrapper.mjs` runs the package's WebAssembly `as`, `ld` and `objcopy` as drop-ins: it copies the files a call needs (inputs, `.include` and `.incbin` targets, the build folder and named libraries for `ld`) into the tool's in-memory file system at the same paths, matches the working directory, and copies outputs back.

Clean rebuild of every object with cc1, preproc, as, ld and objcopy all WebAssembly (`make -j2 MODERN=1 CC1=... PREPROC=... AS=... LD=... OBJCOPY=...`): 916 wrapper calls, exit 0. The first run stopped at `data/battle_ai_scripts.o` after about 29 minutes because the wrapper did not read standard input when `as` was given no file; after the fix, make resumed and finished the remaining objects plus the link in 46 s. The ROM matches the native build's screen after 30 and after 120 A presses (Heart & Soul game mode menu, `evidence-hns-wasm-full-binutils.png`).

The link used the ARM `libc`, `libnosys` and `libgcc` archives from the system toolchain and the project's `libagbsyscall`. A browser build would have to ship those archives (newlib and libgcc licences apply).

Still native: the C preprocessor (cpp), gbafix and the graphics, map, script and sound tools. Nothing has run in a browser or on a phone yet.

Verdict so far: the compiler and preproc, the two hardest pieces, work as WebAssembly and produce a booting Heart & Soul ROM. A browser build looks feasible; phone speed and memory are still unmeasured.

## Next

1. Wire the reader into the Source workshop (maps and species lists for a source project).
2. Species and map edits written back as source text and JSON.
3. Build `preproc` and the other helper tools for the browser, then a full-project build with object caching.
