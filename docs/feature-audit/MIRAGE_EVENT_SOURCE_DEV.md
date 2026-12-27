# Mirage Island event rates (reviewed stock Emerald source)

World & travel in the existing source settings exposes two independent options:
- Extra daily chance (0–100%). Zero keeps the exact original personality match.
  The existing daily 32-bit seed's low half is compared with floor(65536 ×
  percent / 100), giving an extra opportunity rather than replacing the original
  party match. The extra chance is stable for the daily value and does not reroll
  on entering a map or talking to the NPC. 100 always permits appearance.
- Always after Elite Four. The existing game-clear/Hall of Fame flag guarantees
  appearance when set; before completion, the normal plus optional extra chance
  applies. Neither setting sets a story flag or changes time/seed updating.

Reviewed upstream stock Emerald components: time_events.c Git blob
cec6a44c341552c9a877b1b6c7f1eba8a3b637a9; post_battle_event_funcs.c
8c209f9082764b7cd616b90edff20c6e4135b5ca. The source writer requires the
reviewed daily generator and original party predicate, plus GameClear's flag
setter, and refuses custom variants. Both defaults reverse exactly, including
CRLF. Only time_events.c changes.

Actual mobile editor verified: 412×915, edit 35% and always after Elite Four,
landscape/portrait, cold reopen, actual ZIP export (only one changed original
component), reimport and readback. Four focused regression tests, source gate,
and standalone C compilation of exact generated function with mock seed/party/
flag passed (all 65,536 low seed values: 22,937 return true at 35% where original
party matching is absent; 100% all true). No native GBA gameplay, full build or
physical phone test. No compiled ROM patch or automatic generic event engine.
