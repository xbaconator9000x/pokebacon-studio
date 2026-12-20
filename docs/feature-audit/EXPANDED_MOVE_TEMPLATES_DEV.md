# Move settings templates on expanded engines

In **Game data → Moves**, open the destination, then **Start from another move → Copy move settings**. Select a move from the same game. With an expanded layout the editor copies only the settings this game can already write. Save the move and compile the project to apply them.

Heart & Soul 2.0.6 exposes type, power, accuracy and PP. The destination's name, effect, category, flags, animation and all opaque bits stay in place. Its original move ID is retained, so the same Pokémon still learn it. The donor is unchanged. Expanded tables do not expose **Copy battle behaviour only**.

The project carries its edits across reopen. The optional exact-ROM regression (`PB_HNS206_ROM`) uses the real native editor and compiler, and checks any changed bytes against the four writable bitfields in the single destination record. ROM and save data are never included. Native custom effects, timers and battle animations require separate game-specific proof. Jessie & James English v1.1 and Unbound v2.1.1.1 did not expose writable move tables in this check and were not patched.
