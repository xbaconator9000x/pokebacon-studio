"""Read-only checks of private native box and newly allocated hold-item fixtures."""
import importlib,sys,struct,hashlib,json
from pathlib import Path
m=importlib.import_module('verify-ee-held-form')
root=Path(sys.argv[1])
def sections(p):
 data=p.read_bytes(); banks={}
 for off in range(0,2*0xe000,0x1000):
  s=data[off:off+0x1000];i,c,sig,cnt=struct.unpack_from('<HHII',s,0xff4)
  if sig==0x08012025 and i<14:banks.setdefault(cnt,{})[i]=s
 counter=max(k for k,v in banks.items() if len(v)==14);return banks[counter]
def bag(s):
 key=struct.unpack_from('<I',s[0],0xac)[0];return {i:q^(key&65535) for i,q in struct.iter_unpack('<HH',s[1][0x560:0x560+30*4]) if i}
def dex(s):
 # Offsets from exact arm-none-eabi GCC probe of __builtin_offsetof SaveBlock1 fields.
 b=b''.join(s[i][:0xf80] for i in range(1,5));return b[13720:13849],b[13849:13978]
def flags(s,no):return [int(bool(f[(no-1)//8]&(1<<((no-1)%8)))) for f in dex(s)]
base=root/'native-witness/base.private.sav';held=root/'native-witness/leaf.private.sav';taken=root/'native-witness/taken.private.sav';boxed=root/'box-witness/boxed.private.sav';bc=root/'box-witness/boxed-cold.private.sav';withdrawn=root/'box-witness/withdrawn.private.sav';ch=root/'custom-witness/custom-held.private.sav';chc=root/'custom-witness/custom-held-cold.private.sav';cf=root/'custom-witness/custom-final.private.sav';cfc=root/'custom-witness/custom-final-cold.private.sav'
for a,b in [(boxed,bc),(ch,chc),(cf,cfc)]:assert a.read_bytes()==b.read_bytes()
raw=sections(held)[1][0x238:0x238+80];bs=sections(boxed);storage=b''.join(bs[i][:0xf80] for i in range(5,14));assert storage[4:84]==raw and bs[1][0x234]==1
original=m.inspect(base)['party'][0]; restored=next(z for z in m.inspect(withdrawn)['party'] if z['species']==399);assert original==restored
assert bag(bs).get(214,0)==0 and bag(sections(withdrawn)).get(214)==1
assert dex(sections(base))==dex(sections(held))==dex(sections(taken))==dex(sections(ch))==dex(sections(cf));assert dex(bs)==dex(sections(withdrawn));
for p in [base,held,taken,boxed,withdrawn,ch,cf]:assert flags(sections(p),399)==[1,1] and flags(sections(p),470)==[0,0]
assert flags(bs,261)==[1,1]
assert m.inspect(ch)['party'][0]['heldItem']==875 and bag(sections(ch)).get(875,0)==0
assert m.inspect(cf)['party'][0]==original and bag(sections(cf)).get(875,0)==1
result={'boxRecord80BytesExact':True,'withdrawnParty100BytesExact':True,'coldFlashExact':['boxed','custom-held','custom-final'],'dexUnchangedAcrossHeldAndTake':True,'dexUnchangedAcrossBoxRemovalAndWithdrawal':True,'bidoofSeenCaught':[1,1],'leafeonSeenCaught':[0,0],'newCustomItemHeldId':875,'customBagQuantityAfterTake':1,'restoredOriginalParty100BytesExact':True,'sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (base,held,taken,boxed,bc,withdrawn,ch,chc,cf,cfc)}}
print(json.dumps(result,indent=2))
