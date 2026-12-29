# R134 draft: native map movement sequences

Engine & source > Tools > Source movements opens the reviewed early Pallet Town and Professor Oak's Lab script sequences. Choose a named sequence, an action and the insertion position. Insert, reorder or remove individual ordinary movement/turn/delay steps, then Queue movement. Restore original and Discard unqueued are separate. The delta shows the relative horizontal and vertical tile movement change from the original. It does not simulate collision or actor placement.

The reviewed native movement macro table exposes 41 ordinary actions; native walk_to_lab and set_invisible actions remain locked in their original order. The movement label, exact terminating step_end and non-movement event code are retained. Source dialogue and movement structures are jointly checked, so source exports containing both kinds of edit remain editable after reimport. Unknown instructions, changing locked actions and terminators, duplicate edit labels, unsupported paths or stale original movement arrays fail closed.

Private exact R7 source inspection returned 14 Pallet and 40 lab movement sequences. A synthetic in-memory step appended to an existing Oak approach movement composed with a synthetic dialogue edit and the Pikachu introduction setting through the actual source export logic. Only the reviewed Pallet script and src/oak_speech.c changed. The original project stayed untouched. This is source-export verification, not native movement gameplay. The new UI needs actual mobile acceptance. Synthetic tests use original test fixtures, not private donor script content.

For the creator's grass extension, Route 1's bottom grass meets the northern Pallet border. Both early Oak trigger paths and the lead-to-lab paths depend on the exact trigger position. Use the map editor to change reviewed metatiles/coordinate events and this movement tool to adjust the relevant paths. Do not claim the new sequence works until both native sides have been tested.

The capture engine adapter, new actor placement, one-ball lab story and custom combined ROM build remain separate work.
