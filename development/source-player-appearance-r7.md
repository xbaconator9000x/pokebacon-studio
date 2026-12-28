# Reviewed combined campaign: Red and Leaf player appearance

Draft only. The attached campaign exports source for its original PikaYellow
build target; this does not change that target or game identity. In Source
Project > Features, the reviewed combined campaign exposes **Player appearance
· Kanto protagonist**. Select Kanto (Red / Leaf), then Review & build > Export
source. The six modified source files are reviewed against exact original
pins, accepting the two exact pre-/post-Oak trainer file pairs; no mixed
variants are accepted. Appearance is applied after the existing catch tutorial
transform so the latter retains all original exact-source checks. Reimport identifies the configured appearance. Other engines and
partially modified anchors fail closed.

The walking/running bank is the original 19-frame native Red/Leaf player
animation, not the nine-frame H&S Red NPC. The normal single-player battle
backsprite, front trainer pic, Trainer Card, Hall of Fame and region-map
marker use native Kanto assets. The existing Oak introduction uses the
original Kanto portrait. Both selectable genders are preserved. No maps,
trainer IDs, saved Pokémon/NPCs, flags or game engine settings change.

Special travel modes remain native: bike (especially Acro), surfing, diving,
field move, fishing, watering and Vs Seeker. In particular, the Kanto bike
bank only has nine standard frames; directly reusing the same ID in both
H&S bike state definitions creates ambiguous avatar-flag reconstruction
and does not provide Acro trick frames. Link battle and other specialist
interfaces also require separate validation. Do not market this draft as a
complete protagonist replacement.

Verification: on the supplied exact source components, the focused test
exercised inspect, select, exact six-file changes, reverse to original
bytes, fail closed on drift, source import, project snapshot/restore,
prepareSourceExport, report and source reimport. The source-project and
intro regression tests passed. The actual 412×915 mobile UI attached the exact pre-Oak ZIP, displayed the
selector, queued Kanto, and downloaded a source ZIP with the same six
changed files and correct report. Native gameplay/compiled build has not
yet been verified in this branch.
