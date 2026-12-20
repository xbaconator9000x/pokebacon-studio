#include "global.h"
#include "pokemon.h"
#include "test/battle.h"

extern void PokeBaconTestRefreshMovesFromLearnset(void);

TEST("PokeBacon starter selection teaches Ash Claw to Charmander at level 7 only")
{
    struct Pokemon mon;
    CreateRandomMonWithIVs(&mon, SPECIES_CHARMANDER, 6, 0);
    EXPECT_EQ(GetMonData(&mon, MON_DATA_MOVE4), MOVE_NONE);
    EXPECT_EQ(MonTryLearningNewMoveAtLevel(&mon, TRUE, 6), MOVE_NONE);
    EXPECT_EQ(MonTryLearningNewMoveAtLevel(&mon, TRUE, 7), MOVE_PB_STONE_TAP);
    EXPECT_EQ(GetMonData(&mon, MON_DATA_MOVE4), MOVE_PB_STONE_TAP);
    EXPECT_EQ(GetMonData(&mon, MON_DATA_PP4), 20);
    CreateRandomMonWithIVs(&mon, SPECIES_BULBASAUR, 2, 0);
    EXPECT_EQ(GetMonData(&mon, MON_DATA_MOVE3), MOVE_NONE);
    CreateRandomMonWithIVs(&mon, SPECIES_SQUIRTLE, 2, 0);
    EXPECT_EQ(GetMonData(&mon, MON_DATA_MOVE3), MOVE_NONE);
}

SINGLE_BATTLE_TEST("PokeBacon starter selection lets level 7 Charmander use its learned move")
{
    s16 damage;
    GIVEN {
        ASSUME(GetMoveAnimationScript(MOVE_PB_STONE_TAP) == GetMoveAnimationScript(MOVE_SCRATCH));
        PLAYER(SPECIES_CHARMANDER) { Level(7); PokeBaconTestRefreshMovesFromLearnset(); }
        OPPONENT(SPECIES_WOBBUFFET) { Level(7); }
    } WHEN {
        TURN { MOVE(player, moveSlot: 3); MOVE(opponent, MOVE_CELEBRATE); }
    } SCENE {
        MESSAGE("Charmander used Ash Claw!");
        ANIMATION(ANIM_TYPE_MOVE, MOVE_PB_STONE_TAP, player);
        HP_BAR(opponent, captureDamage: &damage);
    } THEN {
        EXPECT_GT(damage, 0);
    }
}
