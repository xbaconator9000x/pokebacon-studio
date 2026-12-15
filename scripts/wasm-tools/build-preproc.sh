#!/bin/sh
# Builds a decomp project's tools/preproc as WebAssembly (WASI).
# Usage: scripts/wasm-tools/build-preproc.sh /path/to/decomp
# Needs clang, wasm-ld and the Ubuntu wasi-libc and libc++ wasm32 packages.
# The only source change: preproc's one exception (a string parse error) prints
# and exits instead of throwing, because this libc++ build has no exceptions.
set -e
SRC="$1/tools/preproc"; OUT="$(cd "$(dirname "$0")" && pwd)"
TMP=$(mktemp -d); mkdir -p "$TMP/tools/pp" "$TMP/gflib"
cp "$SRC"/*.cpp "$SRC"/*.h "$TMP/tools/pp/"; cp "$1/gflib/characters.h" "$TMP/gflib/"
cd "$TMP/tools/pp"
python3 - <<'P'
import re
for f in ['asm_file.cpp','c_file.cpp']:
    s=open(f).read()
    s=re.sub(r'try\s*\{\s*(m_pos \+= stringParser\.ParseString\(m_pos, s, length\);)\s*\}\s*catch \(std::runtime_error& e\)\s*\{\s*RaiseError\(e\.what\(\)\);\s*\}',r'\1',s)
    open(f,'w').write(s)
s=open('string_parser.cpp').read()
s='#include <cstdlib>\n#include <cstdio>\n'+s.replace('throw std::runtime_error(buffer);','fprintf(stderr, "error: %s\\n", buffer); exit(1);')
open('string_parser.cpp','w').write(s)
P
clang --target=wasm32-wasi --sysroot=/usr -O2 -c "$OUT/cxa-stubs.c" -o stubs.o
clang++ --target=wasm32-wasi --sysroot=/usr -O2 -fno-exceptions -std=c++17 -Wno-switch -o "$OUT/preproc.wasm" *.cpp stubs.o -lc++abi
echo "built $OUT/preproc.wasm"
