# Browser build runner (experiment)

Builds a pret-style decomp inside a browser Web Worker, with every tool in WebAssembly.

- `runner.js`: the worker. Replays a recorded build plan with a small shell (pipes, `&&`, `cd`, redirects, `cat`, `cp`, `sed`, `head`, process substitution) and runs each tool: the WASI helper tools through its own WASI layer, and cc1 (also used as the C preprocessor), as, ld and objcopy through their Emscripten glue. `ar` is done in JavaScript. Source files are read on demand from the server with synchronous requests and outputs stay in memory.
- `make-manifest.py`: records the plan and file list.
- `drive.py`: runs it in headless Chromium with Playwright and saves the ROM.

To serve: a folder with `proj` linked to the decomp checkout, `usr` linked to `/usr` (system ARM headers and libraries), and `app` holding this folder plus the tool `.wasm` files and the four Emscripten glue files switched to Web Worker mode (see `../browser-bench/prepare.sh`).

The system ARM C library headers and archives come from the host here; a shipped version has to bundle them.
