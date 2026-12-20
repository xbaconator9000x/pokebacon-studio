# Battle authoring compatibility

Scope: the GBA battle editor only. A supported move table does not establish support for a new battle effect or animation hook. Read the source ROM first; the corresponding controls appear only when the opened source meets their checks.

| Game or build | Move templates and writable settings | Recharge and recoil presets | Custom ability rules |
| --- | --- | --- | --- |
| Stock English FireRed 1.0 | Classic move settings and behaviour | Exact ROM export and fresh mGBA battle | Portable design recipes, not a native custom install |
| Stock English Emerald | Classic move settings and behaviour | Exact ROM export and mGBA battle (Scratch) verified | Portable design recipes, not a native custom install |
| Heart & Soul 2.0.6 | Type, power, accuracy and PP; also physical/special and contact for damaging moves on the exact 2.0.6 source. Classic style still uses the move type. | No reviewed native preset | Portable design recipes, not a native custom install |
| Stock English LeafGreen 1.0 | Classic move settings and behaviour | Exact ROM export verified against a byte-identical source build | Portable design recipes, not a native custom install |
| Stock English Ruby and Sapphire 1.0 | Classic move fields and templates, wired to separately verified native tables | Both exact ROM exports verified against byte-identical source builds | Portable design recipes, not a native custom install |
| Shattered | Only fields recognised by that game's adapter | No reviewed native preset | The exact existing guarded profile can install supported rule combinations only |
| Tested Jessie & James English 1.1 and Unbound 2.1.1.1 | Writable move table not recognised; no writes | Not available | Portable design recipes, not a native custom install |

Ordered move **When / If / Then** plans are project-only. Exporting an ability recipe carries editable conditions and actions, not native assignment IDs or bindings. Ability recipe transfer was exercised with FireRed, LeafGreen, Emerald and Heart & Soul profile fixtures; this does not establish game execution.

LeafGreen proof: build the pinned [pret/pokefirered source](https://github.com/pret/pokefirered/tree/ce6406d8c2eaf46d543c8a2606de0c3cb1951982) with its original compiler using `make compare_leafgreen`. It must match the upstream LeafGreen checksum. Run the private exact-file regression with `PB_STOCK_LEAFGREEN_ROM`. This checks both native exports and rejects zero-power presets. It is not a LeafGreen battle replay. Ruby and Sapphire use pinned [pret/pokeruby source](https://github.com/pret/pokeruby/tree/5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f), with `make compare_ruby` and `make compare_sapphire`. The exact-byte private regressions use `PB_STOCK_RUBY_ROM` and `PB_STOCK_SAPPHIRE_ROM`. These stock source hashes gate the native move table; modified Ruby/Sapphire headers cannot inherit it.

Stock English FireRed, LeafGreen, Ruby, Sapphire and Emerald support Scratch impact strength and the reviewed Scratch → Thunderbolt visual alias. These exact source adapters check both script pointers before writing, plus the expected shake command when changing the shake. The move name, power and other battle mechanics remain unchanged. See the exact-ROM animation tests for byte-delta verification. A general battle-animation timeline or arbitrary native scripts are not implemented.
