# Reviewed stock source: Pokémon & growth

The source Features catalogue now exposes three related options for the
reviewed stock pret FireRed and Emerald implementations only. They are
not added to unidentified fork or modified engine profiles.

* **Shiny chance (out of 65,536):** native value 8, configurable 0–32,768.
  This is the shared original-trainer/personality XOR threshold, used by
  the same ordinary predicate, both sprite palette paths and the
  explicitly non-shiny creation reroll. 16 means 1 in 4,096; 64 means 1 in
  1,024. Changing it also changes the classification of existing Pokémon,
  including older saves; test on a fresh save. The cap preserves a
  practical non-shiny reroll instead of permitting an all-shiny infinite
  loop. The original entire constants header and all four native consumer
  functions are unchanged apart from the reviewed threshold.
* **Wild battle experience (1–500%)** and **Trainer battle experience
  (1–500%)** are independent. 100 preserves the exact original amount.
  Other values scale once after the existing participation, Exp. Share,
  Lucky Egg, trainer and traded bonuses and before the existing message
  and controller dispatch. Positive rewards remain at least one. Edited
  values cap at 32,767 because both vanilla controllers store the reward
  in signed 16-bit task data. Excluded battles, EV yields, scripted
  rewards, level-up iteration and level-100 handling are unchanged.
  The native controller and original full calculation are fingerprinted.
  Both controls at 100 restore the original source exactly.

No runtime app network access is added. The new CI fixture paths retrieve
only pinned public C/header components and independently check the original
Git blob hashes; they do not fetch ROMs or game media.

## Verification

Actual exact source fixture tests cover both bases, LF/CRLF restoration,
invalid/custom refusal, combined source ZIP reimport, and independent
settings. Extracted real native shiny predicate and palette path are
compiled and checked exhaustively across all 65,536 XOR values for four
thresholds, including the actual non-shiny reroll. The inserted EXP block
and actual native controller transport function are compiled with a host
C harness, verifying independent rates, minimum, signed limit and
overflow handling. These are source-C harnesses, not native played
battles or verified save migration. Hosted mobile search, edit, rotation,
cold reopening and source download/reimport are added to the existing
reviewed gameplay settings job and remain pending until that job passes.
