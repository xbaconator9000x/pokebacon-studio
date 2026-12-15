#!/bin/sh
# Prepares the in-browser cc1 benchmark: copies the WebAssembly cc1 next to the page,
# switches its loader from Node to Web Worker mode, and takes a preprocessed .i file.
# Usage: prepare.sh path/to/preprocessed.i ; then serve this folder and open index.html.
set -e
H="$(cd "$(dirname "$0")" && pwd)"; W="$H/../../../node_modules/romdev-platform-gba/wasm"
cp "$W/cc1-arm.wasm" "$H/"
sed 's/var ENVIRONMENT_IS_WORKER=false;var ENVIRONMENT_IS_NODE=true;/var ENVIRONMENT_IS_WORKER=true;var ENVIRONMENT_IS_NODE=false;/' "$W/cc1-arm.mjs" > "$H/cc1-arm.mjs"
cp "$1" "$H/input.i"
