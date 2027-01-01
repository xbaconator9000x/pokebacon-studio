// Exact reviewed in-game trade repair. Never changes link-trade callers.
// The native wireless implementation already selects 8004 and the PC sentinel;
// the wired branch incorrectly treats table ID 8005 as a party index.
export const NATIVE_TRADE_C='src/trade.c';
export const OLD_TRADE_WIRED=`        TradeMons(gSpecialVar_0x8005, 0);
        gCB2_AfterEvolution = CB2_InGameTrade;
        evoTarget = GetEvolutionTargetSpecies(&gPlayerParty[gSelectedTradeMonPositions[TRADE_PLAYER]], EVO_MODE_TRADE, ITEM_NONE, &gEnemyParty[0], NULL, CHECK_EVO);
        if (evoTarget != SPECIES_NONE)
        {
            GetEvolutionTargetSpecies(&gPlayerParty[gSelectedTradeMonPositions[TRADE_PLAYER]], EVO_MODE_TRADE, ITEM_NONE, &gEnemyParty[0], NULL, DO_EVO);
            TradeEvolutionScene(&gPlayerParty[gSelectedTradeMonPositions[TRADE_PLAYER]], evoTarget, sTradeAnim->monSpriteIds[TRADE_PARTNER], gSelectedTradeMonPositions[TRADE_PLAYER]);
        }`;
// Use the verified wireless implementation, with a slot guard. Existing PC
// post-evolution persistence is deliberately not changed or promised here.
export const NEW_TRADE_WIRED=`        // PokéBacon: native in-game trade slot is 8004, table ID is 8005.
        if (gSpecialVar_0x8004 >= PARTY_SIZE && gSpecialVar_0x8004 != PC_MON_CHOSEN)
        {
            sTradeAnim->state++;
            break;
        }
        TradeMons(gSpecialVar_0x8004, 0);
        gCB2_AfterEvolution = CB2_InGameTrade;
        struct Pokemon *canEvolveMon;
        if (gSpecialVar_0x8004 == PC_MON_CHOSEN)
            canEvolveMon = &gEnemyParty[TRADEMON_FROM_PC];
        else
            canEvolveMon = &gPlayerParty[gSpecialVar_0x8004];
        evoTarget = GetEvolutionTargetSpecies(canEvolveMon, EVO_MODE_TRADE, ITEM_NONE, &gEnemyParty[0], NULL, CHECK_EVO);
        if (evoTarget != SPECIES_NONE)
        {
            GetEvolutionTargetSpecies(canEvolveMon, EVO_MODE_TRADE, ITEM_NONE, &gEnemyParty[0], NULL, DO_EVO);
            TradeEvolutionScene(canEvolveMon, evoTarget, sTradeAnim->monSpriteIds[TRADE_PARTNER], gSpecialVar_0x8004);
        }`;
export const OLD_TRADE_NAME=`    GetMonData(&gPlayerParty[gSpecialVar_0x8005], MON_DATA_NICKNAME, nickname);
    StringCopy_Nickname(gStringVar1, nickname);`;
export const NEW_TRADE_NAME=`    // Native transaction's selected slot, not the table ID.
    if (gSpecialVar_0x8004 == PC_MON_CHOSEN)
        GetMonData(&gEnemyParty[TRADEMON_FROM_PC], MON_DATA_NICKNAME, nickname);
    else if (gSpecialVar_0x8004 < PARTY_SIZE)
        GetMonData(&gPlayerParty[gSpecialVar_0x8004], MON_DATA_NICKNAME, nickname);
    else
        StringCopy(nickname, GetSpeciesName(inGameTrade->species));
    StringCopy_Nickname(gStringVar1, nickname);`;
const swaps=[[OLD_TRADE_WIRED,NEW_TRADE_WIRED],[OLD_TRADE_NAME,NEW_TRADE_NAME]];
export function originalNativeTradeSource(text){
 if(swaps.every(([a,b])=>text.split(a).length===2&&!text.includes(b)))return text;
 if(swaps.every(([a,b])=>!text.includes(a)&&text.split(b).length===2))return swaps.reduce((s,[a,b])=>s.replace(b,a),text);
 throw Error('Native in-game trade implementation changed outside the reviewed slot repair.');
}
export function fixedNativeTradeSource(text){return swaps.reduce((s,[a,b])=>s.replace(a,b),originalNativeTradeSource(text));}
