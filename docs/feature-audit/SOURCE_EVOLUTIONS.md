# Reviewed stock source evolution rules (draft)

Engine & source → Pokémon & artwork → Evolution rules is a dedicated
searchable editor, not another giant engine settings menu. It reads the
386 stock species and their actual evolution table; ordinary supported
species can have zero to five rules. Add/remove rows, choose a destination
Pokémon and supported method, set the level or select an appropriate
existing stone/held trade item, and restore the imported row. Every
accepted change goes through the normal project history and verified
source export. Duplicate ambiguous conditions, self-evolutions and
evolution cycles are refused. No change to the actual engine callback or
unrelated Pokémon rows, and no fabricated support for expansion hacks.

Reviewed FireRed and Emerald only: exact relevant evolution function
and species/method/item constants, all-or-nothing table syntax review.
Complex native stat/personality/Beauty and Nincada rules are read-only
as a species row; the disabled FireRed day/night friendship methods are
also preserved and not offered as additional rules. Stock National Dex
restrictions remain. Source features that modify the evolution engine or
constants fail closed when combined; no silent overwriting. Direct
item-use choices are the stock evolution stones, trade-held choices the
existing six native trade evolution items. More advanced custom rule
work and item-use engine behavior are not claimed.

Actual source ZIP import/export/reimport and rewritten table compilation
against the exact reviewed header definitions pass, including add/remove,
level/trade choice, unchanged other rows, CRLF, invalid level/conditions,
cycle, special row refusal and stale source. Hosted actual mobile
edit/add/remove/rotate/cold reopen/export/reimport has been added and
is pending. No full GBA build, gameplay or released package claim.

Public exact source pins recorded in `scripts/fetch-reviewed-gameplay-qa.mjs`.
