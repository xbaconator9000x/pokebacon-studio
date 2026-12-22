# National Pokédex from the start
Open a supported ROM, choose Game workshop → More → Engine settings, then select On and save the setting. Compile/export the edited ROM as usual. Start a new game with the exported ROM. This setting does not alter existing saves or hand out the Pokédex before the normal story event.

Verified stock English revisions: FireRed 1.0 and 1.1, LeafGreen 1.1, Emerald 1.0, Ruby 1.1, Sapphire 1.2. Other revisions and ROM hacks are not assumed to support the same native code; the setting is hidden unless the hook and its surrounding code are recognised. To restore normal progression for future new games, change the setting back.

The patch writes six bytes at the end of NewGameInitData to call the game's native EnableNationalPokedex routine before returning through an identical stock epilogue. It does not alter Continue, save layout, Pokédex capacity or unrelated story restrictions.

Verification: previous mGBA tests confirmed the respective native Pokédex magic, variable and flag during New Game for all six supported revisions. Fresh native 128 KiB Flash saves survived independent emulator restart and Continue in Pallet Town (FireRed 1.0) and Littleroot Town (Emerald 1.0), retaining the native National Dex markers. Other four supported revisions have new-game state evidence but not cold-save proof. No ROM or save fixtures are distributed.
