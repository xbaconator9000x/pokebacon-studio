# Shared source layout South exits

Source map binaries can be reused by several named maps. A repair made to one physical cell affects every owner of the binary. The shared South exit helper therefore lists the owners and their separately verified warp destinations and reciprocal return coordinates before allowing the edit. The ordinary independent-map repair remains unchanged.

1. Import an editable source project and open Engine & source > Source maps.
2. Select a damaged south-facing exit cell and review the declared warp tiles. A shared candidate shows every affected owner and the destination and return route for each owner.
3. Explicitly confirm that every listed owner and route has been reviewed, then queue the shared South exit. Each further cell requires separate confirmation.
4. Finish queuing the map changes. If another owner is selected, the application directs you to the existing queued physical layout instead of offering a second independent copy.
5. Review & build shows the exact source files changed. Export a separate source ZIP, build it and test the actual exit and return in every affected room.

The helper refuses missing or ambiguous native warps, unsafe approaches, automatic map scripts, shared event/script aliases, incompatible layout or bank definitions, unverified attribute formats, conflicting owner/return edits, and stale endpoint evidence. The edit preserves the original cell's collision, elevation, artwork and palette. No original shared metatile attribute is overwritten. Where an exact compatible secondary-bank variant already exists it is reused; otherwise one append-only exact variant may be created.

A source-eligible candidate is not proof of actual gameplay: native controller verification of every affected threshold and reciprocal return remains necessary. The synthetic regression fixture and mobile export verify project editing, review, and serialization without needing game assets.
