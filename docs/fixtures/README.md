# Test fixture build: FireRed with a party, TMs and a trainer at the start

`firered-test-fixture.patch` is a small change to the pret pokefirered source (`src/new_game.c`). A new game then:

- starts in Viridian Forest, four tiles from Bug Catcher Doug (trainer 103);
- gives a level 20 Charmander, a TM Case, TM01, TM02, HM01 and 10 Poke Balls;
- sets the Pokemon and Pokedex flags.

Build: clone pret/pokefirered, `git apply firered-test-fixture.patch`, `make -j8 MODERN=1`.
Play-through in the headless emulator: A through the title and Oak speech, Start then A on each naming screen, and Doug's battle begins by itself.
Then run the test-ROM scripts on the built ROM and compare against the unedited build.

## Ready-made emulator states

`node scripts/make-fixture-states.mjs ROM.gba OUTDIR` plays the intro in the headless emulator and writes two states: `fr_battle_menu.state` (Weedle battle at FIGHT, BAG, POKéMON, RUN) and `fr_bag.state` (the Bag screen). Load one with `LOAD=OUTDIR/fr_bag.state node scripts/emu-drive.mjs ROM.gba '[...]' OUT`. A state only fits the exact ROM it was made from, so rebuild after rebuilding the ROM. Patched copies of the same ROM that change only data (such as the Bag palette) load the same state fine.
