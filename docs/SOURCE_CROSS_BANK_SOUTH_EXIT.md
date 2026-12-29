# Source map workshops: fixing an exit that looks right but doesn't work

A map tile can look like part of a door mat and still behave like ordinary floor. An exit also needs an existing warp event and a native exit behaviour. Painting the mat again won't make it work.

1. Open **Engine & source → Source maps** and select the affected room.
2. Tap **Show source graphics**. Select each of the mat cells to inspect its existing native collision, elevation and behaviour. Compare it to the adjacent working exit.
3. Tap **Rules → Walking rules → South exit / warp**.
4. With that rule selected, tap the non-working mat cell. Studio queues an independent copy of the selected artwork with the native south-exit behaviour; it retains the original tile's colour data, height, collision, and its existing source/return warp events.
5. Open **Review & build** and check the listed changes. Export the source ZIP, build the source using that game's reviewed build instructions, and test both the new mat and the original working exit in a native emulator.

Why the copy matters: on a reviewed mixed-layout source project, a primary tileset might already occupy its full range. Studio can copy the original metatile's eight graphics words into a compatible assigned secondary bank, rather than rewriting the original metatile and accidentally affecting every map that uses it. It will only do that if the original four-byte attribute reader, bank ownership, adjacent same-destination exit, return threshold and open approach are verified. If a shared layout or scripted/unknown threshold isn't safe to change, Studio refuses rather than inventing an exit. This isn't a general-purpose cross-bank painter.

Source verification and an emulator playtest are separate. A queued change means the source can be exported; it doesn't mean every possible path through the game has been tested.
