#include "global.h"
#include "config/battle.h"
#include "battle_util.h"
#include "test/battle.h"

TEST("PokeBacon split classifies Bite and Growl")
{
    EXPECT_EQ(GetBattleMoveCategory(MOVE_BITE), B_PHYSICAL_SPECIAL_SPLIT < GEN_4
        ? DAMAGE_CATEGORY_SPECIAL : DAMAGE_CATEGORY_PHYSICAL);
    EXPECT_EQ(GetBattleMoveCategory(MOVE_GROWL), DAMAGE_CATEGORY_STATUS);
}

SINGLE_BATTLE_TEST("PokeBacon split changes Bite damage")
{
    s16 damage;
    GIVEN {
        ASSUME(GetMoveType(MOVE_BITE) == TYPE_DARK);
        PLAYER(SPECIES_EEVEE) { Level(50); Attack(200); SpAttack(50); Speed(100); }
        OPPONENT(SPECIES_CHANSEY) { Level(50); MaxHP(400); HP(400); Defense(100); SpDefense(100); Speed(10); }
    } WHEN {
        TURN {
            MOVE(player, MOVE_BITE, criticalHit: FALSE, secondaryEffect: FALSE);
            MOVE(opponent, MOVE_GROWL);
        }
    } SCENE {
        MESSAGE("Eevee used Bite!");
        HP_BAR(opponent, captureDamage: &damage);
    } THEN {
        if (B_PHYSICAL_SPECIAL_SPLIT < GEN_4) {
            EXPECT_GE(damage, 10);
            EXPECT_LE(damage, 15);
        } else {
            EXPECT_GE(damage, 40);
            EXPECT_LE(damage, 54);
        }
    }
}
