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

### Every build tool in WebAssembly (cloud workspace, Node)

`scripts/wasm-tools/build-tools.sh` builds the decomp helper tools as WebAssembly (WASI): preproc, scaninc, gbagfx (with libpng 1.6.43 and zlib 1.3 built in), gbafix, mapjson, jsonproc, mid2agb, aif2pcm and ramscrgen. Changes are listed at the top of the script; the main ones are no C++ exceptions (errors still stop the tool) and a small `ifstream`/`ofstream` shim. `wasi-tool.mjs` runs them. The C preprocessor is the WebAssembly cc1 run with `-E` and the same target flags and include folders the native `arm-none-eabi-cpp` uses; on `src/pokemon.c` its output matches the native one apart from line markers.

Spot checks against the native tools: preproc, mapjson, gbagfx, mid2agb and jsonproc give byte-identical output.

Clean build of Heart & Soul (`make mostlyclean`, then one uninterrupted `make -j2` with cpp, cc1, preproc, as, ld, objcopy and all helper tools in WebAssembly): exit 0, 40 min 27 s on two cores. The ROM is identical to an earlier all-WebAssembly run and shows the same screens as the native build after 30 and 120 A presses (`evidence-hns-all-wasm-tools.png`).

Rebuild after editing one C file: 21 s including the link (a no-change run is 15 s, mostly the link). `make -n` lists hundreds of steps in both the native and WebAssembly trees because of empty-recipe rules for generated headers, so it does not reflect what a real run rebuilds.

Still native: `make` and the shell running the recipes, and `arm-none-eabi-ar` once for `libagbsyscall.a` (the package has an `ar` packer in JavaScript to replace it). The link still uses the system ARM `libc`, `libnosys` and `libgcc` archives.

### First browser run

`scripts/wasm-tools/browser-bench/` runs the WebAssembly cc1 in a module Web Worker. In headless Chromium on the cloud workspace it compiled the preprocessed `src/pokemon.c` (2 MB, the largest file) in 17.6 s, exit 0, with 0.1 s to fetch and 0.1 s to instantiate. The glue file is built for Node, so the page uses a copy with its environment switched to Web Worker; nothing else changed. Memory inside the worker was not measured, and DevTools CPU throttling did not slow the worker in a meaningful way, so there is still no phone figure.

### Full build inside a browser

`scripts/wasm-tools/browser-build/` builds the whole project inside one Chromium Web Worker: no `make`, no shell and no native tool. A JavaScript runner replays the recorded clean build plan (20,094 steps from `make -n -B`) with a small shell, its own WASI layer for the helper tools, the Emscripten glue for cc1, as, ld and objcopy, and a JavaScript `ar`. Source files are fetched on demand (14,749 files, 35 MB) and outputs stay in memory.

Headless Chromium on the cloud workspace, one worker: finished in 11 min 44 s, exit 0. The ROM is byte-identical to the Node all-WebAssembly build and shows the same screens as the native build after 30 and 120 A presses. Time by tool: cc1 472 s (322 files), cpp 131 s, gbagfx 43 s (16,089 images), as 18 s, mid2agb 18 s, preproc 10 s, mapjson 5 s, aif2pcm 4 s, ld 1 s. It is faster than the Node harness because tools are compiled once and no process is started per step.

Limits: the plan is recorded, not worked out by the runner, so it cannot yet rebuild only what changed; one worker only; worker memory was not measured; the system ARM headers and C libraries are served from the host; and this was a desktop-class cloud machine, not a phone.

### Rebuilding only what changed, in the browser

The runner now records, for every step, which files it read (with their version at the time) and wrote. For cpp the inputs come from the line markers in its output, so a C file depends on the headers it actually includes. A file's version only changes when its bytes change, so a step whose output comes out identical does not trigger the steps after it. An edit is sent to the worker as new file text and only dirty steps rerun.

Same browser session, after a full build (12 min 22 s):

| Change | Steps run | Time |
| --- | --- | --- |
| Same bytes written back | 0 of 20,094 | 0.02 s |
| Oak's intro text in `data/text/birch_speech.inc` | 5 (event scripts, link, gbafix, objcopy, gbafix) | 2.5 s |
| Comment added to `src/field_control_avatar.c` | 5 (that file, link and the three fix-up steps) | 2.8 s |
| Both reverted | 6 | 4.3 s |

The edited ROM shows the new line in the emulator (`evidence-browser-edit-rebuild.png`), and after reverting both files the ROM is byte-identical to the full build's. Nothing is kept between page loads yet: a reload starts with a full build until the build state is saved to browser storage.

### Make in the browser, and saving the build

The recorded plan is gone. `scripts/wasm-tools/browser-build/make.js` is a small GNU make that reads the project's own Makefile, so the browser works out what to build itself, including new files and rules. On Heart & Soul it produces the same 20,093 commands as GNU make for a clean build. Unit tests: `tests/browser-make.test.js`.

The worker saves every output and its file time to IndexedDB after each build. Headless Chromium on the cloud workspace, with a fresh browser process for each reload:

| Step | Result |
| --- | --- |
| Full build with make.js | 13 min 18 s, 21,054 recipes; ROM identical to the earlier full build |
| Save after the full build | 22,011 files, 177 MB, 2.3 s |
| Reload, restore and check | 1.1 s to load, 10.3 s to read the Makefiles (8.5 s of that is 339 scaninc runs) and relink; ROM unchanged |
| Edit Oak's line | 7.2 s (3.8 s reading Makefiles, then 6 recipes); ROM identical to the earlier edited build |
| Reload after the edit | the edited ROM comes back |

A run with no changes still relinks, as GNU make does here, because the link depends on the phony `libagbsyscall` target. Reading the Makefiles on every build costs 4 to 9 s; caching the scaninc results would cut most of it.

### Build ROM here, in the app

Engine & source now has a **Build ROM here** tab when the attached source is a pret-style decomp. It runs `dist/decomp-build/worker.js` (make.js plus every tool as WebAssembly) on the attached files, with queued source changes (features, sprites, music) applied first. Progress shows in the sheet; when it finishes the ROM can be opened in the editor or saved.

The toolchain is self-contained: the romdev package's GCC 14.2 / binutils 2.42 / newlib 4.4.0 with its own C library headers and v4T archives, plus the helper tools. `scripts/wasm-tools/build-toolchain-pack.sh` builds the pack (41 MB, 164 files); the Pages workflow builds it into `dist/decomp-build/toolchain/` when the editor page is published, and a QA job builds and checks it on every pull request. It is not in git and not in the Android package; the app looks for it next to itself and otherwise fetches it from the published editor page, then keeps it in browser storage.

Checked in headless Chromium on the cloud workspace with a phone-sized window, through the real UI: import the Heart & Soul source as a ZIP (18,205 files), open Build ROM here, build (688 s, 20,418 steps), open the built ROM: the map list shows NEW BARK TOWN, CHERRYGROVE CITY and the rest (`evidence-app-build-rom.png`). With the same worker driven directly: a reload with no changes 7.7 s, an edit to Oak's line 9.4 s, and the ROM shows the same screens as the native build after 30 and 120 A presses and the edited line after the edit.

Import fix found on the way: source import dropped every `.gba` file, including pokeemerald's multiboot images in `data/` (`data/mb_berry_fix.gba` and others), which the build needs. Only `.gba` files outside a `data/` folder are dropped now.

### pret pokeemerald and pokefirered

Both build in the browser worker with no changes to their source: pret/pokeemerald at 6794a61 and pret/pokefirered at ce6406d, each a fresh clone, through the same path as the app (`dist/decomp-build/worker.js` with the files handed over by the page).

| Project | Result | Time | Recipes |
| --- | --- | --- | --- |
| pokeemerald (`pokeemerald_modern.gba`, 16 MB) | boots to Birch's intro (`evidence-browser-pokeemerald.png`) | 9 min 42 s | 22,571 |
| pokefirered (`pokefirered_modern.gba`, 16 MB) | boots to Oak's intro (`evidence-browser-pokefirered.png`) | 7 min 22 s | 12,417 |

There is no native build of these two to compare bytes against yet; the check is that each boots and talks in the emulator after 40 A presses.

What getting there needed:

- Helper tools are not interchangeable between projects (pokeemerald's mapjson takes different arguments from Heart & Soul's). The pack now carries three tool sets, built from tools/ of Heart & Soul, pokeemerald and pokefirered (`build-tools.sh` now builds every tool folder and makes the exception and file stream changes generically). `tools.json` holds each tool's source fingerprint; the worker gives each tool the set whose source is identical to the project's own `tools/<name>/`, or the set for the project's family when none is.
- make.js: GNU "remaking makefiles" (pokeemerald `-include`s scaninc `.d` files that carry rules, then reads everything again); `$(MAKE) generated` while reading the Makefile; the pattern rule's prerequisite comes first so `$<` is the source; a target named by several rules takes the recipe from the one that has it; substitution references expand variables in the replacement; with a bare `.SECONDARY:` an existing target keeps a prerequisite that is gone (pokefirered's unused frames).
- Worker: `dd`, `rm`, `grep`, `sort`, `dirname`, `basename`, a port of `tools/cpp-toplevel-only.awk`, driver-only preprocessor options dropped, ld's printed output passed on as standard output, objcopy options that take values.

### Starter builds

A project with no saved build of its own no longer has to compile everything first. When the editor page is published, `scripts/wasm-tools/make-starters.py` builds pokefirered, pokeemerald and Heart & Soul at their pinned commits with the in-app worker itself (headless Chromium) and publishes each finished build as a starter next to the toolchain (`dist/decomp-build/starters/`, cached between runs and only rebuilt when the toolchain, the worker or the pins change). A starter is the build's outputs, their file times and the source fingerprints, gzipped.

On a first build the worker fingerprints the attached source, downloads the prints of each starter made by the same toolchain, and starts from the one whose files match best (at least half must be identical). Files that differ count as changed, so only they and what depends on them are compiled.

pokefirered, fresh browser, no saved build (cloud workspace):

| Step | Result |
| --- | --- |
| Starter size | 24.8 MB download, 12,989 outputs, 69 MB unpacked |
| No edits | 100% match, 1 recipe, 2.5 s after the download; the ROM is handed back |
| Oak's line edited (`data/text/new_game_intro.inc`) | 7 recipes, 4.2 s after the download; the ROM shows the new line (`evidence-starter-edit-pokefirered.png`) |

The full build it replaces took 7 min 22 s on the same machine.

The other two starters: pokeemerald 32.6 MB (15,713 outputs, 466 s to make), Heart & Soul 51.2 MB (22,010 outputs, 556 s). Heart & Soul from its starter with Oak's line edited: 7 recipes, 9.8 s after the download, and the ROM is byte-identical to the earlier full-build edit. A checkout whose tracked files differ from upstream rebuilds what depends on them: a regenerated `include/constants/map_groups.h` alone meant 633 recipes (8 min), which is correct, since that header is included almost everywhere.

Verdict so far: a complete Heart & Soul build runs inside a browser with no server-side tools. Phone speed and memory, bundling the C library and the Studio screen are what is left before it can ship. Earlier verdict: the compiler and preproc, the two hardest pieces, work as WebAssembly and produce a booting Heart & Soul ROM. A browser build looks feasible; phone speed and memory are still unmeasured.

## Next

1. Wire the reader into the Source workshop (maps and species lists for a source project).
2. Species and map edits written back as source text and JSON.
3. Build `preproc` and the other helper tools for the browser, then a full-project build with object caching.
