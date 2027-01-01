# Adding a trainer directly from a map JSON with attached source

With the matching source ZIP attached to the same map project, choose **Events → Trainer battle** and tap the tile where you want your trainer. The source Trainer Workshop opens at that map and coordinate, including custom Kanto cave names. You do not need to open a second copy of the compiled GBA. Choose your class, team, facing, sight range and dialogue, then queue the trainer before exporting the source.

The tool checks the imported native map's group and index, original block words and dimensions against the attached source. It won't assume two maps are identical based on their display names. Ordinary reviewable cave encounter floor is allowed with the existing collision, elevation and occupancy checks. Source and ROM routes remain separate; an existing compiled trainer marker still uses its original ROM profile.

Your editable map JSON is kept intact. The trainer is a queued native source operation; arbitrary canvas artwork and walking-rule edits are not silently converted into source, and must still go through the supported map conversion workflow. If the source has changed, attach the matching source or export and reattach separately reviewed edits before queued trainer placement.

Validation: see the automated trainer-placement tests. Physical Android and native playtest are required before describing the complete UI workflow as verified.
