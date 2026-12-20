#include "global.h"
#include "pokemon.h"
#include "test/battle.h"

SINGLE_BATTLE_TEST("PokeBacon custom rain is triggered by switching in, not by ordinary Rain Dish")
{
    bool32 control;
    PARAMETRIZE { control = FALSE; }
    PARAMETRIZE { control = TRUE; }
    GIVEN {
        WITH_CONFIG(B_ABILITY_WEATHER, GEN_6);
        ASSUME(GetAbilityBySpecies(SPECIES_SQUIRTLE, 0) == ABILITY_POKEBACON_CUSTOM);
        ASSUME(GetAbilityBySpecies(SPECIES_SQUIRTLE, 2) == ABILITY_RAIN_DISH);
        PLAYER(SPECIES_WOBBUFFET);
        PLAYER(SPECIES_SQUIRTLE) { Ability(control ? ABILITY_RAIN_DISH : ABILITY_POKEBACON_CUSTOM); }
        OPPONENT(SPECIES_WOBBUFFET);
    } WHEN {
        TURN {}
        TURN { SWITCH(player, 1); }
        TURN {}
        TURN {}
        TURN {}
        TURN {}
    } SCENE {
        MESSAGE("Go! Wobbuffet!");
        MESSAGE("Go! Squirtle!");
        if (!control)
        {
            ABILITY_POPUP(player, ABILITY_POKEBACON_CUSTOM);
            MESSAGE("It started to rain!");
            MESSAGE("Rain continues to fall.");
            MESSAGE("Rain continues to fall.");
            MESSAGE("Rain continues to fall.");
            MESSAGE("Rain continues to fall.");
            MESSAGE("The rain stopped.");
        }
        else
        {
            NONE_OF {
                ABILITY_POPUP(player, ABILITY_RAIN_DISH);
                MESSAGE("It started to rain!");
            }
        }
    }
}

SINGLE_BATTLE_TEST("PokeBacon rain retains incoming contact protection and stock Drizzle is unchanged", s16 damage)
{
    enum Ability ability;
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM; }
    PARAMETRIZE { ability = ABILITY_DRIZZLE; }
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(120); }
        OPPONENT(SPECIES_SQUIRTLE) { Ability(ability); Speed(40); }
    } WHEN {
        TURN { MOVE(player, MOVE_TACKLE); }
    } SCENE {
        ABILITY_POPUP(opponent, ability);
        MESSAGE("It started to rain!");
        ANIMATION(ANIM_TYPE_MOVE, MOVE_TACKLE, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
    } FINALLY {
        EXPECT_GT(results[0].damage, 0);
        EXPECT_MUL_EQ(results[1].damage, Q_4_12(0.5), results[0].damage);
    }
}
