#!/usr/bin/env bash
# Run only against the exact reviewed ordinary/gift fixture ROMs, with a fictional Flash.
set -euo pipefail
: "${PB_CORE:?}" "${PB_FLASH:?}" "${PB_GIFT_ROM:?}" "${PB_ORDINARY_ROM:?}" "${PB_REPLAY_DIR:?}"
cd "$(dirname "$0")/../.."
export PB_ROM="$PB_GIFT_ROM" PB_ROM_SHA=036acd0ac1507e6631d8987663c9b7fbceb5e23a37cd25efe24a29d8d8501ba6 PB_OUT="$PB_REPLAY_DIR/gift"
test "$(sha256sum "$PB_FLASH" | cut -d' ' -f1)" = a9b272953f812ccbdf077ef72092710b6c69fd4c62471b0efbe30bc31b851096
python tools/species-native/native-scout.py new 'a=1 idle=150' 'a=1 idle=300' 'idle=300' 'right=32 idle=60' 'up=1 idle=30 a=1 idle=180' 'idle=240' 'a=1 idle=240' 'down=16 idle=60' 'start=1 idle=90' 'down=1 idle=20 a=1 idle=180' 'a=1 idle=120' 'a=1 idle=180' 'right=1 idle=120' 'right=1 idle=120' 'b=1 idle=120' 'b=1 idle=120' 'b=1 idle=120' 'down=1 idle=20 a=1 idle=180' 'a=1 idle=120' 'a=1 idle=120' 'a=1 idle=180' 'a=1 idle=180' 'a=1 idle=180' 'a=1 idle=180' 'idle=600' 'a=1 idle=180' 'idle=900' 'a=1 idle=240' 'a=1 idle=240' 'down=1 idle=20 down=1 idle=20 a=1 idle=180' 'a=1 idle=180' 'a=1 idle=180' 'idle=600' 'a=1 idle=600' 'idle=600' 'a=1 idle=180'
export PB_FLASH="$PB_OUT/native-flash.private.sav" PB_ROM="$PB_ORDINARY_ROM" PB_ROM_SHA=7514889bdc7936ddf7b4100ef41ae978895394d72de5da20d2f71f235d6e8fe8 PB_OUT="$PB_REPLAY_DIR/cold"
python tools/species-native/native-scout.py new 'a=1 idle=150' 'a=1 idle=300' 'idle=300' 'start=1 idle=100' 'down=1 idle=30 a=1 idle=180'
cmp "$PB_FLASH" "$PB_OUT/native-flash.private.sav"
echo "Flash unchanged on cold Continue; inspect gift/step9.png, gift/step26.png and cold/step4.png for species and evolution confirmation."
