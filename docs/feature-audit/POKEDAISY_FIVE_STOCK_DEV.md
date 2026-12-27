# Five stock PokéDaisy edited-layout candidates

Existing local Export → PokéDaisy now accepts the same bounded fixed-table
edits on the exact clean LeafGreen US 1.1, Ruby US 1.1 and Sapphire US 1.2
profiles as earlier FireRed US 1.0 and Emerald US 1.0. The original SHA256,
CRC32, code, revision and size are authenticated; final bytes are checked
against the original. New profiles were inspected from the owner's exact
private inputs, not from another ROM or header inference.

LeafGreen's original five header pointers select the 11-byte species names,
13-byte move names, 28-byte species records, 12-byte battle records and
44-byte item records. Ruby/Sapphire lack this header table; their respective
reviewed native code literals identify the same fixed record geometry. Two
exact code references per table are checked, including the independently
reviewed item table references at 0xA9910 and 0xA9B44. The three new profiles
restrict item edits to originals with matching native ID. Ruby and Sapphire
have 349 records, rather than LeafGreen's 375; reserved dummy rows are not
writable. Both retain the companion's built-in storage layout (no fabricated
pokemonStoragePtr); LeafGreen shares the reviewed FRLG pointer.

Only previously supported fixed fields, including validated vanilla-form
evolutions, are accepted. Relocation, expanded tables, code, scripts, maps,
unknown original hashes, unavailable item slots and an unrepresentable
first evolution probe refuse export. The ZIP contains metadata only; no
ROM bytes, saves, original names, assets or code.

This is a candidate metadata export, not a claim that the edited game has
passed actual PokéDaisy Android party/bag/dex/battle/native gameplay acceptance.
