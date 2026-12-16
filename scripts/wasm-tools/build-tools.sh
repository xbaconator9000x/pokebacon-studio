#!/bin/sh
# Builds a decomp project's helper tools (everything under tools/ with C or C++ source) as
# WebAssembly (WASI) into OUTDIR (default: this folder).
# Usage: scripts/wasm-tools/build-tools.sh /path/to/decomp /path/to/libpng-src /path/to/zlib-src [OUTDIR]
# Needs clang 18, wasm-ld and the Ubuntu wasi-libc and libc++ wasm32 packages
# (set CLANG / CLANGXX to pick the compiler).
# Changes made on copies, because this libc++ build has no exceptions or file streams:
#  - try/catch blocks are dropped and `throw x;` becomes a call that prints the message and
#    exits with status 1, so an error still stops the tool with its message;
#  - nlohmann/json and inja use their own *_NOEXCEPTION switches;
#  - wasi_fstream.h supplies std::ifstream / std::ofstream;
#  - libpng is built without setjmp, so `setjmp(png_jmpbuf(...))` checks are always false and a
#    libpng error aborts;
#  - a `#pragma pack(1)` placed before the system headers is moved after them.
set -e
SRC="$1"; PNG="$2"; Z="$3"; HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${4:-$HERE}"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
W="--target=wasm32-wasi --sysroot=/usr -O2 -Wno-everything"
CC="${CLANG:-clang}"; CXXC="${CLANGXX:-clang++}"  # the wasm32 libc++ packages match clang 18
T=$(mktemp -d); mkdir -p "$T/p/tools"; cp -r "$SRC/tools/." "$T/p/tools/"
cd "$T/p"
python3 - "$SRC" <<'P'
import os,re,sys,shutil
src=sys.argv[1]
def drop_catch(s):
    out=[];i=0
    while True:
        m=re.search(r'\bcatch\s*\(',s[i:])
        if not m: out.append(s[i:]);break
        a=i+m.start();out.append(s[i:a])
        j=s.index('(',a);d=0
        while True:
            if s[j]=='(':d+=1
            elif s[j]==')':
                d-=1
                if d==0:break
            j+=1
        j=s.index('{',j);d=0
        while True:
            if s[j]=='{':d+=1
            elif s[j]=='}':
                d-=1
                if d==0:break
            j+=1
        i=j+1
    return ''.join(out)
for r,ds,fs in os.walk('tools'):
    for f in fs:
        p=os.path.join(r,f)
        if not f.endswith(('.c','.cpp','.h','.hpp')):continue
        s=open(p,encoding='utf-8',errors='surrogateescape').read();o=s
        # relative includes outside tools/ (preproc's characters.h): copy them in
        for inc in re.findall(r'#include\s+"((?:\.\./)+[^"]+)"',s):
            t=os.path.normpath(os.path.join(r,inc))
            if not t.startswith('tools') and not os.path.exists(t):
                os.makedirs(os.path.dirname(t) or '.',exist_ok=True);shutil.copy(os.path.join(src,t),t)
        if f.endswith(('.cpp','.hpp','.h')) and not re.search(r'json\.hpp|inja',f) and re.search(r'\btry\b|\bthrow\b',s):
            s=drop_catch(s)
            s=re.sub(r'\btry\s*\{','{',s)
            s=re.sub(r'\bthrow\s+([^;]+);',r'wasm_fail(\1);',s)
        s=re.sub(r'setjmp\s*\(\s*png_jmpbuf\s*\(\s*\w+\s*\)\s*\)','0',s)
        if 'png' in s: s=re.sub(r'#include\s*<setjmp\.h>\s*\n','',s)
        if '#pragma pack(1)' in s:
            k=s.index('#pragma pack(1)');incs=[m.end() for m in re.finditer(r'#include\s*<[^>]+>\s*\n',s)]
            if incs and incs[-1]>k: s=s.replace('#pragma pack(1)\n','',1);last=[m.end() for m in re.finditer(r'#include\s*<[^>]+>\s*\n',s)][-1];s=s[:last]+'#pragma pack(1)\n'+s[last:]
        if s!=o: open(p,'w',encoding='utf-8',errors='surrogateescape').write(s)
P
$CC $W -c "$HERE/cxa-stubs.c" -o stubs.o
mkdir -p png; grep -v "PNG_SETJMP_SUPPORTED\|SIMPLIFIED" "$PNG/scripts/pnglibconf.h.prebuilt" > png/pnglibconf.h
for f in adler32 compress crc32 deflate infback inffast inflate inftrees trees uncompr zutil; do $CC $W -c "$Z/$f.c" -o png/z_$f.o; done
for f in png pngerror pngget pngmem pngpread pngread pngrio pngrtran pngrutil pngset pngtrans pngwio pngwrite pngwtran pngwutil; do $CC $W -DPNG_ARM_NEON_OPT=0 -Ipng -I"$Z" -I"$PNG" -c "$PNG/$f.c" -o png/p_$f.o; done
built=""
for d in tools/*/; do
  t=$(basename "$d"); cpp=$(ls "$d"*.cpp 2>/dev/null || true); c=$(ls "$d"*.c 2>/dev/null || true)
  [ -n "$cpp$c" ] || continue
  extra=""; grep -lq "png.h" "$d"*.c "$d"*.cpp "$d"*.h 2>/dev/null && extra="-Ipng -I$PNG -I$Z png/*.o"
  if [ -n "$cpp" ]; then
    $CXXC $W -std=c++17 -fno-exceptions -DJSON_NOEXCEPTION -DINJA_NOEXCEPTION -include "$HERE/wasi_fstream.h" -I"$d" -o "$OUT/$t.wasm" $cpp $c stubs.o $extra -lc++abi || { echo "skipped $t (does not build for WebAssembly)"; continue; }
  else
    $CC $W -I"$d" -o "$OUT/$t.wasm" $c $extra || { echo "skipped $t (does not build for WebAssembly)"; continue; }
  fi
  built="$built $t"
done
rm -rf "$T"
echo "built:$built"
