// Optional single-hook fishing on reviewed US Hoenn cartridge layouts.
// The stock Fishing_CheckMoreDots/Fishing9 routine increments tStep after the
// first successful button press. Only skip the subsequent round checks; leave
// the bite test, reel timeout, early cancellation, rod and encounter code alone.
const layouts = [
  {code:'BPEE', revision:0, start:0x8cbfc, table:0x4975b0, fingerprint:'10b583b0041c174968460c225cf2e4fb00f0b4f92089013020812020215e2222a05e814217db012917dce2f7d1fc0004000c64215af2d6ff2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0754908'},
  {code:'AXVE', revision:1, start:0x5a66c, table:0x30fd20, fingerprint:'10b583b0041c174968460c2288f14cf800f07af92089013020812020215e2222a05e814217db012917dce6f705fc0004000c642186f13efc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc084720fd3008'},
  {code:'AXPE', revision:2, start:0x5a670, table:0x30fcb0, fingerprint:'10b583b0041c174968460c2288f112f800f07af92089013020812020215e2222a05e814217db012917dce6f703fc0004000c642186f104fc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0fc3008'},
];
const ID='simple-fishing', OFFSET=0x1a;
const ORIGINAL=0x2020; // movs r0, #32
const SIMPLE=0xe01e; // b.n +0x40 -> return FALSE, after tStep++
const u16=(b,a)=>b[a]|b[a+1]<<8;
const bytePattern=h=>Uint8Array.from(h.match(/../g),v=>parseInt(v,16));
const chance=Uint8Array.of(0,0,0,0,40,0,10,0,70,0,30,0);
function identify(rom) {
  if (!(rom instanceof Uint8Array) || rom.length < 0xc0) return null;
  const code=String.fromCharCode(...rom.subarray(0xac,0xb0));
  const l=layouts.find(l=>l.code===code && l.revision===rom[0xbc]);
  if(!l) return null;
  const expected=bytePattern(l.fingerprint),address=l.start+OFFSET;
  if(l.start+expected.length>rom.length||l.table+chance.length>rom.length) return null;
  if(!expected.every((v,i)=>i===OFFSET||i===OFFSET+1||rom[l.start+i]===v)) return null;
  if(!chance.every((v,i)=>rom[l.table+i]===v)) return null;
  const instruction=u16(rom,address);
  if(instruction!==ORIGINAL&&instruction!==SIMPLE)return null;
  return {address,value:instruction===SIMPLE?1:0};
}
export function findSimpleFishing(rom) {
  const s=identify(rom);
  return s?[{id:ID,label:'Simplified fishing',description:'Only one successful A press after a bite is needed, even with Good or Super Rod. The original timing window, missed bites and fishing encounter tables stay unchanged.',unit:'0 = original, 1 = one hook',min:0,max:1,value:s.value,address:s.address,sites:1}]:[];
}
export function simpleFishingWrites(rom,values={}) {
  if(!Object.hasOwn(values,ID))return [];
  const s=identify(rom),value=values[ID];
  if(!s)throw Error('Simplified fishing is not verified for this ROM.');
  if(!Number.isInteger(value)||value<0||value>1)throw Error('Simplified fishing must be 0 or 1.');
  if(value===s.value)return [];
  const instruction=value?SIMPLE:ORIGINAL;
  return [{address:s.address,bytes:Uint8Array.of(instruction&255,instruction>>>8)}];
}
