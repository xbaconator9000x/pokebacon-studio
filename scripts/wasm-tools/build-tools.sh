#!/bin/sh
# Builds a decomp project's helper tools as WebAssembly (WASI):
# preproc, scaninc, gbagfx, gbafix, mapjson, jsonproc, mid2agb, aif2pcm, ramscrgen.
# Usage: scripts/wasm-tools/build-tools.sh /path/to/decomp /path/to/libpng-src /path/to/zlib-src
# Needs clang, wasm-ld and the Ubuntu wasi-libc and libc++ wasm32 packages.
# Changes to upstream code, all made on copies:
#  - C++ exceptions are unavailable in this libc++ build. preproc and jsonproc
#    lose their one try/catch each (errors still stop the tool), nlohmann/inja are
#    built with JSON_NOEXCEPTION / INJA_NOEXCEPTION, and a throw aborts.
#  - libc++ here has no file streams; wasi_fstream.h supplies ifstream/ofstream.
#  - libpng is built without setjmp, so gbagfx's setjmp error checks are removed;
#    a libpng error aborts instead of printing gbagfx's message.
#  - gbafix's #pragma pack(1) is moved below the system headers.
set -e
SRC="$1"; PNG="$2"; Z="$3"; OUT="$(cd "$(dirname "$0")" && pwd)"
W="--target=wasm32-wasi --sysroot=/usr -O2 -Wno-everything"
CC="${CLANG:-clang}"; CXXC="${CLANGXX:-clang++}"  # the wasm32 libc++ packages match clang 18
T=$(mktemp -d); cp -r "$SRC/tools" "$T/tools"; mkdir -p "$T/gflib"; cp "$SRC/gflib/characters.h" "$T/gflib/"
cd "$T"
$CC $W -c "$OUT/cxa-stubs.c" -o stubs.o
CXX="$CXXC $W -std=c++17 -fno-exceptions -include $OUT/wasi_fstream.h"
python3 - <<'P'
import re
p='tools/preproc/string_parser.cpp';s=open(p).read()
open(p,'w').write('#include <cstdlib>\n#include <cstdio>\n'+s.replace('throw std::runtime_error(buffer);','fprintf(stderr, "error: %s\\n", buffer); exit(1);'))
for f in ['tools/preproc/asm_file.cpp','tools/preproc/c_file.cpp']:
    s=open(f).read();open(f,'w').write(re.sub(r'try\s*\{\s*(m_pos \+= stringParser\.ParseString\(m_pos, s, length\);)\s*\}\s*catch \(std::runtime_error& e\)\s*\{\s*RaiseError\(e\.what\(\)\);\s*\}',r'\1',s))
p='tools/jsonproc/jsonproc.cpp';s=open(p).read()
open(p,'w').write(re.sub(r'try\s*\{\s*(env\.write_with_json_file\(templateFilepath, jsonfilepath, outputFilepath\);)\s*\}\s*catch \(const std::exception& e\)\s*\{[^}]*\}',r'\1',s))
p='tools/gbafix/gbafix.c';s=open(p).read()
open(p,'w').write(s.replace('#pragma pack(1)\n','',1).replace('#include "elf.h"','#pragma pack(1)\n#include "elf.h"',1))
p='tools/gbagfx/convert_png.c';s=open(p).read().replace('#include <setjmp.h>','')
open(p,'w').write(re.sub(r'if \(setjmp\(png_jmpbuf\(png_ptr\)\)\)\s*\n\s*FATAL_ERROR\([^;]*;','',s))
P
$CXX -o "$OUT/preproc.wasm" tools/preproc/*.cpp stubs.o -lc++abi
$CXX -Itools/mapjson -o "$OUT/mapjson.wasm" tools/mapjson/*.cpp stubs.o -lc++abi
$CXX -DJSON_NOEXCEPTION -DINJA_NOEXCEPTION -Itools/jsonproc -o "$OUT/jsonproc.wasm" tools/jsonproc/*.cpp stubs.o -lc++abi
$CXX -o "$OUT/scaninc.wasm" tools/scaninc/*.cpp stubs.o -lc++abi
$CXX -o "$OUT/mid2agb.wasm" tools/mid2agb/*.cpp stubs.o -lc++abi
$CXX -o "$OUT/ramscrgen.wasm" tools/ramscrgen/*.cpp stubs.o -lc++abi
$CC $W -o "$OUT/aif2pcm.wasm" tools/aif2pcm/*.c
$CC $W -o "$OUT/gbafix.wasm" tools/gbafix/*.c
mkdir -p png; grep -v "PNG_SETJMP_SUPPORTED\|SIMPLIFIED" "$PNG/scripts/pnglibconf.h.prebuilt" > png/pnglibconf.h
for f in adler32 compress crc32 deflate infback inffast inflate inftrees trees uncompr zutil; do $CC $W -c "$Z/$f.c" -o png/z_$f.o; done
for f in png pngerror pngget pngmem pngpread pngread pngrio pngrtran pngrutil pngset pngtrans pngwio pngwrite pngwtran pngwutil; do $CC $W -DPNG_ARM_NEON_OPT=0 -Ipng -I"$Z" -I"$PNG" -c "$PNG/$f.c" -o png/p_$f.o; done
$CC $W -Ipng -I"$PNG" -I"$Z" -o "$OUT/gbagfx.wasm" tools/gbagfx/*.c png/*.o
echo "built tools in $OUT"
