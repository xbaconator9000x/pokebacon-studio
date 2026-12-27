# Stock-source running controls (draft)

The existing World & travel source settings now show two independent options
when the reviewed FireRed or Emerald movement predicate and caller are present:

- Run indoors (override map setting): permits indoor maps whose allow-running
  flag is false. Other map flags, metatile movement restrictions, surf and
  collision logic and the existing Running Shoes requirement are retained.
- Run before receiving Running Shoes: removes only the ownership check from the
  normal B-button running branch. This does not grant the story flag, suppress
  the scripted reward, or alter other map restrictions. Both may be enabled.

Existing projects default to their original behavior; switching off returns
the exact original predicate and caller. Existing CAN_RUN_IN_BUILDINGS
configuration takes precedence rather than exposing a duplicate indoor option.
Custom movement predicates or callers that differ from the reviewed shape
are not offered. There are no compiled ROM patches.

Reviewed Git blob SHA-1:
| Source | FireRed | Emerald |
| --- | --- | --- |
| src/bike.c | be9cd8e50e69ab5896cb8f387fc89889facb78c8 | d8a3d1ab5221149327c2e8bbf963f0229c96eaa4 |
| src/field_player_avatar.c | ef086dda3a6bf2d175861d6a7be1831790208ecb | 5b22ff74c38fefbc3606945ac7f35f3bec303b3c |

Five focused tests passed, including independent toggles, exact reversal,
CRLF formatting, custom-source rejection, and existing configuration suppression.
Actual mobile editor with each exact pair in a minimal source envelope: 412×915
search, toggle both, portrait/landscape, cold IndexedDB reopen, actual source
ZIP download (only the two changed original components), reimport and readback.
Emerald's pre-existing fishing option remains unchanged. No full native build,
in-game movement or physical device test; no other engine/profile inferred.
