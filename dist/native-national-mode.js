// Optional native new-game National Pokédex unlock, verified US engine revisions.
// A six-byte epilogue is replaced with BL EnableNationalPokedex + a branch
// to a byte-identical epilogue. The old stack restoration and all new-game
// initialization still run. No allocated code or save-file mutation.
const variants=[
['BPRE',0,0x54b48,0x6e22c,0x54bb4,'70bc01bc0047','19f070fb32e0',['8b5c2eb8fcffd7d9','4cab579c662bf0b6','5461077b32dcc419','bf06db6410f771c1']],
['BPRE',1,0x54b5c,0x6e240,0x54bc8,'70bc01bc0047','19f070fb32e0',['089146f2e535b284','022e1956f6004f6e','5461077b32dcc419','bfc4361939e76c73']],
['BPGE',1,0x54b5c,0x6e240,0x54bc8,'70bc01bc0047','19f070fb32e0',['2be4228aae6fb754','91a211f7bd4921a2','5461077b32dcc419','c241f81ca300681d']],
['BPEE',0,0x845a4,0x9d3e8,0x848cc,'30bc01bc0047','18f020ff90e1',['b0c9fc185fb73b06','0e32eef86772d1fd','6c911faeec194c86','f02d3aa310bb3b3d']],
['AXVE',1,0x52f56,0x69110,0x5320c,'30bc01bc0047','16f0dbf857e1',['8a265a3f1dfd9607','de1f7801d134baa1','46004144866e1bb5','98c8cdbd4e771904']],
['AXPE',2,0x52f56,0x69114,0x5320c,'30bc01bc0047','16f0ddf857e1',['4abba8f92e8e6443','2f9b02ddf2f3c513','a065dead3ebcdf03','98c8cdbd4e771904']]];
const id='national-mode-new-game', hex=s=>Uint8Array.from(s.match(/../g).map(x=>parseInt(x,16))),eq=(r,a,b)=>a>=0&&a+b.length<=r.length&&b.every((x,i)=>r[a+i]===x);
function hash(r,a,n){if(a<0||a+n>r.length)return '';let v=0xcbf29ce484222325n;for(let i=a;i<a+n;i++)v=BigInt.asUintN(64,(v^BigInt(r[i]))*0x100000001b3n);return v.toString(16).padStart(16,'0');}
function match(r){if(!(r instanceof Uint8Array)||r.length<0xc0)return null;for(const [code,ver,a,t,e,stock,patched,guards] of variants){if(String.fromCharCode(...r.subarray(0xac,0xb0))!==code||r[0xbc]!==ver)continue;if([[a-256,256],[a+6,40],[t,64],[e-16,24]].some(([o,n],i)=>hash(r,o,n)!==guards[i]))continue;const before=hex(stock),after=hex(patched);if(!eq(r,e,before))continue;const value=eq(r,a,before)?0:eq(r,a,after)?1:null;if(value!==null)return {a,before,after,value};}return null;}
export function findNationalMode(r){const p=match(r);return p?[{id,label:'National Pokédex from the start',unit:'0 = normal, 1 = enabled',min:0,max:1,value:p.value,address:p.a,sites:1,description:'New games only. Calls the game’s native National Pokédex unlock after normal new-game initialization. Does not give the Pokédex early or change unrelated story requirements.'}]:[];}
export function nationalModeWrites(r,values){if(!Object.hasOwn(values||{},id))return [];const p=match(r),v=values[id];if(!p)throw Error('This ROM has no verified National Mode new-game hook.');if(v!==0&&v!==1)throw Error('National Mode must be 0 or 1.');return v===p.value?[]:[{address:p.a,bytes:v?p.after:p.before}];}
