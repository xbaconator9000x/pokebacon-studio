#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
tool="${ARM_PREFIX:-arm-none-eabi}"
: "${STUDIO_RS_VAR0:?required}"
: "${STUDIO_RS_VAR1:?required}"
: "${STUDIO_RS_RESULT:?required}"
"$tool-gcc" -fno-use-linker-plugin -mthumb -mcpu=arm7tdmi -Os -ffreestanding -fno-builtin -fno-unwind-tables -fno-asynchronous-unwind-tables -fomit-frame-pointer -fno-stack-protector -nostdlib -DSTUDIO_RS_VAR0="$STUDIO_RS_VAR0" -DSTUDIO_RS_VAR1="$STUDIO_RS_VAR1" -DSTUDIO_RS_RESULT="$STUDIO_RS_RESULT" -Wl,-Ttext=0 -Wl,--entry=project_quests -Wl,--gc-sections "$root/project-quests-rs.c" -o "$root/project-quests-rs.elf"
"$tool-objcopy" -O binary "$root/project-quests-rs.elf" "$root/project-quests-rs.bin"
"$tool-objdump" -d "$root/project-quests-rs.elf" > "$root/project-quests-rs.disassembly.txt"
