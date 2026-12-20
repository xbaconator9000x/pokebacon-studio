#include "global.h"
#include "test/battle.h"

SINGLE_BATTLE_TEST("PokeBacon allocated ability respects incoming type and contact", s16 damage)
{
    enum Ability ability;
    u16 move;
    PARAMETRIZE { ability = ABILITY_RAIN_DISH;        move = MOVE_ICE_BEAM; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; move = MOVE_ICE_BEAM; }
    PARAMETRIZE { ability = ABILITY_RAIN_DISH;        move = MOVE_THUNDER_PUNCH; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; move = MOVE_THUNDER_PUNCH; }
    PARAMETRIZE { ability = ABILITY_RAIN_DISH;        move = MOVE_THUNDERBOLT; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; move = MOVE_THUNDERBOLT; }
    PARAMETRIZE { ability = ABILITY_RAIN_DISH;        move = MOVE_EARTHQUAKE; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; move = MOVE_EARTHQUAKE; }
    PARAMETRIZE { ability = ABILITY_RAIN_DISH;        move = MOVE_SWIFT; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; move = MOVE_SWIFT; }
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_SQUIRTLE) { Speed(20); Ability(ability); }
    } WHEN {
        TURN { MOVE(player, move); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, move, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
    } FINALLY {
        for (u8 j = 0; j < 10; ++j)
            EXPECT_GT(results[j].damage, 0);
        EXPECT_MUL_EQ(results[0].damage, UQ_4_12(0.5), results[1].damage);
        EXPECT_MUL_EQ(results[2].damage, UQ_4_12(0.25), results[3].damage);
        EXPECT_EQ(results[4].damage, results[5].damage);
        EXPECT_MUL_EQ(results[6].damage, UQ_4_12(1.5), results[7].damage);
        EXPECT_EQ(results[8].damage, results[9].damage);
    }
}
