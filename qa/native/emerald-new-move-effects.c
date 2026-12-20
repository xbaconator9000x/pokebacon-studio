#include "global.h"
#include "pokemon.h"
#include "test/battle.h"

extern void PokeBaconTestRefreshMovesFromLearnset(void);

SINGLE_BATTLE_TEST("PokeBacon learned Ash Claw applies two ordered effects")
{
    bool32 boosts;
    s16 damage;
    PARAMETRIZE { boosts = FALSE; }
    PARAMETRIZE { boosts = TRUE; }
    GIVEN {
        ASSUME(GetMoveAnimationScript(MOVE_PB_STONE_TAP) == GetMoveAnimationScript(MOVE_SCRATCH));
        PLAYER(SPECIES_CHARMANDER) { Level(7); Speed(20); PokeBaconTestRefreshMovesFromLearnset(); }
        OPPONENT(SPECIES_WOBBUFFET) { Level(7); Speed(30); }
    } WHEN {
        TURN {
            MOVE(opponent, boosts ? MOVE_HARDEN : MOVE_CELEBRATE);
            MOVE(player, moveSlot: 3);
        }
    } SCENE {
        MESSAGE("Charmander used Ash Claw!");
        ANIMATION(ANIM_TYPE_MOVE, MOVE_PB_STONE_TAP, player);
        HP_BAR(opponent, captureDamage: &damage);
        if (boosts)
        {
            MESSAGE("The opposing Wobbuffet was burned!");
            STATUS_ICON(opponent, burn: TRUE);
        }
        MESSAGE("The opposing Wobbuffet became confused!");
    } THEN {
        EXPECT_GT(damage, 0);
        EXPECT_EQ(opponent->status1, boosts ? STATUS1_BURN : STATUS1_NONE);
    }
}
