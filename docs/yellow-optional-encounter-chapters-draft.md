# Optional encounter chapters — Yellow H&S source draft

**Status:** design approved in chat; implementation not installed. Trainer capacity and native runtime proof still required. These are optional flavour fights, not new story gates or a dynamic scaling system.

## What players experience

| Chapter | Window | Encounter | Normal roster (proposed) |
|---|---|---|---|
| Celadon mansion rooftop room | On visiting, until Mr Fuji is rescued or the ordinary Eevee gift is received | Ask the resident about the Eevee; he refuses initially, then Jessie, James and Meowth arrive. Optional double fight. | Arbok 23, Koffing 24, Weepinbell 23, Meowth 23 |
| Mt Moon return / Route 4 | After Mr Fuji is rescued, until Silph is cleared | Optional toll-scam joke near the Mt Moon exit. No mandatory toll or blocked travel. | Arbok 32, Koffing 34, Weepinbell 32, Lickitung 31, Meowth 33 |
| Outside Oak's lab | After Silph is cleared, until the first Kanto Hall of Fame | Optional absurd window-and-spoon reconnaissance. No stealing Venusaur or affecting Oak's progression. | Arbok 44, Weezing 46, Victreebel 45, Lickitung 44, Meowth 44 |

Existing Normal double fights remain in their places: Moon Ekans16/Koffing16/Meowth16; Hideout Arbok25/Koffing26/Meowth25 plus Weepinbell25; Tower Arbok29/Koffing30/Meowth29 plus Weepinbell29/Lickitung28; Silph Arbok42/Weezing43/Meowth42 plus Victreebel42/Lickitung41. Preserve existing lead pair, existing trainer identifiers, story completion, retry and failure handling. Hard-mode rosters and legal moves need native inspection and review; this document does not promise new Hard teams.

## Scene rules (reusable Map Maker Events concept)

An encounter window has an optional **opens when** progression condition and an optional **closes when** progression condition. It uses its own native trainer-defeat flag for a once-only successful battle. Conditions are evaluated at map load and again on interaction, before any lock or movement. Successful payment (if later approved), refusal, leaving town, or failing a party-size requirement must not set the defeat flag. Once expired, the encounter does not trigger and any temporary blockers must vanish. Never reset an old trainer's flag or set a milestone on behalf of the player.

Independent flags avoid a required order of participation: declining scene 1 does not hide scene 2, and skipping both does not hide scene 3. Dialogue about an earlier optional fight is emitted only if that specific trainer flag is set. Closed windows are permanent in normal play. A completed scene remains completed even after the window closes. No level scaling or new persistent dismiss flag needed.

| Gate | Exact current reviewed Yellow writer |
|---|---|
| Fuji rescued | `FLAG_PY_FRLG_RESCUED_MR_FUJI` (0xB38), set by active `data/pikayellow/maps/PokemonTower_7F_Frlg/scripts.inc` in Mr Fuji's actual talk/escort. Tower defeat alone is not this flag. |
| Silph closed | `VAR_PY_FRLG_MAP_SCENE_SILPH_CO_11F` (0x4140) is set to 1 by active `data/pikayellow/maps/SilphCo_11F_Frlg/scripts.inc` after Giovanni's actual `TRAINER_PY_FRLG_BOSS_GIOVANNI_2` (1113) battle, post-dialogue and rocket removal. Expire Route4 when scene is cleared; Oak opens only when the reviewed clear state and Giovanni defeat agree. Never force either state. |
| First League clear | `FLAG_SYS_GAME_CLEAR`, set in `src/post_battle_event_funcs.c` `EnterHallOfFame`. The Kanto Hall of Fame invokes this native routine. Do not use `FLAG_PY_FRLG_DEFEATED_CHAMP` because native Hall of Fame resets it for next challenge; do not use current champion-status flags that may change after retirement. |
| Ordinary Eevee received | `FLAG_PY_FRLG_GOT_EEVEE` (0xB55), normal gift success only in active `data/pikayellow/maps/CeladonCity_Condominiums_RoofRoom_Frlg/scripts.inc`. |

## Native source placement / safe exits

- **Celadon**: room already has resident (3,5), actual gift ball (7,3), door warp (4,7) and adjacent exits. Keep all native gift branches (Lv25 real Eevee, party slot, PC, nickname, full storage) exact. Offer the scene from resident interaction, retaining native ball as normal acquisition; collecting the ball first intentionally closes the optional scene. Declining can be retried until Fuji or gift closure. Do not make Eevee depend on winning. Resident's original conversation remains available after completion/expiry. Trio enters from door only during the optional staged interaction; show !/turn/entrance/reveal, cleanup on decline and after victory. Never obstruct walk/warp.
- **Route4**: actual map contains Mt Moon warps (19,5) and (32,5) and Pokémon Centre warp (12,5). Existing tutor NPCs (47,3), (50,3) must not be displaced. Choose validated passable space near the cave's exit/eastern approach after inspecting geometry; do not occupy route chokepoint or existing warp/ledge. If a return from Cerulean cannot naturally reach the cave area due to one-way geometry, prefer an accessible nearby side clearing. Walk past without interaction. No forced $2000 toll; optional joke remains pending implementation.
- **Pallet Town**: actual ranch-side grass (21,10), (22,10), (22,11), approach (21,11) is unoccupied ordinary elevation-3 grass (block word `0x3001`, behavior 0). It is intentionally enclosed: collision BFS from public town confirms no walking access except the existing lab side entrance (20,12). Public north fence path (20–22,8) is reachable if the scene should not require entering the lab. Prefer ranch via ordinary side exit, or north fence if that is what Wade prefers. Keep lab doorways (16,13), (20,12), creatures, Oak triggers and pasture unchanged. Joke: Jessie and James peer around the lab window looking for surely rare Pokémon, dismissing the very visible Bulbasaur, Charmander and Tauros as 'just ordinary Pokémon'. Meowth can point out the irony. Oak is not absent; no stolen Venusaur or native lab table changes.
- Use existing authorized Yellow Rocket encounter audio cue (local `MUS_RG_ENCOUNTER_ROCKET`) and installed trio sprite IDs only; no external music or new music bytes. Return previous map audio with native scheduler, not a fake transition.
- Native trainer battle needs two healthy Pokémon. On decline/insufficient party, close any message, release all locks, remove temporary actors, keep flags unchanged; on defeat use native whiteout and normal retry. No hidden scripted money/items or new Pokémon.


## Optional chapter calls (new design)

- **After Mr Fuji rescue, Elm's radio gossip:** only while the Route 4 encounter is open and its native defeat flag is unset. Elm has heard characters are charging a toll near Mt Moon on the radio; playful aside about that Youngster with the famous Rattata, not a compulsory quest. Draft: “ELM: Hey, {PLAYER}! / I just heard something on the radio. Apparently, someone's charging people to pass MT. MOON. / Maybe it's that YOUNGSTER with the famous RATTATA? / Haha! Anyway, keep an eye out if you're passing by.”
- **After Silph victory and clear, Oak's call:** only while his ranch/lab encounter is open and its defeat flag unset. Draft: “OAK: Hello, {PLAYER}! / There are some strange people hanging around my laboratory. / Come and see me when you have a chance, will you?”
- Preserve the normal Oak Pokédex rating and Elm's normal outgoing news. These are incoming one-time notifications, not replacements for recurring outgoing phone text. No memory of previous optional fights required.
- Use existing native `pokenavcall` event command + `waitmessage` + normal `releaseall` flow, not a new fabricated phone engine. Source precedent: `data/scripts/mom_savings.inc`, `src/mom_savings.c` and `src/field_control_avatar.c` step scheduler. Schedule after the native gift-call priority, only in normal outdoor Kanto routes/towns/cities, outside forced movement, native message/task lock and game option `disableMatchCall`. Respect `FLAG_HAS_MATCH_CALL` and the actual registered contact (`FLAG_ENABLE_PROF_BIRCH_MATCH_CALL` for Elm, `FLAG_PY_STUDIO_PHONE_OAK` for Oak). No registered phone/contact = no call, scene still available.
- Use two separately reviewed one-time delivery flags, tentatively F74/F75; actual source scan shows no assigned symbol or raw value except generated trainer-header line numbers. Both reside inside existing versioned progression storage; no new save bytes. Flag set only after native call completes, not when eligible. Never interrupt or duplicate an existing call.
- The native notification adapter must share the same opens/closes rules as the corresponding optional encounter. If missed, defeated or expired before first delivery, suppress entirely. Phone disabled during the window means it remains pending, not a blocker or a retroactive call after expiry.
- Keep these in ordinary Events/Scenes authoring as a reusable 'call when condition is met (once)' task, with contact, dialogue, required and closing conditions. Native profile review must reject unknown callers/flags/unsupported conditions. No new call UI, save writer or release until native proof.

## Required checks before installation

1. Native trainer capacity (legacy partner IDs/recorded behavior and flags preserved; extended IDs working and persistent). Reserve three unique trainer IDs only via reviewed allocator.
2. Ordinary Events/Scenes authoring workflow: named opens/closes conditions, normal native dialogue composer, trainer team, choreography/actor placement, explicit interactions, preview and review/export. Do not route users through source offsets. If missing, add generic encounter-window tool before claiming support.
3. Actual geometry/actor path check with the source attached; no orphan object IDs or duplicate labels. User-provided old DLC scene archive is choreography reference only; don't transplant its binary/map flags, defection dialogue or fake shiny Rattata reward.
4. Native full scenarios: first available scene, decline then return, insufficient viable party, loss/retry, win/ordinary save/cold repeat suppression, skip gift scene and claim real Eevee, full PC refusal, expiration with no flags, scenes 2 and 3 independently without having fought scene 1, native normal Rocket progression unchanged, first champion expiry and old saves.
5. Actual screenshot/GIF captions identify tested version and scene. Native candidate remains separate from stable Yellow and PokéBacon main; no release until verified.
