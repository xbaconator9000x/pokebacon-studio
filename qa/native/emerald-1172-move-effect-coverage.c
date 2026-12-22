#include "global.h"
#include "test/battle.h"

SINGLE_BATTLE_TEST("PokeBacon ordered 1172 Water Gun poisons its target")
{
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_WOBBUFFET) { Speed(20); }
    } WHEN {
        TURN { MOVE(player, MOVE_WATER_GUN); MOVE(opponent, MOVE_CELEBRATE); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_WATER_GUN, player);
        STATUS_ICON(opponent, poison: TRUE);
    } THEN {
        EXPECT_EQ(opponent->status1, STATUS1_POISON);
    }
}

SINGLE_BATTLE_TEST("PokeBacon ordered 1172 Pound paralyses on 25 of 100 rolls")
{
    PASSES_RANDOMLY(25, 100, RNG_SECONDARY_EFFECT);
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_WOBBUFFET) { Speed(20); }
    } WHEN {
        TURN { MOVE(player, MOVE_POUND); MOVE(opponent, MOVE_CELEBRATE); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_POUND, player);
        STATUS_ICON(opponent, paralysis: TRUE);
    }
}

SINGLE_BATTLE_TEST("PokeBacon ordered 1172 Cut flinches a slower target")
{
    GIVEN {
        PLAYER(SPECIES_WOBBUFFET) { Speed(90); }
        OPPONENT(SPECIES_WOBBUFFET) { Speed(20); }
    } WHEN {
        TURN { MOVE(player, MOVE_CUT); MOVE(opponent, MOVE_CELEBRATE); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_CUT, player);
        MESSAGE("The opposing Wobbuffet flinched and couldn't move!");
        NONE_OF { ANIMATION(ANIM_TYPE_MOVE, MOVE_CELEBRATE, opponent); }
    }
}
