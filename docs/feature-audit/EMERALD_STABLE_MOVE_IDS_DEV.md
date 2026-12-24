# Emerald Expansion: stable custom move IDs (developer audit)

This audit is a prerequisite, not a finished custom move allocator or an app feature.
Run it on the same exact Emerald Expansion runtime used by native ordered move effects:

```sh
node scripts/audit-emerald-move-id-boundaries.mjs /path/to/pokeemerald-expansion
node --test tests/emerald-move-id-boundaries.test.js
```

The script inventories use sites in C, header and assembly source under `src`, `include` and `data`. It flags new and missing consumers, changed boundary statements and changed surrounding context in the reviewed files. The move data table is intentionally checked by declaration, so otherwise supported table entries may be edited. This is a source-level regression fence for enumerated boundary symbols only, not an exhaustive C semantic analysis, compatibility proof, or permission to overwrite an unknown ROM.

Do not insert ordinary moves before the existing Z/Max ranges: that shifts existing IDs. A stable range after the last Max Move deserves a focused source proof before any UI exposes it. There are several different contracts under the existing count names:

- **Ordinary-move recognition:** battle narration currently substitutes a type label for out-of-range move names. Review all three display sites, plus the selectors, random move filters, outbreak validation and contest metadata.
- **Stock counts and sentinels:** leave Z/Max classifiers and wild-move-list end markers unambiguous. Review debug and learnable-move sentinels separately instead of globally replacing `MOVES_COUNT`.
- **Storage and linkage:** keep the MoveInfo table and move-ID storage wide enough. Check any external editor consuming the ROM metadata; it assumes a contiguous ordinary range.
- **Explicit gameplay proof:** first assign a distinct appended ID to a donor-based move in an exact pin source project (without changing donor). Teach it through a supported, sorted level-up learnset; demonstrate its name in Pokémon summary and real battle, retained donor animation, correct damage and unchanged stock/Z/Max IDs. Save in game, cold restart and use Continue; the learned ID must still be present and usable. Fail closed until this proof passes.

No binary patches, game assets, save files or ROMs are needed for this audit.
