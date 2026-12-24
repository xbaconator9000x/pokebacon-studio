"""Read-only witness for the exact EE 1.17.2 source profile, source struct offsets.
No Flash editing and no reuse of another game's save."""
import hashlib,json,struct,sys
from pathlib import Path
OFFS=((0,0,0,0,0,0,1,1,2,3,2,3,1,1,2,3,2,3,1,1,2,3,2,3),
      (1,1,2,3,2,3,0,0,0,0,0,0,2,3,1,1,3,2,2,3,1,1,3,2),
      (2,3,1,1,3,2,2,3,1,1,3,2,0,0,0,0,0,0,3,2,3,2,1,1),
      (3,2,3,2,1,1,3,2,3,2,1,1,3,2,3,2,1,1,0,0,0,0,0,0))
def digest(b):return hashlib.sha256(b).hexdigest()
def inspect(file):
 data=Path(file).read_bytes();assert len(data)==131072
 banks=[]
 for bank in range(2):
  sections={};counters=set()
  for off in range(bank*0xe000,(bank+1)*0xe000,0x1000):
   s=data[off:off+0x1000];i,c,sig,ctr=struct.unpack_from('<HHII',s,0xff4)
   if sig==0x08012025 and i<14:sections[i]=(s,c);counters.add(ctr)
  if len(sections)==14 and len(counters)==1:banks.append((next(iter(counters)),sections))
 counter,sec=max(banks)
 s,cs=sec[1];v=sum(struct.unpack('<'+'I'*(0xf80//4),s[:0xf80]))&0xffffffff;assert (v+(v>>16))&65535==cs
 count=s[0x234];assert 1<=count<=6
 party=[]
 for j in range(count):
  raw=s[0x238+j*100:0x238+(j+1)*100];pid,ot=struct.unpack_from('<II',raw)
  assert raw[19]&2 and not raw[19]&1
  plain=b''.join(struct.pack('<I',u^pid^ot) for u, in struct.iter_unpack('<I',raw[32:80]))
  assert sum(struct.unpack('<24H',plain))&65535==struct.unpack_from('<H',raw,28)[0]
  sub=[plain[12*order[pid%24]:12*(order[pid%24]+1)] for order in OFFS]
  g,a,e,m=sub
  mon={'species':struct.unpack_from('<H',g)[0]&0x7ff,'heldItem':struct.unpack_from('<H',g,2)[0]&0x3ff,'level':raw[84],'otPersonalityDigest':digest(raw[:8]),'moves':[z&0x7ff for z in struct.unpack_from('<4H',a)],'metLevel':struct.unpack_from('<H',m,2)[0]&127,'metLocation':m[1],'pokeball':struct.unpack_from('<H',g,10)[0]&63,'evs':list(e[:6]),'ivs':[(struct.unpack_from('<I',m,4)[0]>>(i*5))&31 for i in range(6)],'pokemonChecksumVerified':True,'recordDigest':digest(raw),'currentHP':struct.unpack_from('<H',raw,86)[0],'maxHP':struct.unpack_from('<H',raw,88)[0],'stats':list(struct.unpack_from('<5H',raw,90))}
  party.append(mon)
 key=struct.unpack_from('<I',sec[0][0],0xac)[0]
 bag={i:q^(key&65535) for i,q in struct.iter_unpack('<HH',s[0x560:0x560+30*4]) if i}
 return dict(flashSha256=digest(data),counter=counter,section1ChecksumVerified=True,bagSnagQty=bag.get(874,0),party=party)
if __name__=='__main__':
 results=[inspect(p) for p in sys.argv[1:]]
 if len(results)==5:
  base,held,heldCold,taken,takenCold=results
  assert held==heldCold and taken==takenCold
  before=next(m for m in base['party'] if m['species']==1573)
  form=next(m for m in held['party'] if m['species']==1574)
  after=next(m for m in taken['party'] if m['species']==1573)
  assert [before['heldItem'],form['heldItem'],after['heldItem']]==[0,874,0]
  assert [base['bagSnagQty'],held['bagSnagQty'],taken['bagSnagQty']]==[1,0,1]
  assert before['recordDigest']==after['recordDigest']
  assert [before['maxHP'],form['maxHP'],after['maxHP']]==[21,23,21]
  assert all(before[k]==form[k]==after[k] for k in ['otPersonalityDigest','level','moves','metLevel','metLocation','pokeball','evs','ivs'])
  assert [m for m in base['party'] if m is not before]==[m for m in held['party'] if m is not form]==[m for m in taken['party'] if m is not after]
 print(json.dumps(results,indent=2))
