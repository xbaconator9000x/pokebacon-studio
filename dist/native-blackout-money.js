// Exact Emerald USA v1.0 native whiteout adapter. The stock function invokes
// RunScriptImmediately first; the restored money path is byte-exact at mode50.
// The custom Thumb path changes ONLY the wallet calculation, then rejoins the
// existing HealPlayerParty / reset / last-heal warp. No save layout change.
import {crc32} from './zip.js';
export const BLACKOUT_MONEY_ID='blackout-money-loss';
export const BLACKOUT_FORMULA=101;
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const PROFILE={size:0x1000000,crc:0x1f1c08fb,hook:0x84634,offset:0xf04000,modeAt:10,
 original:bytes('60f06efd011c4908201c60f073fd'),
 installed:bytes('014b1847c046c0460140f008c046'),
 payload:bytes('f0b42d4b00f050f805003226652e0ed06421891b4843294a002115234900904201d3801a01315208013bf7d135e0244e0127300005210022224b00f035f8012810d13000062100221e4b00f02df8002808d13000382100221a4b00f025f8b84200d907006436184b9e42e2d320b40025164e3000164b00f017f8002800d001350136144b9e42f4d308a0415dbf004f4320bc0021af4200d2e91b20000e4b00f003f8f0bc0d4b18471847c046020406090c1014191e00c04615510e0800004006ec44020219a50608444702026708000091d709086f08000029510e0843460808')};
const same=(rom,at,a)=>a.every((v,i)=>rom[at+i]===v);
const erased=(rom,at,n)=>rom.subarray(at,at+n).every(v=>v===255);
const row={id:BLACKOUT_MONEY_ID,label:'Money lost on blackout',min:0,max:101,blackoutMode:true,
 description:'Native default: lose half the wallet. No loss: retain all money. Fixed percentage: remaining balance rounds down. FireRed-style: highest valid non-egg party level × 4 × gym-badge multiplier (2, 4, 6, 9, 12, 16, 20, 25, 30). Loss is capped at the wallet. The original healing, story and respawn remain.'};
export function discoverBlackoutMoney(rom){
 const p=PROFILE;if(!rom||rom.length!==p.size||String.fromCharCode(...rom.subarray(0xac,0xb0))!=='BPEE'||rom[0xbc]!==0)return null;
 if(same(rom,p.hook,p.original)&&erased(rom,p.offset,p.payload.length)&&crc32(rom)===p.crc)return{p,value:50};
 if(!same(rom,p.hook,p.installed))return null;
 const value=rom[p.offset+p.modeAt];if(value>101||value===50)return null;
 const expected=p.payload.slice();expected[p.modeAt]=value;if(!same(rom,p.offset,expected))return null;
 const restored=rom.slice();restored.set(p.original,p.hook);restored.fill(255,p.offset,p.offset+p.payload.length);
 if(crc32(restored)!==p.crc)return null;
 return{p,value};
}
export function findBlackoutMoney(rom){const hit=discoverBlackoutMoney(rom);return hit?[{...row,address:hit.p.hook,sites:2,value:hit.value}]:[];}
export function blackoutMoneyWrites(rom,values){
 if(!Object.hasOwn(values||{},BLACKOUT_MONEY_ID))return[];
 const hit=discoverBlackoutMoney(rom);if(!hit)throw Error('Money lost on blackout is only verified for exact English Emerald 1.0.');
 const value=values[BLACKOUT_MONEY_ID],p=hit.p;if(!Number.isInteger(value)||value<0||value>101)throw Error('Choose native, no loss, 0–100%, or FireRed formula.');
 if(value===hit.value)return[];
 const payload=value===50?new Uint8Array(p.payload.length).fill(255):p.payload.slice();if(value!==50)payload[p.modeAt]=value;
 return[{address:p.hook,bytes:(value===50?p.original:p.installed).slice()},{address:p.offset,bytes:payload}];
}
