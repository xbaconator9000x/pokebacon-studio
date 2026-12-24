# Portable event JSON (version 1)

Development candidate: use **Events → Manage / import JSON → Import event JSON** (or Events & triggers → Import event JSON). Select a
single JSON file, choose its destination map and zero-based tile coordinates,
review the event and add it. Use **Export JSON** on an existing authored event
to produce the same format. The optional placement suggests a destination;
it does not dictate where the event is added.

An event can be authored outside Studio, e.g. with a text editor, then imported
and edited in Studio. Imports add new events; they don't replace an original
ROM event, existing marker, or native script. To revise an existing event,
edit it in Studio. The usual Compile & review process must still check the
native engine and game-table references, and then the edited game must be
play-tested.

## Example
```json
{
  "format": "pokebacon-event",
  "version": 1,
  "event": {
    "title": "Parcel delivery",
    "runtime": {
      "action": "sequence",
      "trigger": "interact",
      "once": true,
      "steps": [
        {"type": "say", "text": "Hello there!"},
        {"type": "condition", "kind": "quest", "questId": "parcel", "value": false},
        {"type": "move", "actor": "player", "direction": "right", "distance": 2},
        {"type": "item", "operation": "give", "itemId": 13, "quantity": 1},
        {"type": "quest", "questId": "parcel", "value": true}
      ]
    }
  },
  "flags": [{"id": "parcel", "name": "Parcel delivered"}],
  "placement": {"mapName": "Map 1", "x": 2, "y": 3}
}
```

The named flag is reused if its ID and name match an existing visible flag,
or if a unique visible flag has that name. Otherwise a new named flag is
created. A one-time event receives a fresh completion slot. Raw flag numbers,
quest-owner tokens, slot indexes and original native local IDs are not accepted.
Never use numeric native IDs from one game as though they were guaranteed
to represent the same item, species or trainer in a different game.

For branching and page conditions use `"action": "scene"` instead:

```json
{
  "format":"pokebacon-event",
  "version":1,
  "event":{
    "title":"A question",
    "runtime":{
      "action":"scene",
      "trigger":"interact",
      "repeat":"once",
      "steps":[
        {
          "type":"choice",
          "text":"Would you like a potion?",
          "yes":[{"type":"item","operation":"give","itemId":13,"quantity":1}],
          "no":[{"type":"say","text":"Perhaps later."}]
        }
      ],
      "repeatSteps":[{"type":"say","text":"See you later!"}]
    }
  }
}
```

Supported initial portable subset:

- Dialogue, waits, player movement, map warps, doors/gates, supported HM
  actions, item requirements/rewards/exchanges, money, named quest progress,
  healing, shops, native trainer references, Pokémon gifts, sound/music,
  fade and portraits.
- Visual scenes additionally support nested conditions, two-way or custom
  labelled choices, event pages, paths/facing/emotes/visibility for existing
  characters, counters, and named saved flags. Independent IDs are assigned
  to imported scene actions and pages.
- Visual scenes accept A, step, radius, area and generated-map entry
  triggers, subject to native restrictions. Ordinary sequences accept A and
  step triggers. Existing trigger collisions and blocked positions fail.
- A warp target accepts an existing map ID or an explicit unique-name
  reference: `"to":{"mapId":{"name":"New Bark Town"},"x":4,"y":7}`.
  Paths and area coordinates are absolute in the destination map; they are
  not translated if the event marker is moved.
- Other references (NPC actors, custom dialogue/music/items, variables,
  existing events, gates and field objects) require IDs already present in
  the destination project. The initial file format does not bundle art,
  sprites, NPC appearance, linked project records, or raw native actions:
  attach an appearance to an imported scene in the editor if needed.
  Unsupported or unknown fields/actions produce an error rather than being
  silently dropped.

Files are limited to 256 KB, 64 sequence actions, 256 visual scene actions
including nested branches and repeat queues, 16 pages and eight levels of
nesting. Review has no side effects. A second validation immediately before
adding the new event checks placement, references and available save slots.

### Native verification scope

An exact user-authorised US FireRed 1.0 ROM (SHA-256 `3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac`) was opened at the real bedroom map through the mobile editor. File selection, placement, review, event addition, reusable JSON download and playable ROM compilation passed. The exact browser-generated ROM was booted in mGBA; its actual interaction offered Yes/No, gave two Potions on acceptance, and then showed the completed branch. A separate production-compiler pass additionally verified No then retry, native save, checked stock save sections 0–4, found two Potions and the two saved quest bits, cold continued, saw the completed branch, and found the Flash byte-identical after that unsaved interaction. No ROM or save is included. That test verifies just this exact FireRed revision and event workflow; additional stock profiles are documented below.


**Exact US Emerald 1.0 (BPEE rev0)**, original SHA-256 `a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af`, now has a separate persistent quest adapter. It uses 144 bytes of vanilla SaveBlock1's declared `unused_3598[0x180]` (0x3598–0x3627), with native section-4 coverage, the exact relocated SaveBlock1 pointer, stock script special-variable table, and the same ownership/token conflict checks; the FireRed-only Quest Log guard is omitted. The exact ROM GetVarPointer code at 0x9D648 and special-variable table at 0x1DBA0C establish the native addresses. The reviewed upstream `include/global.h`, `src/event_data.c`, `src/load_save.c` and `src/save.c` establish the unused range, moving save block and native sector coverage. Other hashes are still refused unless an independently verified adapter exists.

Actual 412×915 mobile editor review, placement (Littleroot Town 1.0, x7 y5), import, reusable JSON export and playable ROM export passed; the exact browser-generated ROM SHA-256 `e8336389cf8fa7afbde1992e5116ed573c008605fb57f3aa435914e3fd52c42b` booted from a fresh fictional game in mGBA. The native event offered Yes/No, No returned “Perhaps later”, retry offered the choice again, Yes granted exactly two Potions, repeat showed the completed text, and ordinary Save then fresh-process Continue showed the completed branch again. Read-only native sector checksums 0–4 verified, after-save quest token 0x9DD8FC22 and both flags set, remaining reserved range byte-identical, with full 128 KiB cold Flash SHA-256 `a22dc1cf92d54c66cf1b0d27d65b9201bb62ca405bd4aa0da6dd09f0e98995fd` identical. No ROM or save distributed. This Emerald test verifies just this exact Emerald revision and event workflow; other hacks or source combinations require their own adapter.

An additional native negative test cold-loaded the fictional completed save in the independently compiled second event project (ROM SHA-256 `e2cd629efdf9b744af57d67902541f4b6e19562b35313f85015924528a5d4e99`, token 0x7E963E89). The event displayed “This save belongs to another project” and the existing save remained byte-identical. No duplicate reward or foreign progress was accepted.


**Exact US LeafGreen 1.1 (BPGE rev1)**, input SHA-256 `2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825`, uses the reviewed FireRed quest-record ABI: native SaveBlock1 offset 0x348C, 144 bytes within its 400-byte filler; relocated pointer 0x03005008, and verified native Quest Log state guard. This does not enable unrelated FireRed-specific script effects. Actual 412×915 mobile editor imported the event in Pallet Town bedroom 4.1 x7 y6, reviewed, exported reusable JSON, then compiled playable ROM SHA-256 `6ab415febeea9dddacdbcfba87af62d659a169e4133d803c9659fd1736fb1bbe`. Map blocks and all three original signs preserved. From a real native intro and save, the exact browser output in mGBA showed No, retry, Yes granting two Potions, repeat completed, ordinary Save, fresh Continue and already delivered. Native sectors 0–4 checksums verified, save counter 1→2, stock item13 count2, owner token 2424290245 and quest flag bits 3, reserved remainder unchanged, cold Flash SHA-256 `a1b3a00ef14c2d7da85979518c8e075e5c37f1c6a33404af15c6cb4806bda4b4` byte-identical to after save. Reproduction scripts are under `tools/event-json-native/leafgreen-*` and `verify-leafgreen-save.py`. Evidence checkpoint `LeafGreen-Event-JSON-Native-Witness.zip` SHA-256 `e484844cde5f2b27af00788cc1273c12422b2799c2ab5613fbcbeca662261008`.

**Exact US Ruby 1.1 (AXVE rev1)**, input SHA-256 `0d80909998a901c7edef5942068585bc855a85aec7e083aa6aeff84a5b2f8ec0`, and **US Sapphire 1.2 (AXPE rev2)**, input SHA-256 `02ca41513580a8b780989dee428df747b52a0b1a55bec617886b4059eb1152fb`, use separate reviewed static SaveBlock2 storage at fixed address 0x02024EA4 + 0x580 (144 bytes, within declared trailing BattleTower filler 0x579–0x88F). The reviewed native save section 0 covers all 0x890 bytes. Stock GetVarPointer 0x08069230 and special-variable table 0x14B16C confirm addresses; native whole BattleTower data clearing routine has only a new-game direct Thumb call in the reviewed code range. The exact reviewed item tables allow native scene reward validation only, not general item editing. The helper checks ownership and omits the FireRed Quest Log guard. Actual 412×915 mobile editor portable JSON import/placement at Oldale Center 2.2 x11 y2, review, add, reusable JSON export, and playable ROM download passed individually. Ruby browser output SHA-256 `c116e32cc65c91e2849395a07783c065bf03bc777bd1c026c473e2f1a8d1114d`; Sapphire browser output SHA-256 `3977ce4c9bd037067b5f1aa9c122f12086ba5d995c119334e3ae0034004d25b8`. Each exact output, using a private synthetic native-valid TEST save in the actual native Oldale Center, ran No, retry, Yes granting exactly two Potions, completed branch, ordinary Save, fresh-process Continue, and completed branch. All 14 native section checksums verified, counter 1→2, native item13 quantity 2, correct project tokens and flag bits 3, adjacent filler bytes unchanged, cold Flash byte-identical. Independent production-source export also passed map block and pre-existing sign preservation and native persistence. Reproduction scripts: `tools/event-json-native/rs-*`, `verify-rs-save.py`. Source and receipts checkpoint `Ruby-Sapphire-quest-verified.zip` SHA-256 `278688807a0e9c66064f3accd1688194fc0fc0f57661a8d616fd3899e76683a6`.

The five exact stock builds are individually verified for this native choice/reward/persistent-branch event workflow. ROM identity is checked by exact SHA-256; unsupported revisions and hacks do not inherit a native save adapter merely because their game name or engine family matches. Existing explicitly supported source/engine profiles retain their own scoped capabilities. This does not certify every event action or all writable game tables, complete campaign progression, Battle Tower/record mixing regression runs, or physical Android hardware. No original ROM, compiled ROM, or private Flash save is supplied.
