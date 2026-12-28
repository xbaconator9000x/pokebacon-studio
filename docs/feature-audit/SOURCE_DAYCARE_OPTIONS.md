# Reviewed stock Day Care settings

In Source Features > Breeding & Day Care, edit five independent settings
for the reviewed stock FireRed and Emerald source layouts:

- Egg production check interval: 1–4096 steps. The original phase (first
  check when the deposited second parent's steps are 255, then every
  256) is preserved at the stock setting. A custom interval changes
  that phase consistently to interval minus one.
- Egg hatch-cycle interval: 1–256 steps. 256 restores the exact native
  8-bit counter behavior (first check after 255 steps). Shorter intervals
  reset the existing counter, without changing save layout, egg-cycle
  count, Bad Egg handling, hatching or Emerald's ability-based cycle reduction.
- Low, medium and high compatibility egg chance: 0–100 per eligible
  check. Defaults 20/50/70; 0 never produces an egg, 100 always does.
  Incompatible pairs remain incompatible, pending eggs are not replaced,
  dialogue continues to describe the original compatibility tiers, and
  native RNG is called at the same point.

The exact full native caller, production/hatch and compatibility functions,
compatibility constants and Day Care save structure are checked. Reversal
of all five own adjustments before fingerprinting permits any combination
and exact LF/CRLF restoration. Custom or unreviewed source is not silently
patched. Nothing alters native price calculation, evolution or inherited
moves. Source only: no binary ROM hack support is implied.

Public pret file Git blob IDs, in order daycare.c, constants/daycare.h, global.h:
- FireRed: efa5a951e7ecca5ba6c22d17ca9dfe86a0284d07,
  65ae403a2773415166d6d36d49f6b894caf2cbed,
  77155b09014aa854fcf87260e6ad2969e222da53.
- Emerald: ef4eaabb531c483187dd30f8b227c26d04d28f47,
  e412d2ab770706c1cb1b813dbe13243eef3b7189,
  f6248506501a8018512dd572accf13df19342f9d.

Exact pinned source transformations, five-setting composition, source ZIP
export/reimport, unknown/custom rejection and byte-exact reversal tested
locally on both stock source components. Extracted edited C function
compiled and executed with original minimal mocks: production pacing,
incompatible and missing parents, pending egg protection, 0/75/100 chance,
normal and Emerald ability-adjusted egg cycles, Bad Eggs and actual hatch
predicate verified. Not a compiled GBA build or gameplay run.
The dedicated hosted actual-mobile test edits all five, rotates, cold
reopens, exports and reimports; hosted result pending.
