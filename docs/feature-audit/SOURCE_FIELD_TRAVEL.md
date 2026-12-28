# Source-project field travel controls

Baseline: PokéBacon Studio 4.79.1, commit 47794b3630932dbc5dd5dc8e63a4629f4df32999, tree 2e6244c969015103cf92b77700144f21aea5c08e.

Two opt-in controls in the existing searchable Source Features > World & travel group:
- Ride bicycles indoors (override map setting): change only the stock shared biking map predicate for MAP_TYPE_INDOOR. The same predicate is called by native bike item use and initial avatar transition. Other maps retain their cycling permission. Native bike ownership, rail, terrain, water and movement checks are not edited. This is a global override rather than replacing the existing per-map permission editor.
- Use Fly before its Gym badge: remove only FIELD_MOVE_FLY from the native badge guard in the party field-move callback. Existing party/move selection, map eligibility, native Fly destination logic and all other field-move badges stay unchanged. It does not award or modify story flags.

Known stock implementation only, reviewed FireRed and Emerald source components. Complete function body fingerprints verify relevant callers and guards. Restoring the option reverses the precise source expression and preserves line endings; unrelated functions are untouched. Unsupported or altered implementations refuse the changes. Existing running controls and compiled HM tools are not replaced.

Validation:
- Exact source fixture blob IDs recorded in tests and mobile test utility, which require user-supplied/public non-music C files. No source archives, game ROMs or asset data are shipped.
- 12 focused tests passed (including pinned native source, independent options, wrong type, altered caller, reverse changes and LF/CRLF).
- Actual mobile browser for both exact stock sets: search, edit, 412x915 -> 915x412 -> 412x915, cold project reopen, exported ZIP readback and reimport; only overworld.c and party_menu.c changed, other available feature settings unchanged.
- 2091 deployed fingerprints and Android identity/version parity gate passed.
- No full native game rebuild or gameplay claim. These are verified source transformations; altered source implementations and compiled ROMs are not enabled by these controls.
