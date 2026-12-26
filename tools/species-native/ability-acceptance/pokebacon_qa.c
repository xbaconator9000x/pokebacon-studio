#include "global.h"
#include "test/battle.h"
SINGLE_BATTLE_TEST("PB54 Audacity changes sound damage to primary type")
{
    GIVEN {
        PLAYER(SPECIES_SQUIRTLE) { Ability(ABILITY_POKEBACON_CUSTOM); }
        OPPONENT(SPECIES_CHARMANDER);
    } WHEN {
        TURN { MOVE(player, MOVE_HYPER_VOICE); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_HYPER_VOICE, player);
        MESSAGE("It's super effective!");
    }
}
SINGLE_BATTLE_TEST("PB54 Audacity bypasses native Soundproof")
{
    GIVEN {
        PLAYER(SPECIES_SQUIRTLE) { Ability(ABILITY_POKEBACON_CUSTOM); }
        OPPONENT(SPECIES_EXPLOUD) { Ability(ABILITY_SOUNDPROOF); }
    } WHEN {
        TURN { MOVE(player, MOVE_BOOMBURST); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_BOOMBURST, player);
        HP_BAR(opponent);
    }
}
SINGLE_BATTLE_TEST("PB54 Audacity preserves native accuracy for sound status moves")
{
    PASSES_RANDOMLY(85, 100, RNG_ACCURACY);
    GIVEN {
        ASSUME(GetMoveAccuracy(MOVE_SCREECH) < 100);
        PLAYER(SPECIES_SQUIRTLE) { Ability(ABILITY_POKEBACON_CUSTOM); }
        OPPONENT(SPECIES_WOBBUFFET);
    } WHEN {
        TURN { MOVE(player, MOVE_SCREECH); }
    } THEN {
        EXPECT_EQ(opponent->statStages[STAT_DEF], DEFAULT_STAT_STAGE - 2);
    }
}
SINGLE_BATTLE_TEST("PB54 Storm Guard sets sandstorm and boosts special defense")
{
    GIVEN {
        PLAYER(SPECIES_PB_FIXTURE_PBSEED) { Ability(ABILITY_POKEBACON_CUSTOM_2); }
        OPPONENT(SPECIES_WOBBUFFET);
    } WHEN {
        TURN { MOVE(player,MOVE_CELEBRATE); MOVE(opponent,MOVE_CELEBRATE); }
    } SCENE {
        ABILITY_POPUP(player, ABILITY_POKEBACON_CUSTOM_2);
        MESSAGE("The sandstorm is raging.");
    } THEN {
        EXPECT_EQ(player->statStages[STAT_SPDEF], DEFAULT_STAT_STAGE + 2);
    }
}

SINGLE_BATTLE_TEST("PB54 Audacity bypasses accuracy of damaging sound moves")
{
    PASSES_RANDOMLY(100, 100, RNG_ACCURACY);
    GIVEN {
        ASSUME(IsSoundMove(MOVE_SNARL));
        ASSUME(GetMovePower(MOVE_SNARL) > 0);
        ASSUME(GetMoveAccuracy(MOVE_SNARL) < 100);
        PLAYER(SPECIES_SQUIRTLE) { Ability(ABILITY_POKEBACON_CUSTOM); }
        OPPONENT(SPECIES_WOBBUFFET);
    } WHEN {
        TURN { MOVE(player, MOVE_SNARL); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_SNARL, player);
        HP_BAR(opponent);
    }
}
SINGLE_BATTLE_TEST("PB54 Storm Guard reduces contact Dragon attack", s16 damage)
{
    enum Ability ability;
    PARAMETRIZE { ability = ABILITY_CHLOROPHYLL; }
    PARAMETRIZE { ability = ABILITY_POKEBACON_CUSTOM_2; }
    GIVEN {
        ASSUME(MoveMakesContact(MOVE_DRAGON_CLAW));
        ASSUME(GetMoveType(MOVE_DRAGON_CLAW) == TYPE_DRAGON);
        PLAYER(SPECIES_WOBBUFFET);
        OPPONENT(SPECIES_PB_FIXTURE_PBSEED) { Ability(ability); }
    } WHEN {
        TURN { MOVE(player, MOVE_DRAGON_CLAW); }
    } SCENE {
        ANIMATION(ANIM_TYPE_MOVE, MOVE_DRAGON_CLAW, player);
        HP_BAR(opponent, captureDamage: &results[i].damage);
    } FINALLY {
        EXPECT_MUL_EQ(results[0].damage, UQ_4_12(0.5), results[1].damage);
    }
}
