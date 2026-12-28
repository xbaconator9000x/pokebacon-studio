# Reviewed stock walking counters

Two independent source controls in the existing Source Features > World & travel group.

- Overworld poison damage interval: 1–255 eligible steps between the native damage ticks (FireRed stock 5; Emerald stock 4). At 0, the native poison-only step predicate is explicitly disabled; it does not divide by zero, heal status, change in-battle poison or initiate a poison flash or whiteout.
- Walking friendship interval: 1–4096 eligible steps between native friendship checks (both stock 128). Native friendship effects and eligibility remain untouched. No egg hatching or other timed event is modified.

The complete native step-script caller, relevant counter functions, and poison effect/clear function are fingerprinted. An altered surrounding body, unsupported engine or unknown poison implementation refuses the affected control. Only the interval or disabled map predicate is replaced; restoring the stock values restores the original source exactly (including CRLF). Existing source config NO_POISON_IN_OW suppresses our duplicate control.

Public pret source file Git blob IDs:
- FireRed field_control_avatar.c b1b6465941133b927505be92d189a7c283e4722f; field_poison.c d44e32b63d4ee402752735917fb45cd34d09c2fe
- Emerald field_control_avatar.c ed96a8772598908442f9a0e7d84dbcd86df594ec; field_poison.c 1b8ae9409415936ed3c8cd03f73e781f67188996

Validation: exact-source transformation/reversal (LF/CRLF), refusal, source-project ZIP export and readback/reimport for each engine. Extracted edited native C counter bodies compiled and executed on the host with a minimal mock of field map, counters, friendship and poison effects (intervals 0,1,7,255; 510 eligible steps; secret-base exclusion); exact expected callback counts passed. This is not a full ARM game build or a gameplay claim. No compiled ROM settings changed. The existing R110 mobile utility was attempted in this environment; Chromium's launch wrapper exists but /usr/lib/chromium/chromium is missing. R110 and R111 mobile verification remain pending.

The reviewed-gameplay-settings QA job now downloads only the eight exact
public C blobs for progression and walking controls into runner-temporary
storage, verifies their Git object hashes, and exercises the actual phone-sized
source UI for both FireRed and Emerald. This is CI infrastructure, not an app
network permission or bundled game data. Its focused source and C harness
tests passed with all eight exact components, zero skips. Hosted browser
acceptance of the new job remains pending; not a full native gameplay test.

Follow-up: exact draft a3e5594ccf5847f6f0dfb4483b0508a80ff1b6f0 hosted QA run 52228928431 verified both reviewed native-counter source profiles in the actual mobile editor, including rotation, cold reopen and ZIP reimport; the 8 exact component and host C tests passed without skips. Native gameplay is still unverified.
