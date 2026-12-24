"""Read-only proof for the fictional EE native generalized held-rule witness."""
import importlib,json,sys,struct
from pathlib import Path
m=importlib.import_module('verify-ee-held-form')
root=Path(sys.argv[1]); names=['base','leaf','leaf-cold','taken','draco','snag','final','final-cold']
result={n:m.inspect(root/(n+'.private.sav')) for n in names}
mons={n:r['party'][0] for n,r in result.items()}
assert result['leaf']==result['leaf-cold'] and result['final']==result['final-cold']
assert all(v['species']==399 for v in mons.values())
assert [mons[n]['heldItem'] for n in names]==[0,214,214,0,263,874,0,0]
assert mons['base']==mons['taken']==mons['final']==mons['final-cold']
assert [mons[n]['maxHP'] for n in names]==[21,22,22,21,21,21,21,21]
assert mons['leaf']['stats']!=mons['base']['stats']
for k in ['otPersonalityDigest','level','moves','metLevel','metLocation','pokeball','evs','ivs']:
 assert len({str(v[k]) for v in mons.values()})==1,k
# Verify complete item quantities, all mons' XP, and read-only cold Flash.
for n in names:
 b=(root/(n+'.private.sav')).read_bytes(); sections={}
 for off in range(0,2*0xe000,0x1000):
  s=b[off:off+0x1000];i,c,sig,counter=struct.unpack_from('<HHII',s,0xff4)
  if sig==0x08012025 and counter==result[n]['counter']:sections[i]=s
 s=sections[1];key=struct.unpack_from('<I',sections[0],0xac)[0]
 bag={i:q^(key&65535) for i,q in struct.iter_unpack('<HH',s[0x560:0x560+30*4]) if i}
 expected={i:int(i!=mons[n]['heldItem']) for i in (214,263,874)}
 assert {i:bag.get(i,0) for i in expected}==expected,(n,bag,expected)
 raw=s[0x238:0x238+100];pid,ot=struct.unpack_from('<II',raw)
 plain=b''.join(struct.pack('<I',u^pid^ot) for u, in struct.iter_unpack('<I',raw[32:80]));g=plain[12*m.OFFS[0][pid%24]:12*(m.OFFS[0][pid%24]+1)]
 result[n]['experience']=struct.unpack_from('<I',g,4)[0]&0x1fffff
 result[n]['reviewedItemQuantities']=expected
assert len({r['experience'] for r in result.values()})==1
print(json.dumps(result,indent=2))
