# R136 — one-ball lab arrival design (guarded stage only)

The reviewed early lab currently has three distinct Poké Ball objects, associated
local IDs, hide flags, starter choice labels and rival movement/first-battle branches.
Removing or hiding two of them without redesigning the interaction would silently
award the wrong Pokémon, choose the wrong rival team or enter a broken scene.

Source Workshop → Tools → Lab arrival design lets the author choose the one visible
table position in a schematic preview, save that design to the editable project,
or restore the original three-ball arrangement. The source map and all native
object IDs, flags, scripts, player/rival choice records and save data are unchanged.
The default staging choice is the centre position; it is not a species decision.
The map/script profile is restricted to the exact reviewed early campaign.

Review & build refuses a source export while the incomplete single-ball design
is staged. Restoring the original lab arrangement removes this blocker and keeps
other project edits. This avoids knowingly exporting a misleading or broken
starter sequence. The next authoring recipe must define the intended player gift,
rival choice, handoff, dialogue, and first battle before enabling the real one-ball
source modification. No new storyline or dialogue has been invented.

Evidence: against the actual authorised private original source, the staged
visible object count changes 3→1→3 while all three native local IDs and source
bytes remain unchanged. Synthetic validation and refusal test passed. Actual
mobile UI and native gameplay are unverified. This is not a release.
