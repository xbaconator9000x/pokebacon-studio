# Advanced Trainer Workshop (4.85.0 development draft)
 
In the attached reviewed Yellow source, open **Trainer Workshop → Place trainer → Advanced battle**. Defaults keep native whiteout, class-based prize money and no bonus item. To continue the scene after losing, turn off whiteout, choose **Retry later** or **Count as defeated**, and enter a loss line. For a special trainer, choose a fixed base prize (zero is allowed) or an optional one-time reward. A full bag leaves the reward pending: make room and talk to the trainer again. The base prize still participates in native money effects such as Amulet Coin and Mom’s savings.

Trainer bag items are items the trainer can use in battle, not the Pokémon’s held item. Common AI checkboxes stay visible. Expand advanced switching to choose supported native flags; dependent and contradictory combinations are checked before adding the trainer.

Advanced outcome, custom prize, reward and 64-bit AI writing require the reviewed source profile. Compiled-ROM authoring does not silently add these engine hooks.

## Verification

- 412px mobile browser on a synthetic reviewed fixture: loss/prize/reward/AI and bag controls, edit the same record, undo/redo, source ZIP export, reattach, and exact generated source readback.
- Isolated native Yellow source candidate SHA-256 `e587ff2dc8bf81efeea9ff25e38106c215c5a3f9fc9daf32a213f8c452cd26af`: native automatic sight battle, trainer party and 64-bit AI readback, ₽1234, one Rare Candy, no duplicate upon interaction and cold Continue. Full-bag win retains a claim; cold Continue with room awards it once. Retry loss and completed loss heal without money loss; ordinary unrelated trainer whiteout still works. Explicit zero prize preserves the wallet; Amulet Coin and Mom’s savings follow the engine’s existing policy.
- No user map or released build edited. No arbitrary binary, wider engine or physical-device support claimed.
