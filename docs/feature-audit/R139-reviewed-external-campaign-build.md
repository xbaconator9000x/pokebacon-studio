# R139 — reviewed external campaign compiler helper

Source-only candidate. The app's WASM worker remains explicitly blocked for the
custom combined PikaYellow campaign. Review & build identifies the exact
reviewed external profile and exports the helper; it does not execute the source.

The native build input tree comprises 204 exact files: the root build scripts,
Makefiles, linker definitions, and every file under tools/ and libagbsyscall/.
The UI's sorted path/length/CRC fingerprint is 45ca0710; the Python helper
independently requires the full path/content SHA-256 tree fingerprint
f9e6c311738d607a8b4e136b2341ecd03e3bca0afff853fbe7f59171ec9aa262.
The helper checks the input before preflight and again in its private temporary
copy before invoking make. Changes to unrelated map, dialogue, artwork and
native game source remain possible. No arbitrary command or target can come
from the imported report. Hidden environment makefile/flag/target overrides
are stripped, with the chosen DEVKITARM and host package configuration retained.

Extract the exported source ZIP on a computer with native ARM GCC/binutils,
host gcc/g++, make, Python, pkg-config and libpng/zlib development packages.
Run `python3 studio/build-source-project.py` for preflight, and
`python3 studio/build-source-project.py --build --jobs 8` for the explicit build.
The fixed command is `make BUILD=pikayellow CURATED_DEX=1 -j8`, targeting
`pokepikayellow.gba`. Compilation occurs in a private temporary project copy,
with the H&S history-check marker; existing output paths are never overwritten.
The output must satisfy existing GBA size/checksum validation and exact
PIKA YELLOW/BPYE/01/revision-0 header identity. The helper refuses the wrong
native engine, tool fingerprints, output, or a supplied base-ROM input.

Evidence: actual authorized R7 source tree, actual prior event/cry source
exports have identical 204-file fingerprint. Independent Python profile,
fixed command, wrong-target refusal, header and environment checks passed
read-only; the JS exact source profile also passed and rejects a single-byte
Makefile change without restricting the unrelated map data. Synthetic hosted
tests exercise the same profile/command validation without real game data.
There is no claim yet that this helper compiled the full current game, or that
Studio can compile this target on Android or in WASM. No audio, ROM, source
archive, user save or artwork was published.
