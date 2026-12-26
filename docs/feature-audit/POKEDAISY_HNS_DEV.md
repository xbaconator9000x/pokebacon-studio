# Heart & Soul 2.0.6 local PokéDaisy candidate

The exact reviewed owner original (32 MiB SHA256
`cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191`)
now supports a candidate kit through the existing Export entry point. This
is the actual Heart & Soul expansion base, not stock Emerald based on the
game code. The unmodified game is already supported upstream; the value
here is a candidate for a new exact file identity after bounded native edits.

Independent upstream evidence: PokéDaisy public source commit
`8f3f99cb002ebd33e432239fc3250eb89fd6ac8d`,
`gamedata/gen3/hacks/heart_and_soul.toml`, `NativeConfigsGen.kt`,
`KitNames.kt`, `KitText.kt`, `Poller.kt` and
`scripts/gen_expansion_tables.py`. The upstream config key
`heart_and_soul` and explicit kind `HEART_AND_SOUL` are accepted.
Kit names overlay the game's existing names/types rather than replace
its unrelated item/map text. The built-in runtime, Dex, map and guide
layouts are inherited unchanged. The source checkout's independent
`scripts/kit_check.py <candidate> --rom <exact final ROM>` passed with
exit 0 on the actual edited private game.

The exact header identifies 268-byte SpeciesInfo records (1,573 slots,
1,427 populated), with a 13-byte inline name at offset 44, and 68-byte
MoveInfo records (901 slots), whose names are pointers and whose type
and power are packed in a u16 at offset 10. The kit's names metadata
uses the native expansion type IDs (Fairy 19, not vanilla ID18) and
the reviewed gender/growth offsets. Existing populated species name,
base stats/types and existing move power/type may change, preserving
the packed category bits. Blank species slots are not writable. All
other bytes, including item tables, all evolution records and code,
must remain unchanged.

The native pointer-based evolution lists were checked structurally
(725 active records across 535 source species); no vanilla Lv16 probe
or fabricated evolution layout is emitted. Existing TM compatibility
and native battle behavior are not newly verified by this work.

Actual changed source bytes and identity were tested through candidate
export. Unknown original SHA, owner relocation, invalid types, changes
to packed move category, evolution owners or blank species are refused.
Outputs contain metadata only and no private ROM, names, art or guide.

Official checker acceptance is not actual Android companion gameplay;
physical party/bag/Dex/battle comparisons and arbitrary source rebuilds
remain unverified.
