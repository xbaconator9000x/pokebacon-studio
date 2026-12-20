#include "global.h"
#include "test/battle.h"

extern void PokeBaconTestRefreshMovesFromLearnset(void);

// Run against the Studio export of the Ash Claw fixture, not the stock engine.
SINGLE_BATTLE_TEST("PokeBacon Ash Claw hits on 75 of 100 accuracy rolls")
{
    ASSUME(GetMoveAccuracy(MOVE_PB_STONE_TAP) == 75);
    ASSUME(GetMoveAnimationScript(MOVE_PB_STONE_TAP) == GetMoveAnimationScript(MOVE_SCRATCH));
    PASSES_RANDOMLY(75, 100, RNG_ACCURACY);
    GIVEN {
        PLAYER(SPECIES_BULBASAUR) { Level(2); PokeBaconTestRefreshMovesFromLearnset(); }
        OPPONENT(SPECIES_WOBBUFFET);
    } WHEN {
        TURN { MOVE(player, moveSlot: 2); }
    } SCENE {
        MESSAGE("Bulbasaur used Ash Claw!");
        ANIMATION(ANIM_TYPE_MOVE, MOVE_PB_STONE_TAP, player);
        HP_BAR(opponent);
    }
}

SINGLE_BATTLE_TEST("PokeBacon Ash Claw uses Special Attack and avoids Rocky Helmet", s16 damage)
{
    u16 attack, spAttack;
    PARAMETRIZE { attack = 180; spAttack = 30; }
    PARAMETRIZE { attack = 30; spAttack = 180; }
    GIVEN {
        ASSUME(GetMoveCategory(MOVE_PB_STONE_TAP) == DAMAGE_CATEGORY_SPECIAL);
        ASSUME(!MoveMakesContact(MOVE_PB_STONE_TAP));
        PLAYER(SPECIES_BULBASAUR) {
            Level(2);
            PokeBaconTestRefreshMovesFromLearnset();
            Attack(attack);
            SpAttack(spAttack);
        }
        OPPONENT(SPECIES_WOBBUFFET) { Item(ITEM_ROCKY_HELMET); }
    } WHEN {
        TURN {
            MOVE(player, moveSlot: 2, WITH_RNG(RNG_DAMAGE_MODIFIER, 0));
            MOVE(opponent, MOVE_CELEBRATE);
        }
    } SCENE {
        MESSAGE("Bulbasaur used Ash Claw!");
        ANIMATION(ANIM_TYPE_MOVE, MOVE_PB_STONE_TAP, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
        NONE_OF {
            HP_BAR(player);
        }
    } FINALLY {
        EXPECT_LT(results[0].damage, results[1].damage);
    }
}
