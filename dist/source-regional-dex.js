// Reviewed Heart & Soul HGSS Pokédex UI profile. Only this translation unit
// changes; engine regional helpers, save data and gameplay rules stay intact.
import {sourceText,sourceBytes} from './source-archive.js';
import {crc32} from './zip.js';
const PATH='src/pokedex_plus_hgss.c';
const ID=PATH+'::POKEBACON_MAP_REGIONAL_DEX_UI';
const BASE=0x738de29b, ENABLED=0x5a61923a;
const SUMMARY_PATH='src/pokemon_summary_screen.c';
const SUMMARY_ID=SUMMARY_PATH+'::POKEBACON_MAP_SUMMARY_DEX_UI';
const SUMMARY_BASE=0xa19beb9b, SUMMARY_ENABLED=0xfc769e9a;
const summaryEdits=[
 [
  "#include \"region_map.h\"",
  "#include \"region_map.h\"\n#include \"regions.h\"",
  1
 ],
 [
  "static void PrintNotEggInfo(void)\n{",
  "// PokeBacon: only the visible regional portrait number follows the map.\n// National-mode numbering, egg display, capture and save semantics are native.\nstatic u16 GetDisplayedSummaryDexNumber(u16 species)\n{\n    if (!IS_HNS || IsNationalPokedexEnabled())\n        return SpeciesToPokedexNum(species);\n\n    enum NationalDexOrder national = SpeciesToNationalPokedexNum(species);\n    u32 number, limit;\n    if (!national || national > NATIONAL_DEX_COUNT)\n        return 0;\n    switch (GetCurrentRegion())\n    {\n    case REGION_KANTO:\n        number = NationalToKantoOrder(national);\n        limit = KANTO_DEX_COUNT - 1;\n        break;\n    case REGION_HOENN:\n        number = NationalToHoennOrder(national);\n        limit = HOENN_DEX_COUNT - 1;\n        break;\n    default: // Johto fallback, matching the reviewed regional Pok\u00e9dex UI.\n        number = NationalToJohtoOrder(national);\n        limit = JOHTO_DEX_COUNT - 1;\n        break;\n    }\n    return number <= limit ? number : 0;\n}\n\nstatic void PrintNotEggInfo(void)\n{",
  1
 ],
 [
  "u16 dexNum = SpeciesToPokedexNum(summary->species);",
  "u16 dexNum = GetDisplayedSummaryDexNumber(summary->species);",
  1
 ]
];
const EXPECTED={
 'include/regions.h':{GetCurrentRegion:0x244724db,GetRegionForSectionId:0x911ec3c9},
 'src/pokemon.c':{NationalToKantoOrder:0xdfec9978,NationalToHoennOrder:0xc1428d24,NationalToJohtoOrder:0xe970a654,KantoToNationalOrder:0x966ffef2,HoennToNationalOrder:0x885d5cdf,JohtoToNationalOrder:0xa7b47c93,NationalToRegionalOrder:0x45bf94d2,NationalToObtainableOrder:0xedcc2ff2},
 'src/pokedex.c':{GetKantoPokedexCount:0x27182c87,GetJohtoPokedexCount:0x012077b4,GetHoennPokedexCount:0xa95b770b},
};
const normalized=s=>s.replaceAll('\r\n','\n');
const fingerprint=s=>crc32(sourceBytes(s))>>>0;
const text=(files,path)=>files.has(path)?normalized(sourceText(files.get(path))):'';
// The exact anchors also cover native list creation, sorting, search and sprite
// rendering. Reversal uses the same reviewed transformations in reverse order.
const edits = [
 [
  "#include \"region_map.h\"",
  "#include \"region_map.h\"\n#include \"regions.h\"",
  1
 ],
 [
  "#include \"randomizer.h\"\n",
  "#include \"randomizer.h\"\n\n\n// PokeBacon: map-aware regional list presentation. Does not change native\n// evolution, capture, trade, professor rating or save flag semantics.\nstatic enum Region GetDisplayedDexRegion(void)\n{\n    if (!IS_HNS)\n        return REGION_NONE;\n    enum Region region = GetCurrentRegion();\n    if (region == REGION_KANTO || region == REGION_HOENN)\n        return region;\n    return REGION_JOHTO; // No separate regional table for other covered map regions.\n}\n\nstatic u32 DisplayedRegionalDexSize(void)\n{\n    if (!IS_HNS)\n        return REGIONAL_DEX_COUNT;\n    switch (GetDisplayedDexRegion())\n    {\n    case REGION_KANTO: return KANTO_DEX_COUNT - 1;\n    case REGION_HOENN: return HOENN_DEX_COUNT - 1;\n    default: return JOHTO_DEX_COUNT - 1;\n    }\n}\n\nstatic enum NationalDexOrder DisplayedRegionalToNational(u32 num)\n{\n    if (!IS_HNS)\n        return RegionalToNationalOrder(num);\n    if (!num || num > DisplayedRegionalDexSize())\n        return NATIONAL_DEX_NONE;\n    switch (GetDisplayedDexRegion())\n    {\n    case REGION_KANTO: return KantoToNationalOrder(num);\n    case REGION_HOENN: return HoennToNationalOrder(num);\n    default: return JohtoToNationalOrder(num);\n    }\n}\n\nstatic u32 NationalToDisplayedRegional(enum NationalDexOrder num)\n{\n    u32 result;\n    if (!IS_HNS)\n        return NationalToRegionalOrder(num);\n    if (!num || num > NATIONAL_DEX_COUNT)\n        return 0;\n    switch (GetDisplayedDexRegion())\n    {\n    case REGION_KANTO: result = NationalToKantoOrder(num); break;\n    case REGION_HOENN: result = NationalToHoennOrder(num); break;\n    default: result = NationalToJohtoOrder(num); break;\n    }\n    return result <= DisplayedRegionalDexSize() ? result : 0;\n}\n\nstatic u32 GetDisplayedRegionalCount(u8 caseID)\n{\n    if (!IS_HNS)\n        return GetRegionalPokedexCount(caseID);\n    switch (GetDisplayedDexRegion())\n    {\n    case REGION_KANTO: return GetKantoPokedexCount(caseID);\n    case REGION_HOENN: return GetHoennPokedexCount(caseID);\n    default: return GetJohtoPokedexCount(caseID);\n    }\n}\n\nstatic bool32 IsDisplayedDexMember(enum NationalDexOrder num, bool32 regional)\n{\n    // Keep the existing National/obtainable membership exactly as imported.\n    if (!IS_HNS || !regional)\n        return NationalToObtainableOrder(num) != 0 || NationalToRegionalOrder(num) != 0;\n    return NationalToDisplayedRegional(num) != 0;\n}\n\n#if IS_HNS\nSTATIC_ASSERT(OBTAINABLE_DEX_COUNT >= KANTO_DEX_COUNT - 1, PBDexKantoListCapacity);\nSTATIC_ASSERT(OBTAINABLE_DEX_COUNT >= HOENN_DEX_COUNT - 1, PBDexHoennListCapacity);\nSTATIC_ASSERT(OBTAINABLE_DEX_COUNT >= JOHTO_DEX_COUNT - 1, PBDexJohtoListCapacity);\n#endif\n",
  1
 ],
 [
  "GetRegionalPokedexCount(FLAG_GET_",
  "GetDisplayedRegionalCount(FLAG_GET_",
  4
 ],
 [
  "temp_dexCount = REGIONAL_DEX_COUNT;",
  "temp_dexCount = DisplayedRegionalDexSize();",
  2
 ],
 [
  "temp_dexNum = RegionalToNationalOrder(i + 1);",
  "temp_dexNum = DisplayedRegionalToNational(i + 1);\n                if (IS_HNS && !temp_dexNum)\n                {\n                    sPokedexView->pokedexList[i].dexNum = 0xFFFF;\n                    sPokedexView->pokedexList[i].seen = FALSE;\n                    sPokedexView->pokedexList[i].owned = FALSE;\n                    continue;\n                }",
  1
 ],
 [
  "(NationalToObtainableOrder(temp_dexNum) != 0 || NationalToRegionalOrder(temp_dexNum) != 0)",
  "IsDisplayedDexMember(temp_dexNum, temp_isHoennDex)",
  5
 ],
 [
  "dexNum = NationalToRegionalOrder(dexNum);",
  "dexNum = NationalToDisplayedRegional(dexNum);",
  1
 ],
 [
  "value = NationalToRegionalOrder(num);",
  "value = NationalToDisplayedRegional(num);",
  2
 ],
 [
  "    for (i = sPokedexView->pokemonListCount; i < OBTAINABLE_DEX_COUNT; i++)\n    {",
  "    // A new map region may not contain any of the player's registered species.\n    // Keep one unknown numerical entry navigable; actual searches still yield zero.\n    if (IS_HNS && temp_isHoennDex && !sPokedexView->pokemonListCount)\n    {\n        sPokedexView->pokedexList[0].dexNum = DisplayedRegionalToNational(1);\n        sPokedexView->pokedexList[0].seen = FALSE;\n        sPokedexView->pokedexList[0].owned = FALSE;\n        sPokedexView->pokemonListCount = 1;\n    }\n\n    for (i = sPokedexView->pokemonListCount; i < OBTAINABLE_DEX_COUNT; i++)\n    {",
  1
 ],
 [
  "        CreatePokedexList(sPokedexView->dexMode, sPokedexView->dexOrder);\n        m4aMPlayVolumeControl",
  "        CreatePokedexList(sPokedexView->dexMode, sPokedexView->dexOrder);\n        if (IS_HNS && sPokedexView->dexMode == DEX_MODE_HOENN && sPokedexView->selectedPokemon >= sPokedexView->pokemonListCount)\n            sPokedexView->selectedPokemon = 0;\n        m4aMPlayVolumeControl",
  1
 ],
 [
  "        if (page == PAGE_MAIN)\n            CreatePokedexList(sPokedexView->dexMode, sPokedexView->dexOrder);",
  "        if (page == PAGE_MAIN)\n        {\n            CreatePokedexList(sPokedexView->dexMode, sPokedexView->dexOrder);\n            if (IS_HNS && sPokedexView->dexMode == DEX_MODE_HOENN && sPokedexView->selectedPokemon >= sPokedexView->pokemonListCount)\n                sPokedexView->selectedPokemon = 0;\n        }",
  1
 ],
 [
  "    else\n        sprite->y2 = sPokedexView->selectedPokemon * 120 / (sPokedexView->pokemonListCount - 1);",
  "    else\n        sprite->y2 = sPokedexView->pokemonListCount > 1\n            ? sPokedexView->selectedPokemon * 120 / (sPokedexView->pokemonListCount - 1) : 0;",
  1
 ],
 [
  "    if ((!IsNationalPokedexEnabled() || sPokedexView->dexMode == DEX_MODE_HOENN) && (page == PAGE_MAIN || page == PAGE_SEARCH_RESULTS))\n    {",
  "    if ((!IsNationalPokedexEnabled() || sPokedexView->dexMode == DEX_MODE_HOENN) && (page == PAGE_MAIN || page == PAGE_SEARCH_RESULTS))\n    {\n        u16 displayedSeen = IS_HNS ? GetDisplayedRegionalCount(FLAG_GET_SEEN) : sPokedexView->seenCount;\n        u16 displayedOwned = IS_HNS ? GetDisplayedRegionalCount(FLAG_GET_CAUGHT) : sPokedexView->ownCount;",
  1
 ],
 [
  "sPokedexView->seenCount / 100;",
  "displayedSeen / 100;",
  1
 ],
 [
  "(sPokedexView->seenCount % 100) / 10;",
  "(displayedSeen % 100) / 10;",
  1
 ],
 [
  "(sPokedexView->seenCount % 100) % 10;",
  "(displayedSeen % 100) % 10;",
  1
 ],
 [
  "sPokedexView->ownCount / 100;",
  "displayedOwned / 100;",
  1
 ],
 [
  "(sPokedexView->ownCount % 100) / 10;",
  "(displayedOwned % 100) / 10;",
  1
 ],
 [
  "(sPokedexView->ownCount % 100) % 10;",
  "(displayedOwned % 100) % 10;",
  1
 ],
 [
  "static const struct SearchOptionText sDexOrderOptions[] =",
  "static const u8 sPBDexKantoTitle[] = _(\"KANTO DEX\");\nstatic const u8 sPBDexHoennTitle[] = _(\"HOENN DEX\");\nstatic const u8 sPBDexKantoDescription[] = _(\"KANTO region's POKéDEX\");\nstatic const u8 sPBDexHoennDescription[] = _(\"HOENN region's POKéDEX\");\nstatic const struct SearchOptionText sPBDexKantoMode[] =\n{\n    [DEX_MODE_HOENN] = {sPBDexKantoDescription, sPBDexKantoTitle},\n    [DEX_MODE_NATIONAL] = {gText_DexNatDescription, gText_DexNatTitle},\n    {},\n};\nstatic const struct SearchOptionText sPBDexHoennMode[] =\n{\n    [DEX_MODE_HOENN] = {sPBDexHoennDescription, sPBDexHoennTitle},\n    [DEX_MODE_NATIONAL] = {gText_DexNatDescription, gText_DexNatTitle},\n    {},\n};\nstatic const struct SearchOptionText *GetDisplayedDexModes(void)\n{\n    switch (GetDisplayedDexRegion())\n    {\n    case REGION_KANTO: return sPBDexKantoMode;\n    case REGION_HOENN: return sPBDexHoennMode;\n    default: return sDexModeOptions;\n    }\n}\nstatic const struct SearchOptionText sDexOrderOptions[] =",
  1
 ],
 [
  "texts = sSearchOptions[menuItem].texts;",
  "texts = menuItem == SEARCH_MODE ? GetDisplayedDexModes() : sSearchOptions[menuItem].texts;",
  1
 ],
 [
  "const struct SearchOptionText *texts = sSearchOptions[gTasks[taskId].tMenuItem].texts;",
  "u8 menuItem = gTasks[taskId].tMenuItem;\n    const struct SearchOptionText *texts = menuItem == SEARCH_MODE ? GetDisplayedDexModes() : sSearchOptions[menuItem].texts;",
  1
 ],
 [
  "sDexModeOptions[searchParamId].title",
  "GetDisplayedDexModes()[searchParamId].title",
  1
 ],
 [
  "static const struct SpriteTemplate sHoennDexSeenOwnNumberSpriteTemplate =",
  "// These two original compact headings use the native interface palette.\n#define TAG_PB_REGIONAL_HEADING 4099\nstatic const u8 sPBDexKantoHeading[] = {\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF0, 0x00, 0xF0, 0x00, 0xF0, 0x04, 0x0F, 0xF4, 0xF0, 0xF4, 0x40, 0xF0, 0xF0, 0x0F, 0x04, 0xF0,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xFF, 0x0F, 0xF0, 0x00, 0x40, 0xF4, 0xF0, 0x0F, 0x04, 0xF0, 0xF4, 0x4F, 0xFF, 0xFF, 0xF4, 0xF4,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF0, 0xF0, 0xFF, 0xFF, 0xF0, 0x04, 0xF4, 0x44, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0x00, 0xFF, 0x0F, 0x00, 0xF4, 0x40, 0xF4, 0x00, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04,\n    0xF0, 0xF4, 0x00, 0xF0, 0xF0, 0x04, 0x0F, 0xF0, 0xF0, 0x04, 0xF0, 0xF0, 0x00, 0x04, 0x00, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0x44, 0xF4, 0xF4, 0x04, 0x04, 0xF0, 0xF4, 0x04, 0x04, 0xF0, 0xF4, 0x04, 0x04, 0x00, 0x04, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xFF, 0x04, 0xF0, 0x04, 0xFF, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0x00, 0x04, 0x00, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0xF0, 0x04, 0x00, 0xFF, 0x0F, 0x04, 0x00, 0x40, 0x44, 0x00,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00\n};\nstatic const u8 sPBDexHoennHeading[] = {\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF0, 0x00, 0xF0, 0x00, 0xF0, 0x04, 0xF0, 0xF4, 0xF0, 0x04, 0xF0, 0xF4, 0xF0, 0xFF, 0xFF, 0xF4,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xFF, 0x0F, 0xF0, 0xFF, 0x40, 0xF4, 0xF0, 0x44, 0x04, 0xF0, 0xF4, 0x04, 0x04, 0xF0, 0xF4, 0xFF,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xFF, 0xF0, 0x00, 0xF0, 0x44, 0xF4, 0x0F, 0xF0, 0x00, 0xF0, 0x4F, 0xF0, 0x0F, 0xF0, 0xF4, 0xF0,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF0, 0x00, 0xF0, 0x00, 0xF4, 0x0F, 0xF0, 0x04, 0xF4, 0x4F, 0xF0, 0x04, 0xF4, 0xF4, 0xF0, 0x04,\n    0xF0, 0x44, 0xF4, 0xF4, 0xF0, 0x04, 0xF0, 0xF4, 0xF0, 0x04, 0xF0, 0x04, 0x00, 0x04, 0x00, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0x04, 0xF0, 0xF4, 0x44, 0x04, 0xF0, 0xF4, 0x04, 0xFF, 0x0F, 0xF4, 0xFF, 0x40, 0x44, 0x00, 0x44,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0x44, 0xF0, 0x04, 0xFF, 0x00, 0xF0, 0x04, 0xFF, 0xFF, 0xF0, 0x04, 0xF0, 0x44, 0x04, 0x04, 0x00,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,\n    0xF4, 0x04, 0xFF, 0x04, 0xF4, 0x04, 0xFF, 0x04, 0xF4, 0x04, 0xF0, 0x04, 0x04, 0x04, 0x00, 0x04,\n    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00\n};\nstatic const union AnimCmd sPBDexHeadingAnim[] = { ANIMCMD_FRAME(0, 30), ANIMCMD_END };\nstatic const union AnimCmd *const sPBDexHeadingAnims[] = { sPBDexHeadingAnim };\nstatic const struct SpriteTemplate sPBDexHeadingTemplate =\n{\n    .tileTag = TAG_PB_REGIONAL_HEADING,\n    .paletteTag = TAG_DEX_INTERFACE,\n    .oam = &sOamData_InterfaceText,\n    .anims = sPBDexHeadingAnims,\n    .callback = SpriteCB_SeenOwnInfo,\n};\n\nstatic void CreateDisplayedDexHeading(s16 x, s16 y)\n{\n    enum Region region = GetDisplayedDexRegion();\n    if (!IS_HNS || region == REGION_JOHTO)\n    {\n        CreateSprite(&sHoennNationalTextSpriteTemplate, x, y, 1);\n    }\n    else\n    {\n        struct SpriteSheet sheet = {\n            region == REGION_KANTO ? sPBDexKantoHeading : sPBDexHoennHeading,\n            sizeof(sPBDexKantoHeading), TAG_PB_REGIONAL_HEADING\n        };\n        LoadSpriteSheet(&sheet);\n        CreateSprite(&sPBDexHeadingTemplate, x, y, 1);\n    }\n}\n\nstatic const struct SpriteTemplate sHoennDexSeenOwnNumberSpriteTemplate =",
  1
 ],
 [
  "        CreateSprite(&sHoennNationalTextSpriteTemplate, LIST_RIGHT_SIDE_TEXT_X, 40 - LIST_RIGHT_SIDE_TEXT_Y_OFFSET - 6, 1);",
  "        CreateDisplayedDexHeading(LIST_RIGHT_SIDE_TEXT_X, 40 - LIST_RIGHT_SIDE_TEXT_Y_OFFSET - 6);",
  2
 ]
];
export const regionalDexPatchEdits=()=>edits.map(e=>[...e]);
export function transformRegionalDexText(code,enabled){
 const list=enabled?edits:edits.slice().reverse();
 for(const [old,next,count] of list){
  const a=enabled?old:next,b=enabled?next:old;
  if(code.split(a).length!==count+1)throw Error('The reviewed HGSS Pokédex source anchors changed.');
  code=code.replaceAll(a,()=>b);
 }
 return code;
}
function readProfile(files,engine){
 if(engine!=='pokeemerald'||!files.has(PATH))return null;
 const flags=text(files,'include/constants/global.h'),config=text(files,'include/config/pokedex_plus_hgss.h'),mk=text(files,'Makefile'),constants=text(files,'include/constants/pokedex.h');
 if(!/#elif defined\(POKEMON_HNS\)\n[ \t]*#define GAME_VERSION \(VERSION_EMERALD\)\n[ \t]*#define IS_FRLG 0\n[ \t]*#define IS_HNS 1/.test(flags)
  ||!/^#define POKEDEX_PLUS_HGSS[ \t]+TRUE\b/m.test(config)
  ||!mk.includes('GAME_VERSION')||!mk.includes('POKEMON_HNS')
  ||!['KANTO','HOENN','JOHTO'].every(region=>new RegExp('^#define '+region+'_DEX_COUNT \\(.*? \\+ 1\\)$','m').test(constants)))return null;
 for(const [file,functions] of Object.entries(EXPECTED)){
  const code=text(files,file);
  for(const [name,hash] of Object.entries(functions)){
   const matches=[...code.matchAll(new RegExp('^[^\\n]+\\b'+name+'\\([^\\n]*\\)\\n\\{[\\s\\S]*?^\\}','gm'))];
   if(matches.length!==1||fingerprint(matches[0][0])!==hash)return null;
  }
 }
 const original=sourceText(files.get(PATH)),code=normalized(original),hash=fingerprint(code);
 if(hash!==BASE&&hash!==ENABLED)return null;
 const value=hash===ENABLED;
 try{if(fingerprint(transformRegionalDexText(code,!value))!==(value?BASE:ENABLED))return null;}catch{return null;}
 return {original,code,value};
}
export const regionalSummaryPatchEdits=()=>summaryEdits.map(e=>[...e]);
export function transformRegionalSummaryText(code,enabled){
 const list=enabled?summaryEdits:summaryEdits.slice().reverse();
 for(const [old,next,count] of list){
  const a=enabled?old:next,b=enabled?next:old;
  if(code.split(a).length!==count+1)throw Error('The reviewed summary source anchors changed.');
  code=code.replaceAll(a,()=>b);
 }
 return code;
}
function readSummaryProfile(files,engine,dex){
 if(!dex||!files.has(SUMMARY_PATH))return null;
 // The global helpers remain native, but verify the exact semantics that
 // this UI delegates in National mode and species-to-national conversion.
 const pokemon=text(files,'src/pokemon.c');
 for(const [name,hash] of Object.entries({SpeciesToPokedexNum:0xc013640c,SpeciesToNationalPokedexNum:0x40ca03c9})){
  const matches=[...pokemon.matchAll(new RegExp('^[^\\n]+\\b'+name+'\\([^\\n]*\\)\\n\\{[\\s\\S]*?^\\}','gm'))];
  if(matches.length!==1||fingerprint(matches[0][0])!==hash)return null;
 }
 const original=sourceText(files.get(SUMMARY_PATH)),code=normalized(original),hash=fingerprint(code);
 if(hash!==SUMMARY_BASE&&hash!==SUMMARY_ENABLED)return null;
 const value=hash===SUMMARY_ENABLED;
 try{if(fingerprint(transformRegionalSummaryText(code,!value))!==(value?SUMMARY_BASE:SUMMARY_ENABLED))return null;}catch{return null;}
 return {original,code,value};
}
export function regionalDexOptions(files,engine){
 const a=readProfile(files,engine);
 const rows=a?[{id:ID,path:PATH,name:'POKEBACON_MAP_REGIONAL_DEX_UI',label:'Regional Pokédex follows the map',category:'Interface',
 description:'HGSS Pokédex UI only. Uses the current map’s Kanto, Johto or Hoenn roster. National mode unchanged.',
 details:'Reviewed Heart & Soul source profile. Regional list, numbering, seen/owned totals, sorting, search and heading follow the current map. Regions without their own table use Johto. Cross-evolutions, professor ratings, trades, capture rules and save flags stay unchanged. Rebuild to apply.',
 type:'boolean',value:a.value,locked:false}]:[];
 const summary=readSummaryProfile(files,engine,a);
 if(summary) rows.push({id:SUMMARY_ID,path:SUMMARY_PATH,name:'POKEBACON_MAP_SUMMARY_DEX_UI',label:'Pokémon summary number follows the map',category:'Interface',
 description:'Matches the map-aware regional Pokédex number; requires Regional Pokédex follows the map.',
 details:'Reviewed Heart & Soul summary UI only. Kanto, Johto and Hoenn use their existing regional order, with Johto fallback. A species absent from the local roster displays the native question marks. National mode and eggs remain unchanged; rebuild to apply.',
 type:'boolean',value:summary.value,locked:false});
 return rows;
}
export const isRegionalDexOption=id=>id===ID||id===SUMMARY_ID;
export function applyRegionalDexOption(files,engine,changes={}){
 const hasDex=Object.hasOwn(changes,ID),hasSummary=Object.hasOwn(changes,SUMMARY_ID);
 if(!hasDex&&!hasSummary)return files;
 if((hasDex&&typeof changes[ID]!=='boolean')||(hasSummary&&typeof changes[SUMMARY_ID]!=='boolean'))throw Error('Invalid regional Pokédex setting.');
 const a=readProfile(files,engine);
 if(!a)throw Error('Regional Pokédex requires the reviewed Heart & Soul HGSS source profile.');
 const s=readSummaryProfile(files,engine,a);
 if(hasSummary&&!s)throw Error('Summary regional numbering requires the reviewed Heart & Soul summary source profile.');
 if(hasDex&&!changes[ID]&&!s&&text(files,SUMMARY_PATH).includes('GetDisplayedSummaryDexNumber'))throw Error('Disable the map-aware summary feature in its reviewed source before disabling the regional Pokédex.');
 const dexValue=hasDex?changes[ID]:a.value,summaryValue=hasSummary?changes[SUMMARY_ID]:s?.value;
 if(summaryValue&&!dexValue)throw Error('Pokémon summary number follows the map requires Regional Pokédex follows the map.');
 if(a.value===dexValue&&(!s||s.value===summaryValue))return files;
 const out=new Map(files);
 if(a.value!==dexValue){
  const changed=transformRegionalDexText(a.code,dexValue);
  if(fingerprint(changed)!==(dexValue?ENABLED:BASE))throw Error('Unexpected regional Pokédex output.');
  out.set(PATH,sourceBytes(a.original.includes('\r\n')?changed.replaceAll('\n','\r\n'):changed));
 }
 if(s&&s.value!==summaryValue){
  const changed=transformRegionalSummaryText(s.code,summaryValue);
  if(fingerprint(changed)!==(summaryValue?SUMMARY_ENABLED:SUMMARY_BASE))throw Error('Unexpected regional summary output.');
  out.set(SUMMARY_PATH,sourceBytes(s.original.includes('\r\n')?changed.replaceAll('\n','\r\n'):changed));
 }
 return out;
}
