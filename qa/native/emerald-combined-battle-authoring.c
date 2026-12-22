#include "global.h"
#include "test/battle.h"

SINGLE_BATTLE_TEST("PokeBacon combined Scratch rules and allocated Squirtle defence", s16 damage)
{
    enum Ability ability;
    PARAMETRIZE { ability = ABILITY_RAIN_DISH; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; }
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_SQUIRTLE) { Speed(20); Ability(ability); }
    } WHEN {
        TURN { MOVE(player, MOVE_SCRATCH); MOVE(opponent, MOVE_CELEBRATE); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_SCRATCH, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
        MESSAGE("The opposing Squirtle became confused!");
    } THEN {
        EXPECT_EQ(opponent->status1, STATUS1_NONE);
    } FINALLY {
        EXPECT_MUL_EQ(results[0].damage, UQ_4_12(0.5), results[1].damage);
    }
}

SINGLE_BATTLE_TEST("PokeBacon combined Water Gun uses the allocated water rule", s16 damage)
{
    enum Ability ability;
    PARAMETRIZE { ability = ABILITY_RAIN_DISH; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; }
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_SQUIRTLE) { Speed(20); Ability(ability); }
    } WHEN {
        TURN { MOVE(player, MOVE_WATER_GUN); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_WATER_GUN, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
    } FINALLY {
        EXPECT_MUL_EQ(results[0].damage, UQ_4_12(1.5), results[1].damage);
    }
}
