#!/bin/sh
# Build the matching map, asset compression and dependency/preprocessor tools for the exact reviewed EE source.
# This is an experimental local helper overlay, not the full production toolchain.
# Usage: build-expansion-helpers.sh <pristine source checkout> <WASI SDK 25.0> <output dir>
set -eu
PIN=79dd436920845ebc145577649de624f65298c209
SRC=$(cd "$1" && pwd)
SDK=$(cd "$2" && pwd)
mkdir -p "$3"; OUT=$(cd "$3" && pwd)
[ "$(git -C "$SRC" rev-parse HEAD)" = "$PIN" ]
[ -z "$(git -C "$SRC" status --porcelain --untracked-files=all -- tools/preproc tools/scaninc tools/mapjson tools/trainerproc tools/compresSmol tools/mid2agb include/constants/characters.h include/config/battle.h include/config/general.h)" ]
"$SDK/bin/clang++" --version | grep -q '19.1.5-wasi-sdk'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/tools"
cp -r "$SRC/tools/preproc" "$SRC/tools/scaninc" "$SRC/tools/mapjson" "$SRC/tools/trainerproc" "$SRC/tools/compresSmol" "$T/tools"
mkdir -p "$T/include/constants"
cp "$SRC/include/constants/characters.h" "$T/include/constants/"
# Use the same fail-fast exception approach as the existing WASI helper build:
# the SDK lacks an exception unwinder. The three reviewed sites are transformed
# on source copies; any source drift in those sites is a hard error.
python3 - "$T/tools/preproc" <<'PY'
import pathlib,re,sys
p=pathlib.Path(sys.argv[1])
for name in ['asm_file.cpp','c_file.cpp']:
 f=p/name;s=f.read_text()
 s,n=re.subn(r'\btry\s*\{(\s*m_pos \+= stringParser\.ParseString\(m_pos, s, length\);\s*)\}\s*catch\s*\(std::runtime_error& e\)\s*\{\s*RaiseError\(e\.what\(\)\);\s*\}',r'{\1}',s)
 assert n==1,name
 f.write_text(s)
f=p/'string_parser.cpp';s=f.read_text()
assert s.count('throw std::runtime_error(buffer);')==1
s=s.replace('throw std::runtime_error(buffer);','std::fprintf(stderr, "%s\\n", buffer); std::exit(1);')
f.write_text('#include <cstdlib>\n'+s)
PY
for tool in preproc scaninc mapjson; do
  "$SDK/bin/clang++" -std=c++17 -O2 -fno-exceptions -Wno-switch "$T/tools/$tool/"*.cpp -o "$OUT/$tool.wasm"
done
"$SDK/bin/clang" -std=gnu17 -O2 "$T/tools/trainerproc/main.c" -o "$OUT/trainerproc.wasm"
SMOL="$T/tools/compresSmol"
# WASI SDK is single-threaded. The pinned native targets do not compile or
# reference FileDispatcher; only its unused header declares std::mutex.
# Remove exactly the two unused includes on source copies, not compression code.
python3 - "$SMOL" <<'PYSMOL'
import pathlib,sys
p=pathlib.Path(sys.argv[1])
for name in ('compresSmol.cpp','compressAlgo.h'):
 f=p/name;s=f.read_text();needle='#include "fileDispatcher.h"'
 assert s.count(needle)==1 and 'FileDispatcher' not in s
 f.write_text(s.replace(needle,''))
PYSMOL
# Build the two distinct upstream Makefile targets, not both main() files together.
"$SDK/bin/clang++" -std=c++17 -O2 -fno-exceptions "$SMOL/compresSmol.cpp" "$SMOL/compressAlgo.cpp" "$SMOL/tANS.cpp" -o "$OUT/compresSmol.wasm"
"$SDK/bin/clang++" -std=c++17 -O2 -fno-exceptions "$SMOL/mainTiles.cpp" "$SMOL/compressSmolTiles.cpp" "$SMOL/tANS.cpp" "$SMOL/compressAlgo.cpp" -o "$OUT/compresSmolTilemap.wasm"
# Exact native MIDI converter also uses symbolic voicegroup labels and the
# two reviewed project configuration headers. Compile from the pinned tree.
MID="$SRC/tools/mid2agb"
"$SDK/bin/clang++" -std=c++11 -O2 -fno-exceptions "$MID/agb.cpp" "$MID/error.cpp" "$MID/main.cpp" "$MID/midi.cpp" "$MID/tables.cpp" -o "$OUT/mid2agb.wasm"
python3 - "$SRC" "$OUT" <<'PY'
import os,pathlib,sys,json,hashlib
src,out=map(pathlib.Path,sys.argv[1:]);tools={}
for tool in ('preproc','scaninc','mapjson','trainerproc','compresSmol','compresSmolTilemap','mid2agb'):
 root=src/'tools'/('compresSmol' if tool=='compresSmolTilemap' else tool)
 h=hashlib.sha256()
 for p in sorted(p for p in root.rglob('*') if p.is_file() and p.suffix in ('.c','.cpp','.h','.hpp','.inc','.def')):
  h.update(p.relative_to(root).as_posix().encode()+b'\0'+p.read_bytes()+b'\0')
 tools[tool]={'expansion-1.17.2':h.hexdigest()[:16]}
(out/'exact-tools.json').write_text(json.dumps({'sourceCommit':'79dd436920845ebc145577649de624f65298c209','tools':tools,'wasmSHA256':{tool:hashlib.sha256((out/(tool+'.wasm')).read_bytes()).hexdigest() for tool in tools}},indent=2)+'\n')
PY
