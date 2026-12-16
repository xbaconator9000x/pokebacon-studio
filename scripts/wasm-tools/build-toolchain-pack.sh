#!/bin/sh
# Builds the in-browser decomp toolchain pack into OUT (default dist/decomp-build/toolchain).
# Contents: WebAssembly cc1, as, ld and objcopy (npm romdev-platform-gba, GCC 14.2 /
# binutils 2.42 / newlib 4.4.0) with their loaders switched to Web Worker mode, its C
# library headers and v4T archives, and the decomp helper tools built by build-tools.sh
# from the public Heart & Soul source (pokeemerald-expansion based).
# Needs: node/npm, git, python3, clang + wasm-ld and the wasi-libc / libc++ wasm32 packages.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/../.."
OUT="${1:-$ROOT/dist/decomp-build/toolchain}"
ROMDEV=0.14.1
HNS_COMMIT=751823a
TMP=$(mktemp -d)
mkdir -p "$OUT"
( cd "$TMP" && npm init -y >/dev/null && npm i --no-audit --no-fund romdev-platform-gba@$ROMDEV >/dev/null )
W="$TMP/node_modules/romdev-platform-gba"
for g in cc1-arm arm-none-eabi-as arm-none-eabi-ld arm-none-eabi-objcopy; do
  cp "$W/wasm/$g.wasm" "$OUT/"
  sed 's/var ENVIRONMENT_IS_WORKER=false;var ENVIRONMENT_IS_NODE=true;/var ENVIRONMENT_IS_WORKER=true;var ENVIRONMENT_IS_NODE=false;/' "$W/wasm/$g.mjs" > "$OUT/$g.mjs"
  grep -q 'ENVIRONMENT_IS_NODE=false' "$OUT/$g.mjs"
done
rm -rf "$OUT/sysinclude" "$OUT/lib"; cp -r "$W/share/gba/lib/libgba/sysinclude" "$OUT/sysinclude"; mkdir -p "$OUT/lib"; cp "$W/share/gba/lib/arm-archives/"*.a "$OUT/lib/"
cp "$W/README.md" "$OUT/ROMDEV-README.md"
git clone -q --filter=blob:none --no-checkout https://github.com/PokemonHnS-Development/pokemonhns "$TMP/hns"
( cd "$TMP/hns" && git sparse-checkout set --no-cone /tools /gflib/characters.h && git checkout -q $HNS_COMMIT )
git clone -q --depth 1 --branch v1.6.43 https://github.com/pnggroup/libpng "$TMP/libpng"
git clone -q --depth 1 --branch v1.3.1 https://github.com/madler/zlib "$TMP/zlib"
"$HERE/build-tools.sh" "$TMP/hns" "$TMP/libpng" "$TMP/zlib"
for t in preproc scaninc gbagfx gbafix mapjson jsonproc mid2agb aif2pcm ramscrgen; do mv "$HERE/$t.wasm" "$OUT/"; done
cat > "$OUT/NOTICE.md" <<N
# Decomp toolchain pack

Built by scripts/wasm-tools/build-toolchain-pack.sh in xbaconator9000x/pokebacon-studio.

- cc1, as, ld, objcopy, C library headers and archives: npm package romdev-platform-gba $ROMDEV
  (https://github.com/monteslu/romdev). GCC 14.2.0 and binutils 2.42 are GPL-3.0-or-later; libgcc
  has the GCC Runtime Library Exception; newlib 4.4.0 uses BSD-style licences. Source and build
  recipes: see ROMDEV-README.md and the romdev repository.
- preproc, scaninc, gbagfx, gbafix, mapjson, jsonproc, mid2agb, aif2pcm, ramscrgen: from
  https://github.com/PokemonHnS-Development/pokemonhns at $HNS_COMMIT (tools/), with the changes
  listed in scripts/wasm-tools/build-tools.sh. Licences as in that repository.
- gbagfx includes libpng 1.6.43 (libpng licence) and zlib 1.3.1 (zlib licence).
N
python3 - "$OUT" <<'P'
import os,sys,json
o=sys.argv[1]
fs=sorted(os.path.relpath(os.path.join(r,f),o) for r,d,fl in os.walk(o) for f in fl if f!='files.json')
json.dump({'version':1,'files':fs},open(os.path.join(o,'files.json'),'w'))
print(len(fs),'files')
P
rm -rf "$TMP"
