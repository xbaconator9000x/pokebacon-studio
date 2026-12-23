#!/bin/sh
# Build the matching map and dependency/preprocessor tools for the exact reviewed EE source.
# This is an experimental local helper overlay, not the full production toolchain.
# Usage: build-expansion-helpers.sh <pristine source checkout> <WASI SDK 25.0> <output dir>
set -eu
PIN=79dd436920845ebc145577649de624f65298c209
SRC=$(cd "$1" && pwd)
SDK=$(cd "$2" && pwd)
mkdir -p "$3"; OUT=$(cd "$3" && pwd)
[ "$(git -C "$SRC" rev-parse HEAD)" = "$PIN" ]
[ -z "$(git -C "$SRC" status --porcelain --untracked-files=all -- tools/preproc tools/scaninc tools/mapjson tools/trainerproc include/constants/characters.h)" ]
"$SDK/bin/clang++" --version | grep -q '19.1.5-wasi-sdk'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/tools"
cp -r "$SRC/tools/preproc" "$SRC/tools/scaninc" "$SRC/tools/mapjson" "$SRC/tools/trainerproc" "$T/tools"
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
python3 - "$SRC" "$OUT" <<'PY'
import os,pathlib,sys,json,hashlib
src,out=map(pathlib.Path,sys.argv[1:]);tools={}
for tool in ('preproc','scaninc','mapjson','trainerproc'):
 root=src/'tools'/tool
 h=hashlib.sha256()
 for p in sorted(p for p in root.rglob('*') if p.is_file() and p.suffix in ('.c','.cpp','.h','.hpp','.inc','.def')):
  h.update(p.relative_to(root).as_posix().encode()+b'\0'+p.read_bytes()+b'\0')
 tools[tool]={'expansion-1.17.2':h.hexdigest()[:16]}
(out/'exact-tools.json').write_text(json.dumps({'sourceCommit':'79dd436920845ebc145577649de624f65298c209','tools':tools},indent=2)+'\n')
PY
