"""Read-only exact stock Ruby/Sapphire native Flash verification."""
import hashlib,json,struct,sys
from pathlib import Path
def inspect(path):
 b=Path(path).read_bytes();assert len(b)==131072
 banks=[]
 for bank in range(2):
  sections={};counters=set()
  for off in range(bank*0xe000,(bank+1)*0xe000,0x1000):
   s=b[off:off+0x1000];i,c,sig,ctr=struct.unpack_from('<HHII',s,0xff4)
   if sig==0x08012025 and i<14:sections[i]=(s,c);counters.add(ctr)
  if len(sections)==14 and len(counters)==1:banks.append((next(iter(counters)),sections))
 counter,ss=max(banks)
 for i,n in enumerate([0x890,0xf80,0xf80,0xf80,0xc40]+[0xf80]*8+[0x7d0]):
  s,cs=ss[i];v=sum(struct.unpack('<'+'I'*(n//4),s[:n]))&0xffffffff
  assert (v+(v>>16))&65535==cs,(i,cs,v)
 sb=b''.join(ss[i][0][:0xf80] for i in range(1,5));s2=ss[0][0]
 bag={i:q for i,q in struct.iter_unpack('<HH',sb[0x560:0x5b0]) if i}
 magic,token=struct.unpack_from('<II',s2,0x580)
 return {'sha256':hashlib.sha256(b).hexdigest(),'counter':counter,'bag':bag,'questMagic':hex(magic),'questToken':token,'questFlags':s2[0x590],'guardDigest':hashlib.sha256(s2[0x579:0x580]+s2[0x610:0x890]).hexdigest(),'all14SectionsChecksumVerified':True}
base,yes,cold=map(inspect,sys.argv[1:4]);token=int(sys.argv[4],0)
assert base['bag'].get(13,0)==0 and yes['bag'].get(13,0)==2
assert base['questMagic']=='0x0' and yes['questMagic']=='0x31514d53' and yes['questToken']==token and yes['questFlags']&3==3
assert yes['counter']==base['counter']+1 and yes==cold
assert base['guardDigest']==yes['guardDigest']
print(json.dumps({'base':base,'afterNativeNoRetryYesSave':yes,'afterColdContinueNoSave':cold,'coldFlashByteIdentical':True},indent=2))
