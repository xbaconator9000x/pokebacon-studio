import {discoverSummaryOptions,summaryWrites} from './native-summary-patch.js';
export const NATURE_ROM_ID='nature-stat-colours';
const ROW={id:NATURE_ROM_ID,label:'Nature stat colours (native)',min:0,max:1,description:'On the in-game Pokémon Summary Stats page, a boosted stat value is red and a lowered value is blue. Neutral natures, HP, IVs and EVs remain unchanged. Does not modify Pokémon, saves or shared palettes.'};
export function findNatureColours(rom){const hit=discoverSummaryOptions(rom)?.[1];return hit?.p?[{...ROW,address:hit.p.hooks[0].address,sites:hit.p.hooks.length+1,value:hit.value}]:[];}
export const natureColourWrites=(rom,values)=>summaryWrites(rom,values,NATURE_ROM_ID,1);
