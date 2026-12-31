# Reviewed native early-Kanto rematches

Status: source-only Trainer Workshop draft, not released. Tracks the rematch part
of NPC03 in the standing feature inventory. See the [training manual](../manual/README.md#native-rematches).

## Supported native flow

Only reviewed Yellow Heart & Soul/Emerald-derived source with the expected
runtime, save layout, campaign flags, native route script, map actor and
**distinct native Normal trainer IDs** is admitted. No global Vs Seeker switch,
generic compiled-ROM patch or new trainer-ID allocation is attempted. Missing,
ambiguous or independently fought stage identities are refused. The first fight
is left alone. Reviewed stage rosters can be edited separately, then built
through trainerproc. The registry is separate from Hoenn/Johto Match Call and
only runs in reviewed early Kanto before the Warehouse completion flag.

The adapter uses the existing native rematch bytes 90–99 (at most eight local
responses, charge and response countdown) plus migration flag 0xF5C. It does not
change SaveBlock sizes or established Match Call indices 0–89. The first use
initialises the reserved bytes. The player needs a Vs Seeker and 100 steps;
queued response expires or is cleared on map change, and victory consumes that
trainer’s response. Every new stage has its own required badge count and
previous-stage victory. A fresh charge can repeat the last eligible stage.

## Acceptance

- Actual 412 × 915 Chromium: attached a private disposable reviewed source ZIP,
  selected Yasu through the visible tool menu, retained his native 3/8 badge
  gates, queued it, undid and redid it, then opened stage 1 directly from the
  rematch card and changed its first Pokémon from Lv 22 to 23. The exporter
  produced the exact seven expected rematch files and the two expected party
  files; reattaching showed Lv 23, 22, 22 with the original Lv 17 team unchanged.
- Native trainerproc regenerated the exact Studio-produced header bytes.
  Rebuilt the modified roster and the native recipe together, then loaded a
  separate four-badge diagnostic save on Route 11. Pressed native battle, bag and
  talk controls. The ordinary Yasu battle used ID 875 at Lv 17; the charged
  Vs Seeker selected ID 1378 at Lv 23. Victory marked stage 1, not stage 2,
  cleared the response and blocked another battle without recharging. Ordinary
  in-game Save recorded it.
- The original recipe build separately proved the actual Vermilion gift,
  ordinary 100-step charging, unfought response, stage 1 victory, independent
  cold load, subsequent ordinary recharge and another scan selecting stage 1
  while stage 2 was gated. Later Match Call behaviour is unchanged in the native
  source path but was not retested interactively. Eight-badge stage 2 was not
  individually played; eight badges are verified in the source registry.
- No active Yellow source, user cave, save, ROM or public release changed.
