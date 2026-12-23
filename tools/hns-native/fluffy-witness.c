/*
 * Private local H&S 2.0.6 native test fixture. Run unmodified and candidate
 * builds separately; no test code is part of a user ROM export.
 */
#include "global.h"
#include "test/battle.h"

#ifndef PB_HNS_CANDIDATE
#define PB_HNS_CANDIDATE 0
#endif

/* Every cell compares a real battle against Klutz, using the same attacker,
 * move, defender HP and stats. Pin expected contact/type independent of the
 * compiler and make the HP bar accounting visible to the native runner. */
#define PB_DAMAGE_WITNESS(label, moveId, typeId, isContact, before, after) \
SINGLE_BATTLE_TEST("PB HNS incoming " label, s16 damage) \
{ \
    enum Ability ability; \
    PARAMETRIZE { ability = ABILITY_KLUTZ; } \
    PARAMETRIZE { ability = ABILITY_FLUFFY; } \
    GIVEN { \
        ASSUME(GetMoveType(moveId) == typeId); \
        ASSUME(MoveMakesContact(moveId) == isContact); \
        PLAYER(SPECIES_WOBBUFFET) { Attack(130); SpAttack(130); } \
        OPPONENT(SPECIES_STUFFUL) { Ability(ability); MaxHP(999); HP(999); Defense(100); SpDefense(100); } \
    } WHEN { \
        TURN { MOVE(player, moveId); } \
    } SCENE { \
        ANIMATION(ANIM_TYPE_MOVE, moveId, player); \
        HP_BAR(opponent, captureDamage: &results[i].damage); \
    } FINALLY { \
        EXPECT_GT(results[0].damage, 12); \
        EXPECT_MUL_EQ(results[0].damage, PB_HNS_CANDIDATE ? after : before, results[1].damage); \
    } \
}
PB_DAMAGE_WITNESS("fire noncontact", MOVE_EMBER, TYPE_FIRE, FALSE, 8192, 8192)
PB_DAMAGE_WITNESS("fire contact", MOVE_FIRE_PUNCH, TYPE_FIRE, TRUE, 4096, 4096)
PB_DAMAGE_WITNESS("water noncontact", MOVE_WATER_PULSE, TYPE_WATER, FALSE, 4096, 3072)
PB_DAMAGE_WITNESS("water contact", MOVE_AQUA_TAIL, TYPE_WATER, TRUE, 2048, 2048)
PB_DAMAGE_WITNESS("ice noncontact", MOVE_ICE_BEAM, TYPE_ICE, FALSE, 4096, 2048)
PB_DAMAGE_WITNESS("ice contact", MOVE_ICE_FANG, TYPE_ICE, TRUE, 2048, 1024)
PB_DAMAGE_WITNESS("electric noncontact", MOVE_THUNDERBOLT, TYPE_ELECTRIC, FALSE, 4096, 4096)
PB_DAMAGE_WITNESS("electric contact", MOVE_THUNDER_PUNCH, TYPE_ELECTRIC, TRUE, 2048, 1024)
PB_DAMAGE_WITNESS("ground noncontact", MOVE_SCORCHING_SANDS, TYPE_GROUND, FALSE, 4096, 6144)
PB_DAMAGE_WITNESS("ground contact", MOVE_HIGH_HORSEPOWER, TYPE_GROUND, TRUE, 2048, 3072)
