#!/usr/bin/env python3
"""Opt-in native regression using the owner's local ROM/save and existing runner.
No production saves are modified. The positive phase explicitly seeds one
existing Mankey's friendship on a disposable diagnostic save; native UI still
must perform the gift. Use the natural early Cerulean PC save for both phases.
"""
import argparse,hashlib,importlib.util,os,re,struct,sys,time
from pathlib import Path
a=argparse.ArgumentParser();a.add_argument('phase',choices=('locked','positive','cold'));a.add_argument('--input-save',type=Path,required=True);a.add_argument('--output-save',type=Path);a.add_argument('--legacy-upper-left',action='store_true',help='Reproduce the earlier native proof only; corrected room defaults to upper-right.');q=a.parse_args()
D=Path(os.environ['NATIVE_ROOM_QA_DIR']);S=Path(os.environ['NATIVE_ROOM_QA_SOURCE']);sys.path.insert(0,str(D));from nativeqa import Game
spec=importlib.util.spec_from_file_location('converter',os.environ['NATIVE_ROOM_QA_CONVERTER']);c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
rom=S/'pokepikayellow.gba';mp=S/'pokepikayellow.map';tag='melanie-'+q.phase+'-'+str(time.time_ns());sha=lambda x:hashlib.sha256(x).hexdigest();src=q.input_save;orig=src.read_bytes()
if q.output_save:assert not q.output_save.exists()
O=[0,0,0,0,0,0,1,1,2,3,2,3,1,1,2,3,2,3,1,1,2,3,2,3]
def decode(b):
 pid,ot=struct.unpack_from('<II',b);key=struct.pack('<I',pid^ot)*12;d=bytearray(x^y for x,y in zip(b[32:80],key))
 assert sum(struct.unpack('<24H',d))&65535==struct.unpack_from('<H',b,28)[0]
 gr=O[pid%24]*12;return pid,ot,gr,d,key
def mon(b):
 pid,ot,gr,d,key=decode(b);return (struct.unpack_from('<H',d,gr)[0]&2047,pid,ot,d[gr+9],b[84] if len(b)>84 else None)
def banks(raw):return [c.load_bank(raw,k,c.SIG1,c.sizes1) for k in range(2)]
def latest(raw):return max((b for b in banks(raw) if b['state']=='complete'),key=lambda b:b['generation'])
def seed_friendship():
 out=bytearray(orig)
 for b in banks(orig):
  if b['state']!='complete':continue
  _,sb,_,_=c.payload(b,c.sizes1,1);i=0x23c+2*100;assert sb[0x238]>2
  raw=bytearray(sb[i:i+80]);pid,ot,gr,d,key=decode(raw);assert (pid,ot)==(2406670415,937820160) and mon(raw)[0]==56
  before=bytes(d);d[gr+9]=255;assert before[:gr+9]==d[:gr+9] and before[gr+10:]==d[gr+10:]
  raw[32:80]=bytes(x^y for x,y in zip(d,key));struct.pack_into('<H',raw,28,sum(struct.unpack('<24H',d))&65535)
  p=b['phys'][1]*c.SECTOR;out[p+i:p+i+80]=raw;struct.pack_into('<H',out,p+4086,c.checksum(out[p:p+c.SECTOR],c.sizes1[1]))
 for old,new in zip(banks(orig),banks(out)):
  assert old['state']==new['state']
  if old['state']!='complete':continue
  assert old['generation']==new['generation'];x,y=c.payload(old,c.sizes1,1),c.payload(new,c.sizes1,1);i=0x23c+200
  assert x[0]==y[0] and x[2:]==y[2:] and x[1][:i]==y[1][:i] and x[1][i+80:]==y[1][i+80:]
  p1,o1,g1,d1,_=decode(x[1][i:i+80]);p2,o2,g2,d2,_=decode(y[1][i:i+80]);assert (p1,o1,g1)==(p2,o2,g2) and d1[:g1+9]==d2[:g2+9] and d1[g1+10:]==d2[g2+10:] and d2[g2+9]==255
 dst=D/(tag+'.diagnostic-friendship.sav')
 with dst.open('xb') as f:f.write(out)
 print('DIAGNOSTIC friendship-only 255 on existing Mankey, native bank checksums verified:',sha(orig),sha(out));return dst
if q.phase=='positive':src=seed_friendship()
symbols={}
for l in mp.read_text().splitlines():
 m=re.match(r'\s*(0x[0-9a-fA-F]+)\s+([A-Za-z_]\w*)\s*$',l)
 if m:symbols[m[2]]=int(m[1],16)
for k in ['gSaveBlock1Ptr','gSaveBlock3Ptr','gPlayerParty','gPlayerPartyCount','gObjectEvents']:assert k in symbols,k
g=Game(rom,src,tag)
def u32(x):return struct.unpack('<I',g.read(x,4))[0]
def loc():return struct.unpack('<hhbb',g.read(u32(symbols['gSaveBlock1Ptr'])+4,6))
def party():return [g.read(symbols['gPlayerParty']+i*100,100) for i in range(g.read(symbols['gPlayerPartyCount'],1)[0])]
def flag():
 ext=g.read(u32(symbols['gSaveBlock3Ptr']),1624);mark=struct.pack('<I',0x50594631);i=ext.find(mark);assert i>=0 and ext.count(mark)==1
 return bool(ext[i+4+(0xF70-0xE70)//8]&1)
def actors():
 data=g.read(symbols['gObjectEvents'],16*36);rows={}
 for i in range(16):
  b=data[i*36:(i+1)*36]
  if not b[0]&1 or b[9:11]!=bytes([2,72]) or b[8] not in (1,2,3,4):continue
  def coords(o):return tuple(v-7 for v in struct.unpack_from('<hh',b,o))
  rows[b[8]]=(coords(12),coords(16),b[6],b[24]&15,b[25]&15,b[25]>>4)
 return rows
def shot(n):
 g.shot(tag+'-'+n);print('native screenshot',D/(tag+'-'+n+'.png'))
keys={'A':1,'B':2,'START':8,'R':16,'L':32,'U':64,'D':128,'SELECT':4}
def tapseq(s):
 for v in s.split():
  m=re.fullmatch(r'([A-Z]+)(?:\*(\d+))?',v);assert m,v
  k,n=m[1],int(m[2] or 1)
  if k=='W':assert n<=1800;g.frame(0,n)
  else:
   assert k in keys and n<=40
   for _ in range(n):g.tap(keys[k],20)
def prompt(label,check):
 print(label,flush=True)
 while True:
  print('loc',loc(),'flag',flag(),'party',list(map(mon,party())),'actors',actors(),flush=True);shot('screen')
  s=input('actual native keys, e.g. U R*4 A W*120, DONE, QUIT > ').upper().strip()
  if s=='QUIT':raise RuntimeError('Operator stopped')
  if s=='DONE':
   if check():return
   print('Required state not reached');continue
  tapseq(s)
def inside():return loc()[2:]==(72,2)
def verify_room(expect_bulba):
 rows=actors();want={1,3,4}|({2} if expect_bulba else set());assert set(rows)==want,rows
 assert rows[1][0]==rows[1][1]==(6,2) and rows[1][2]==8
 seat,face=((4,4),(10,4,0,0)) if q.legacy_upper_left else ((7,4),(9,3,0,0))
 assert rows[4][0]==rows[4][1]==seat and rows[4][2:]==face,rows[4]
 if expect_bulba:assert rows[2][0]==rows[2][1]==(7,2) and rows[2][2]==8
 assert rows[3][0]==(1,4) and rows[3][2]==2 and rows[3][4:]==(1,1)
 assert 0<=rows[3][1][0]<=2 and 3<=rows[3][1][1]<=5
 return rows[3][1]
try:
 g.boot()
 if not inside():
  prompt('From early Cerulean Center (7,4), use its normal mat exit. From outside (22,20) go L*3 U*2 L*4 then U through the real (15,17) house door.',inside)
 assert flag()==(q.phase=='cold')
 if q.phase!='cold':
  seen=set()
  for i in range(12):
   seen.add(verify_room(True))
   if i in (0,5,11):shot('room-'+str(i))
   g.frame(0,120)
  assert len(seen)>=2,seen;print('PASS native actors and bounded Oddish wandering',seen)
  before=party()
  if q.phase=='locked':assert max(mon(x)[3] for x in before)<255
  else:assert any(mon(x)[3]==255 for x in before)
  if q.phase=='locked':
   prompt('Approach caretaker from (6,3), face north, interact. Observe the max-friendship refusal and dismiss text.',lambda:inside() and not flag() and len(party())==len(before) and 2 in actors())
   print('PASS refusal state; operator must verify actual dialogue')
  else:
   prompt('Approach caretaker from (6,3), face north, interact, choose No, dismiss text.',lambda:inside() and not flag() and len(party())==len(before) and 2 in actors())
   print('PASS decline state; operator must verify actual dialogue')
   prompt('Talk again; choose Yes and wait for native receipt and dialogue dismissal.',lambda:inside() and flag() and 2 not in actors())
   after=party();assert len(after)==len(before)+1 and mon(after[-1])[0]==1 and mon(after[-1])[-1]==10
   assert [mon(x)[:3] for x in after[:-1]]==[mon(x)[:3] for x in before]
   print('PASS native gift, new Bulbasaur Lv10 and hide flag',mon(after[-1]));verify_room(False);shot('gift-complete')
 elif q.phase=='cold':
  verify_room(False);before=party()
  prompt('Talk again to caretaker, observe post-gift dialogue, then dismiss.',lambda:inside() and flag() and 2 not in actors() and party()==before)
  print('PASS cold once-only state');shot('cold-complete')
 if q.output_save:
  prompt('Use actual START menu Save, confirm and return to field.',inside);g.frame(0,120)
finally:g.close()
assert sha(q.input_save.read_bytes())==sha(orig)
if q.output_save:
 raw=g.s.read_bytes();assert latest(raw)['generation']>latest(orig)['generation']
 with q.output_save.open('xb') as f:f.write(raw)
 print('PASS ordinary save:',sha(raw),q.output_save)
