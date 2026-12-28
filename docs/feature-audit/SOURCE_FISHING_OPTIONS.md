# Reviewed stock fishing controls (draft)

Source Features → Fishing offers separate Old, Good and Super Rod base
bite chances (0–100%) and reaction windows (1–600 frames, roughly
1/60 to 10 seconds) for exact reviewed stock FireRed and Emerald
implementations. Emerald also has the extra Suction Cups/Sticky Hold
bite chance (0–100%). This is independent of map encounter frequency
and species slot weights, and does not add a fishing table to a map.

The original 50% base roll retains its exact bitwise RNG behavior for
any rod left on 50, even when another rod is customized. A non-default
percentage uses the native RNG modulo 100 (0 and 100 are exact, other
percentages have ordinary small modulo bias). Emerald's ability roll
happens before regular rod odds; stock 85% uses the original comparison,
and the lead must not be an egg. Maps without a fishing table still
reject the attempt before either roll. The original rod-specific timeout
comparison, A press, first cast delay, animation, map and encounter
selection remain unchanged. All stock settings restore byte-exact code.

Only the reviewed fishing state table, task definitions, native callers
and complete independently reversible bite/timing functions allow the
controls. Existing simplified fishing and unrelated movement edits are
not overwritten. No binary patch, new encounters or support for
unreviewed hacks is implied.

Public exact C blobs:
- pret/pokefirered src/field_player_avatar.c
  ef086dda3a6bf2d175861d6a7be1831790208ecb
- pret/pokeemerald src/field_player_avatar.c
  5b22ff74c38fefbc3606945ac7f35f3bec303b3c

Tests use exact reviewed source and original minimal C mocks: zero and
guaranteed bites, stock parity RNG, no-table refusal with no RNG,
Emerald lead ability bonus/egg exclusion, per-rod timeout boundary and
A button. Source ZIP import, editing, reimport, exact restoration,
LF/CRLF, invalid values, custom source rejection and coexistence with
simplified fishing pass. The hosted actual-mobile workflow covers
category/search, edits, rotation, cold reopen, ZIP download and reimport.
Hosted acceptance pending; no full native GBA build or gameplay claim.
