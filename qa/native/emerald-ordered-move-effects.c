// Apply scripts/verify-emerald-source-move-effects.mjs to the audited checkout first.
#include "global.h"
#include "test/battle.h"

SINGLE_BATTLE_TEST("PokeBacon ordered Scratch rules honour target stat raise")
{
    bool32 boosts;
    PARAMETRIZE { boosts = FALSE; }
    PARAMETRIZE { boosts = TRUE; }
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(20); }
        OPPONENT(SPECIES_WOBBUFFET) { Speed(30); }
    } WHEN {
        TURN {
            MOVE(opponent, boosts ? MOVE_HARDEN : MOVE_CELEBRATE);
            MOVE(player, MOVE_SCRATCH);
        }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_SCRATCH, player);
        if (boosts)
        {
            MESSAGE("The opposing Wobbuffet was burned!");
            STATUS_ICON(opponent, burn: TRUE);
        }
        MESSAGE("The opposing Wobbuffet became confused!");
    } THEN {
        EXPECT_EQ(opponent->status1, boosts ? STATUS1_BURN : STATUS1_NONE);
    }
}
