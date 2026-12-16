# Browser build notes

The in-app build lives in `dist/decomp-build/`: `make.js` (a small GNU make for pret-style
Makefiles) and `worker.js` (runs make and every tool as WebAssembly in a Web Worker). The
toolchain pack it loads is built by `../build-toolchain-pack.sh` into
`dist/decomp-build/toolchain/` when the editor page is published; it is not in git and not in
the Android package, which fetches it from the published page.

`make-manifest.py` lists a checkout's files; it was used by the earlier server-backed
experiments recorded in `docs/feature-audit/DECOMP_SOURCE_MODE.md`.
