// Reviewed H&S native evolution service. No Pokémon is manufactured or swapped.
export const CREATURE_SERVICE_RUNTIME='src/pb_creature_tradeback.c';
export const CREATURE_SERVICE_C=`// PokéBacon trade-back: native trade evolution of the original party slot.
#include "global.h"
#if IS_PIKAYELLOW
#include "event_data.h"
#include "pokemon.h"
#include "script.h"
#include "money.h"
#include "randomizer.h"
#include "evolution_scene.h"
#include "overworld.h"
#include "field_screen_effect.h"
#include "string_util.h"
#include "constants/pokemon.h"

// A native one-way trade may evolve the incoming species. Verify the same
// explicitly generated received PID and OT, not an assumed species/level.
void PBCreatureVerifyTradeReceipt(struct ScriptContext *ctx)
{
    u32 pid, ot, slot = gSpecialVar_0x8004;
    Script_RequestEffects(SCREFF_V1);
    pid = ScriptReadWord(ctx);
    ot = ScriptReadWord(ctx);
    gSpecialVar_Result = FALSE;
    if (slot < PARTY_SIZE && GetMonData(&gPlayerParty[slot], MON_DATA_SANITY_HAS_SPECIES)
     && !GetMonData(&gPlayerParty[slot], MON_DATA_SANITY_IS_BAD_EGG)
     && GetMonData(&gPlayerParty[slot], MON_DATA_PERSONALITY) == pid
     && GetMonData(&gPlayerParty[slot], MON_DATA_OT_ID) == ot)
        gSpecialVar_Result = TRUE;
}

// Match the reviewed native Yellow gift rule: any non-egg healthy or fainted
// party member may satisfy max friendship, not only the lead.
void PBCreatureGiftMaxFriendship(struct ScriptContext *ctx)
{
    unsigned i;
    Script_RequestEffects(SCREFF_V1);
    gSpecialVar_Result = FALSE;
    for (i = 0; i < PARTY_SIZE; ++i)
    {
        struct Pokemon *mon = &gPlayerParty[i];
        if (GetMonData(mon, MON_DATA_SPECIES) != SPECIES_NONE
         && GetMonData(mon, MON_DATA_SANITY_HAS_SPECIES)
         && !GetMonData(mon, MON_DATA_IS_EGG)
         && !GetMonData(mon, MON_DATA_SANITY_IS_EGG)
         && !GetMonData(mon, MON_DATA_SANITY_IS_BAD_EGG)
         && GetMonData(mon, MON_DATA_FRIENDSHIP) == 255)
        {
            gSpecialVar_Result = TRUE;
            return;
        }
    }
}

enum PBTradeBackResult { PB_TRADEBACK_INVALID, PB_TRADEBACK_READY, PB_TRADEBACK_FUNDS };

// The service deliberately refuses partner-only trades, bag-consuming or
// unreviewed new trade-evolution parameters. Standard native hold/time
// conditions, Everstone and the Kadabra exception remain engine-owned.
static bool32 PBTradeBackSafeConditions(u16 species)
{
    const struct Evolution *evos = GetSpeciesEvolutions(species);
    unsigned i, j;
    if (evos == NULL)
        return FALSE;
    for (i = 0; evos[i].method != EVOLUTIONS_END; ++i)
    {
        const struct EvolutionParam *params = evos[i].params;
        if (evos[i].method != EVO_TRADE)
            continue;
        for (j = 0; params != NULL && params[j].condition != CONDITIONS_END; ++j)
        {
            switch (params[j].condition)
            {
            case IF_HOLD_ITEM:
            case IF_TIME:
            case IF_NOT_TIME:
            case IF_TRADE_PARTNER_SPECIES:
                break;
            default:
                return FALSE;
            }
        }
    }
    return TRUE;
}

static u32 PBTradeBackCheck(u32 slot, u32 fee, u16 *target)
{
    struct Pokemon *mon;
    u16 species;
    #if RANDOMIZER_AVAILABLE
    if (RandomizerFeatureEnabled(RANDOMIZE_EVO_METHODS))
        return PB_TRADEBACK_INVALID;
#endif
    if (slot >= PARTY_SIZE || fee > MAX_MONEY)
        return PB_TRADEBACK_INVALID;
    mon = &gPlayerParty[slot];
    species = GetMonData(mon, MON_DATA_SPECIES);
    if (species == SPECIES_NONE || GetMonData(mon, MON_DATA_IS_EGG)
     || GetMonData(mon, MON_DATA_SANITY_IS_EGG) || GetMonData(mon, MON_DATA_SANITY_IS_BAD_EGG)
     || !GetMonData(mon, MON_DATA_SANITY_HAS_SPECIES) || !PBTradeBackSafeConditions(species))
        return PB_TRADEBACK_INVALID;
    *target = GetEvolutionTargetSpecies(mon, EVO_MODE_TRADE, ITEM_NONE, NULL, NULL, CHECK_EVO);
    if (*target == SPECIES_NONE)
        return PB_TRADEBACK_INVALID;
    if (!IsEnoughMoney(&gSaveBlock1Ptr->money, fee))
        return PB_TRADEBACK_FUNDS;
    return PB_TRADEBACK_READY;
}

void PBCreatureTradeBackPreview(struct ScriptContext *ctx)
{
    u32 fee, slot = gSpecialVar_0x8004;
    u16 target = SPECIES_NONE;
    u8 nickname[POKEMON_NAME_BUFFER_SIZE];
    Script_RequestEffects(SCREFF_V1);
    fee = ScriptReadWord(ctx);
    gSpecialVar_Result = PBTradeBackCheck(slot, fee, &target);
    if (gSpecialVar_Result == PB_TRADEBACK_READY)
    {
        GetMonData(&gPlayerParty[slot], MON_DATA_NICKNAME, nickname);
        StringCopy_Nickname(gStringVar1, nickname);
        StringCopy(gStringVar2, GetSpeciesName(target));
    }
}

static void PBCreatureTradeBackReturn(void)
{
    gSpecialVar_Result = PB_TRADEBACK_READY;
    gFieldCallback = FieldCB_ContinueScriptHandleMusic;
    CB2_ReturnToField();
}

void PBCreatureTradeBackCommit(struct ScriptContext *ctx)
{
    struct Pokemon before, *mon;
    u32 fee, slot = gSpecialVar_0x8004;
    u16 target = SPECIES_NONE;
    const struct Evolution *evolutions;
    unsigned i;
    bool32 applied = FALSE;
    Script_RequestEffects(SCREFF_V1 | SCREFF_SAVE | SCREFF_HARDWARE);
    fee = ScriptReadWord(ctx);
    gSpecialVar_Result = PBTradeBackCheck(slot, fee, &target);
    if (gSpecialVar_Result != PB_TRADEBACK_READY)
        return;
    mon = &gPlayerParty[slot];
    before = *mon;
    // Apply ONLY the native condition list that passed the trade-mode check.
    // DO_EVO on earlier unsuccessful candidates can consume an item before a
    // later condition rejects them. The original native CHECK_EVO handles
    // challenge limits and Everstone; no earlier failed path is committed.
    evolutions = GetSpeciesEvolutions(GetMonData(mon, MON_DATA_SPECIES));
    for (i = 0; evolutions[i].method != EVOLUTIONS_END; ++i)
    {
        if (evolutions[i].method == EVO_TRADE && evolutions[i].targetSpecies == target
         && DoesMonMeetAdditionalConditions(mon, evolutions[i].params, NULL, PARTY_SIZE, NULL, CHECK_EVO))
        {
            applied = DoesMonMeetAdditionalConditions(mon, evolutions[i].params, NULL, PARTY_SIZE, NULL, DO_EVO);
            break;
        }
    }
    if (!applied)
    {
        // No supported trade condition consumes a bag item. Restore the exact
        // party record if the native second check changes or declines the target.
        *mon = before;
        gSpecialVar_Result = PB_TRADEBACK_INVALID;
        return;
    }
    // After confirmation only; no fee, record or held-item mutation on refusal.
    // The engine consumes the intended evolution item, then evolves this very
    // same slot. Returning a full party is legal because no slot is added.
    RemoveMoney(&gSaveBlock1Ptr->money, fee);
    gCB2_AfterEvolution = PBCreatureTradeBackReturn;
    ScriptContext_Stop();
    ctx->waitAfterCallNative = TRUE;
    BeginEvolutionScene(mon, target, FALSE, slot);
}
#endif
`;
