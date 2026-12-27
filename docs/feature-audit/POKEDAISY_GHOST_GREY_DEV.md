# Ghost Grey 1.0.5 local PokéDaisy kit candidate

The existing kit export now accepts one exact independently reviewed hack
original in addition to the five reviewed stock revisions. Ghost Grey
1.0.5 (32 MiB, SHA256
`2acb9cfc6e31400a6fe254cb2f0f061e9e997849a647c39a77cd0e897b2e965c`)
must be the original input. Game code BPRE alone never grants this profile.

The owner's exact ROM authenticates five table owners. Its native expanded
move table has 487 records, and the native species and move type tables
include Fairy ID23. The 412 species records and original 375 item slots retain
their original widths; dummy item slots are not writable. Only the previously
supported field-level edits may pass. The exact reviewed Ghost Grey v5 kit
config, names and map metadata are preserved, including the relocated move and
ability names, native RAM addresses, map sections, mixed case and Fairy. The
original v5 config/names/map sections were parsed and independently compared
for equality with the unedited candidate. No user-authored guide, game assets,
or game bytes are embedded. Inherited stock guide content is disabled.

The native first evolution is species 1 to 2 at Lv17, with 166 active records
across 159 source species. The kit recalculates the final first-link probe
rather than relying on stock Lv16. Changed native base stats/type, expanded
move slot486, native item price and Lv18 first evolution were tested on the
exact donor. The exporter rejects changed owners, unverified extra IDs/types,
arbitrary code changes or changed original identity.

The resulting kit is still a candidate for native companion acceptance. It
does not fix PokéDaisy's own TM compatibility validation, nor prove party,
battle, Dex or map functionality in the Android app. No claim of arbitrary
Ghost Grey revisions, unrelated hacks or relocated edits is made.
