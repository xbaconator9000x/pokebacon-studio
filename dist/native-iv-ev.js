import {discoverSummaryOptions,summaryWrites} from './native-summary-patch.js';
export const IV_EV_ROM_ID='numeric-iv-ev-summary';
const ROW={id:IV_EV_ROM_ID,label:'Numeric IV/EV summary (native)',min:0,max:1,
 description:'View numeric IVs and EVs in the in-game Pokémon Summary. Open Skills and press A to switch between Stats, IVs and EVs. This does not modify Pokémon or save data.'};
const SHOULDER='View numeric IVs and EVs in the in-game Pokémon Summary. Open Skills, then press R for IVs, L for EVs and Start to go back to the stats. In the L/R button setting, Start steps through IVs, EVs and stats instead. This does not modify Pokémon or save data.';
export function findNumericIvEv(rom){const hit=discoverSummaryOptions(rom)?.[0];return hit?.p?[{...ROW,description:/^BP[RG]E:/.test(hit.p.game)?SHOULDER:ROW.description,address:hit.p.hooks[0].address,sites:hit.p.hooks.length+1,value:hit.value}]:[];}
export const numericIvEvWrites=(rom,values)=>summaryWrites(rom,values,IV_EV_ROM_ID,0);
