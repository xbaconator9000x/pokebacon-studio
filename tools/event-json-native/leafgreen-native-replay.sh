#!/usr/bin/env bash
# Private owner-provided ROM and mGBA only; no downloaded content.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${PB_STOCK_LG_ROM:?Exact US LeafGreen rev1 ROM required}"
: "${PB_COMPILED_LG_ROM:?Actual mobile browser-produced ROM required}"
: "${PB_CORE:?mGBA libretro core required}"
: "${PB_OUT:?Private QA output directory required}"
export PB_CORE PB_OUT PB_ROM="$PB_STOCK_LG_ROM" PB_ROM_SHA=2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825
unset PB_FLASH
driver=tools/event-json-native/native-ui-driver.py
python -u "$driver" <<'STOCK'
start=8 idle=300 a=8 idle=200
hand 180
hand 500
right=32 idle=20 up=48 idle=100
right=48 idle=10 up=48 idle=100
b=8 idle=16 down=80 idle=16 left=64 idle=16
start=8 idle=60
down=1 idle=12 down=1 idle=12 a=1 idle=80
idle=100
a=1 idle=400
hand 10
shot stock-saved
flash base-before.private.sav
quit
STOCK
export PB_ROM="$PB_COMPILED_LG_ROM" PB_ROM_SHA="${PB_COMPILED_SHA:?SHA256 printed by browser QA required}" PB_FLASH="$PB_OUT/base-before.private.sav"
python -u "$driver" <<'EVENT'
start=8 idle=300 a=8 idle=200
up=1 idle=15 a=1 idle=160
up=1 idle=12 a=1 idle=200
shot event-choice
down=1 idle=15 a=1 idle=120
shot event-no
a=1 idle=40 a=1 idle=180
shot event-retry
a=1 idle=160
shot event-yes
a=1 idle=60 a=1 idle=180
shot event-repeat
a=1 idle=60 start=1 idle=80
down=1 idle=12 down=1 idle=12 a=1 idle=180 a=1 idle=400
hand 10
idle=1500
hand 4
shot native-saved
flash completed-final.private.sav
quit
EVENT
export PB_FLASH="$PB_OUT/completed-final.private.sav"
python -u "$driver" <<'COLD'
start=8 idle=300 a=8 idle=200
shot cold-continue
a=1 idle=200
shot cold-bedroom
a=1 idle=200
shot cold-repeat
flash cold-final.private.sav
quit
COLD
python tools/event-json-native/verify-leafgreen-save.py "$PB_OUT/base-before.private.sav" "$PB_OUT/completed-final.private.sav" "$PB_OUT/cold-final.private.sav" "${PB_QUEST_TOKEN:?Actual browser ROM helper owner token required}"
