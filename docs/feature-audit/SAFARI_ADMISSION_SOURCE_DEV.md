# Safari Zone admission controls (source candidate)

The source features catalogue, under World & travel, now exposes a verified
FireRed-style Safari entrance fee (1–9999) and initial ball count (1–99), in
addition to the existing step limit. No new menu or binary offset is added.

A price change updates the admission affordability check, money deduction
and the two dedicated attendant price prompts. A ball-count change updates
the native starting counter and the receipt. The entry script, original
text labels, exit, flags, other money transactions, and other files remain
unchanged. The controls are omitted if the source ownership, expected
messages and existing values do not agree. No general script rewriting or
guessing about other source bases is performed.

Reviewed stock pret/pokefirered source components (Git blob SHA-1):

- src/safari_zone.c: a61cc7fdff9257c1d6b7a024841f728337f66e3d
- data/maps/FuchsiaCity_SafariZone_Entrance/scripts.inc: 959957400a700bbe0a3f7eb4a2e421e9759b6772
- data/maps/FuchsiaCity_SafariZone_Entrance/text.inc: 18e412ffecb03f08fefa17d4e9487fea9327295c

Seven focused tests passed (existing source gameplay + new Safari admission),
including CRLF, independent edit ordering, invalid/mismatched source refusal,
and exact reversal. Production source-project import/export/ZIP/reimport on
these three exact source components inside a minimal source project envelope
verified 45 balls, 1,200 admission and 730 steps. Only the three original
components changed. Actual mobile app at 412×915 and landscape: search, edit all three settings,
rotate, cold IndexedDB reopen, download source ZIP, and reimport passed.
Actual source build, native dialogue rendering and gameplay are unverified. No Emerald Expansion, other compiled ROM profile or physical
device support is inferred.
