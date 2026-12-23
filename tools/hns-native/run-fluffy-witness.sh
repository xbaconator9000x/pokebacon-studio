#!/usr/bin/env bash
# This creates a disposable local build, never edits the supplied checkout.
set -euo pipefail
[[ $# == 1 ]] || { echo 'Usage: bash tools/hns-native/run-fluffy-witness.sh /path/to/local/HNS-source' >&2; exit 2; }
pin=167aa6d537b109bb229c231ddce4616974c4da71
src=$(realpath "$1"); here=$(cd -- "$(dirname -- "$0")" && pwd)
[[ "$(git -C "$src" rev-parse HEAD)" == "$pin" ]] || { echo 'Unreviewed H&S source revision' >&2; exit 2; }
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
git clone --quiet --no-hardlinks --no-checkout -- "$src" "$work/hns"
git -C "$work/hns" checkout --quiet --detach "$pin"
cd "$work/hns"
cp "$here/fluffy-witness.c" test/battle/ability/pb_hns_witness.c
# Upstream native test harness includes fake_rtc before global.h; the
# inline H&S RTC helper requires the complete SaveBlock3 declaration.
# Fix only the disposable test runner's include order, not runtime code.
python3 - <<'PY'
from pathlib import Path
p=Path('test/test_runner.c')
s=p.read_text()
a='#include "fake_rtc.h"\n#include "global.h"'
if s.count(a)!=1:raise SystemExit('Unexpected H&S test harness include order')
p.write_text(s.replace(a,'#include "global.h"\n#include "fake_rtc.h"'))
PY
node "$here/compile-witness.mjs" "$work/hns" "$work/candidate-battle-util.c"
tests='test/test_runner.c test/test_runner_args.c test/test_runner_battle.c test/test_test_runner.c test/battle/ability/pb_hns_witness.c'
run() {
    make -j"${PB_HNS_JOBS:-8}" BUILD=hns TEST=1 TESTS='PB HNS incoming*' TEST_SRCS_IN="$tests" check > "$work/$1.log" 2>&1 || { tail -n 70 "$work/$1.log" >&2; return 1; }
    python3 - "$work/$1.log" <<'PY'
import re,sys
from pathlib import Path
s=re.sub(r'\x1b\[[0-9;]*m','',Path(sys.argv[1]).read_text())
expected={f'{t} {c}' for t in ('fire','water','ice','electric','ground') for c in ('contact','noncontact')}
seen=re.findall(r'^\[\d+\] PB HNS incoming (.+): PASS$',s,re.M)
if len(seen)!=10 or set(seen)!=expected or not re.search(r'Tests PASSED:\s+10\b',s) or not re.search(r'Tests TOTAL:\s+10\b',s):
    print(s[-8000:],file=sys.stderr)
    raise SystemExit('Native battle witness missing an exact passing cell')
print('\n'.join([f'PASS {x}' for x in sorted(seen)]))
PY
}
run baseline
cp "$work/candidate-battle-util.c" src/battle_util.c
sed -i 's/^#define PB_HNS_CANDIDATE 0$/#define PB_HNS_CANDIDATE 1/' test/battle/ability/pb_hns_witness.c
run candidate
echo 'PASS_HNS_NATIVE_DAMAGE_WITNESS baseline=10 candidate=10 source_pin=167aa6d53'
