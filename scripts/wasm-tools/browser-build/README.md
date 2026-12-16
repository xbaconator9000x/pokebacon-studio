# Browser build runner (experiment)

Builds a pret-style decomp inside a browser Web Worker, with every tool in WebAssembly and no native tools.

- `make.js`: a small GNU make. It reads the project's own Makefile and `.mk` files and covers what pret-style projects use: recursive and simple variables, `+=` `?=` `:=`, `define`, conditionals, `include`, `$(eval)`, `$(call)`, `$(foreach)`, `$(wildcard)`, `$(shell)` (answered by the host), the text functions, explicit, pattern and static pattern rules, order-only prerequisites, target-specific variables, `.PHONY`, `.SECONDEXPANSION` and `$(MAKE) -C`. File times are a logical clock. Checked against GNU make on Heart & Soul: the same 20,093 commands for a clean build (`make -n -B` also lists one file that already exists in the checkout).
- `runner.js`: the worker. Runs make and its recipes with a small shell (pipes, `&&`, `cd`, redirects, `cat`, `cp`, `sed`, `head`, `echo`, process substitution). The WASI helper tools run through its own WASI layer; cc1 (also the C preprocessor), as, ld and objcopy through their Emscripten glue; `ar` is JavaScript. Outputs and file times are saved to IndexedDB so a reload picks up where it left off.
- `make-manifest.py`: writes the list of project and system files the page serves.
- `drive-persist.py`: Playwright script: full build, reload and restore, edit, reload and restore.

To serve: a folder with `proj` linked to the decomp checkout, `usr` linked to `/usr` (system ARM headers and libraries), and `app` holding this folder, `manifest.json`, the tool `.wasm` files and the four Emscripten glue files switched to Web Worker mode (see `../browser-bench/prepare.sh`).

The system ARM C library headers and archives come from the host here; a shipped version has to bundle them.
