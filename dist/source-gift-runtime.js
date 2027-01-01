// Authored source-only native helper. No donor game text, music or raw assets.
export const GIFT_RUNTIME_HEADER_PATH='include/pb_source_gifts.h';
export const GIFT_RUNTIME_C_PATH='src/pb_source_gifts.c';
export const GIFT_DATA_PATH='src/data/pb_source_gifts.inc';
export const GIFT_META_PATH='studio/native-gift-registry.json';
export const WILD_RUNTIME_PATH='src/wild_encounter.c';
export const GIFT_RUNTIME_HEADER=`#ifndef GUARD_PB_SOURCE_GIFTS_H
#define GUARD_PB_SOURCE_GIFTS_H

// Pure helper: a uniform 16-bit draw is accepted only in a range divisible
// by 100. The caller draws again on rejection. No draw occurs while locked.
static inline int PBGiftRareRoll(unsigned roll, unsigned percent)
{
    if (roll >= 65500u)
        return -1;
    return roll % 100u < percent;
}

#if IS_PIKAYELLOW
struct ScriptContext;
void PBGiftCheck(struct ScriptContext *ctx);
void PBGiftReceive(struct ScriptContext *ctx);
u16 PBGiftRareSpecies(u16 original);
#endif
#endif
`;
export const GIFT_RUNTIME_C=`// PokéBacon authored one-time native gifts and conditional land encounters.
#include "global.h"
#if IS_PIKAYELLOW
#include "event_data.h"
#include "pokemon.h"
#include "random.h"
#include "script.h"
#include "constants/maps.h"
#include "constants/pokemon.h"
#include "constants/pikayellow_campaign.h"
#include "pb_source_gifts.h"

enum PBGiftResult
{
    PB_GIFT_PARTY = MON_GIVEN_TO_PARTY,
    PB_GIFT_PC = MON_GIVEN_TO_PC,
    PB_GIFT_NO_ROOM = MON_CANT_GIVE,
    PB_GIFT_ALREADY = 3,
    PB_GIFT_LOCKED = 4,
    PB_GIFT_READY = 5,
    PB_GIFT_INVALID = 6
};

enum PBGiftCondition { PB_GIFT_NONE, PB_GIFT_FRIENDSHIP, PB_GIFT_BADGE };
struct PBGift
{
    u16 flag;
    u16 species;
    u8 level;
    u8 condition;
    u16 requirement;
};
struct PBRareGift
{
    u16 map;
    u16 flag;
    u16 species;
    u8 percent;
};
#include "data/pb_source_gifts.inc"

static const struct PBGift *PBGiftFind(void)
{
    unsigned slot = gSpecialVar_0x8004;
    if (slot >= ARRAY_COUNT(sPBGifts) || sPBGifts[slot].species == SPECIES_NONE)
        return NULL;
    return &sPBGifts[slot];
}

static unsigned PBGiftStatus(const struct PBGift *gift)
{
    unsigned i;
    if (gift == NULL)
        return PB_GIFT_INVALID;
    if (FlagGet(gift->flag))
        return PB_GIFT_ALREADY;
    switch (gift->condition)
    {
    case PB_GIFT_NONE:
        return PB_GIFT_READY;
    case PB_GIFT_FRIENDSHIP:
        // Any actual non-egg party member, not only the lead or a species.
        // Exact equality is intentional. Fainted members still qualify.
        for (i = 0; i < PARTY_SIZE; ++i)
        {
            if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES) != SPECIES_NONE
             && !GetMonData(&gPlayerParty[i], MON_DATA_IS_EGG)
             && !GetMonData(&gPlayerParty[i], MON_DATA_SANITY_IS_EGG)
             && GetMonData(&gPlayerParty[i], MON_DATA_FRIENDSHIP) == gift->requirement)
                return PB_GIFT_READY;
        }
        return PB_GIFT_LOCKED;
    case PB_GIFT_BADGE:
        return FlagGet(gift->requirement) ? PB_GIFT_READY : PB_GIFT_LOCKED;
    default:
        return PB_GIFT_INVALID;
    }
}

void PBGiftCheck(struct ScriptContext *ctx)
{
    Script_RequestEffects(SCREFF_V1);
    (void)ctx;
    gSpecialVar_Result = PBGiftStatus(PBGiftFind());
}

void PBGiftReceive(struct ScriptContext *ctx)
{
    const struct PBGift *gift;
    struct Pokemon mon;
    unsigned result;
    Script_RequestEffects(SCREFF_V1 | SCREFF_SAVE);
    (void)ctx;
    gift = PBGiftFind();
    result = PBGiftStatus(gift);
    if (result != PB_GIFT_READY)
    {
        gSpecialVar_Result = result;
        return;
    }
    // Exact named gift species, deliberately not the generic randomizer
    // ScriptGiveMon. The engine's native party/PC/challenge and Dex handling
    // is retained. Receipt and unlock flag are committed only on success.
    CreateRandomMon(&mon, gift->species, gift->level);
    result = GiveScriptedMonToPlayer(&mon, PARTY_SIZE);
    if (result == MON_GIVEN_TO_PARTY || result == MON_GIVEN_TO_PC)
        FlagSet(gift->flag);
    gSpecialVar_Result = result;
}

u16 PBGiftRareSpecies(u16 original)
{
    unsigned i;
    const u16 map = (gSaveBlock1Ptr->location.mapGroup << 8) | gSaveBlock1Ptr->location.mapNum;
    for (i = 0; i < ARRAY_COUNT(sPBRareGifts); ++i)
    {
        int rare;
        if (sPBRareGifts[i].map != map || !FlagGet(sPBRareGifts[i].flag))
            continue;
        // The native encounter has already selected its slot/level and
        // passed repel/ability checks. The rare replaces species only.
        do
        {
            rare = PBGiftRareRoll(Random(), sPBRareGifts[i].percent);
        } while (rare < 0);
        return rare ? sPBRareGifts[i].species : original;
    }
    return original;
}
#endif
`;
const WILD_INCLUDE='\n#if IS_PIKAYELLOW\n#include "pb_source_gifts.h"\n#endif';
const INCLUDE_ANCHOR='#include "wild_encounter.h"';
const WILD_ANCHOR='        CreateWildMon(species, level);\n    }\n    return TRUE;\n}';
const WILD_HOOK='        #if IS_PIKAYELLOW\n        if (area == WILD_AREA_LAND)\n            species = PBGiftRareSpecies(species);\n        #endif\n';
const once=(s,t)=>s.indexOf(t)>=0&&s.indexOf(t)===s.lastIndexOf(t);
export function installGiftWildHook(original){
 if(!once(original,INCLUDE_ANCHOR)||!once(original,WILD_ANCHOR)||original.includes(WILD_INCLUDE)||original.includes(WILD_HOOK))throw Error('Native land generation anchor changed.');
 return original.replace(INCLUDE_ANCHOR,INCLUDE_ANCHOR+WILD_INCLUDE).replace(WILD_ANCHOR,WILD_HOOK+WILD_ANCHOR);
}
export function originalGiftWildSource(s){
 if(!s.includes(WILD_INCLUDE)&&!s.includes(WILD_HOOK))return {source:s,installed:false};
 if(!once(s,WILD_INCLUDE)||!once(s,WILD_HOOK+WILD_ANCHOR))throw Error('Native conditional wild hook changed.');
 const source=s.replace(WILD_INCLUDE,'').replace(WILD_HOOK,'');
 if(installGiftWildHook(source)!==s)throw Error('Native conditional wild hook drift.');
 return {source,installed:true};
}
