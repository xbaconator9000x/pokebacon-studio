# Usage: PB_MGBA_CORE=/path/to/mgba_libretro.so HNS_TEST_SAVE=/path/to/PRIVATE.sav python3 SCRIPT ORIGINAL_OR_EDITED.gba PRIVATE_FRAME_DIR EXPECTED_SAVE_LOCATION_HEX --load
import ctypes as c,sys,os
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
core=c.CDLL(str(Path(os.environ['PB_MGBA_CORE']).resolve()))
def cb(rest,*args):return c.CFUNCTYPE(rest,*args)
V=c.c_void_p; U=c.c_uint; S=c.c_size_t
fmt=0;pressed=set();last=None
@cb(c.c_bool,U,V)
def env(cmd,p):
 global fmt
 if cmd==10:fmt=c.cast(p,c.POINTER(c.c_int))[0];return True
 if cmd==3:c.cast(p,c.POINTER(c.c_bool))[0]=False;return True
 return False
@cb(None,V,U,U,S)
def video(p,w,h,pitch):
 global last
 if p:last=(c.string_at(p,pitch*h),w,h,pitch,fmt)
def screen():
 b,w,h,pitch,fmt=last
 if fmt==1:
  a=np.frombuffer(b,'<u4').reshape(h,pitch//4)[:,:w]
  rgb=np.stack([(a>>16)&255,(a>>8)&255,a&255],-1)
 else:
  a=np.frombuffer(b,'<u2').reshape(h,pitch//2)[:,:w].astype(np.uint32)
  shift,mask=(11,63) if fmt==2 else (10,31)
  rgb=np.stack([((a>>shift)&31)*255//31,((a>>5)&mask)*255//mask,(a&31)*255//31],-1)
 return Image.fromarray(rgb.astype('uint8'))
@cb(None)
def poll():pass
@cb(c.c_int16,U,U,U,U)
def keys(port,device,index,button):return int(port==0 and button in pressed)
@cb(S,V,S)
def batch(data,count):return count
@cb(None,c.c_int16,c.c_int16)
def audio(l,r):pass
for n,f in [('environment',env),('video_refresh',video),('input_poll',poll),('input_state',keys),('audio_sample',audio),('audio_sample_batch',batch)]:getattr(core,'retro_set_'+n)(f)
core.retro_init()
class Game(c.Structure):_fields_=[('path',c.c_char_p),('data',V),('size',S),('meta',c.c_char_p)]
rom=Path(sys.argv.pop(1));raw=c.create_string_buffer(rom.read_bytes())
game=Game(str(rom.resolve()).encode(),c.cast(raw,V),rom.stat().st_size,None)
core.retro_load_game.restype=c.c_bool
assert core.retro_load_game(c.byref(game))
core.retro_get_memory_size.restype=S
core.retro_get_memory_data.restype=V
sram=Path(__import__('os').environ.get('HNS_TEST_SAVE','private-local-save.bin'))
if '--load' in sys.argv:
 sys.argv.remove('--load')
 p,n=core.retro_get_memory_data(0),core.retro_get_memory_size(0)
 assert p and sram.stat().st_size==n
 c.memmove(p,sram.read_bytes(),n)
core.retro_serialize_size.restype=S
core.retro_serialize.restype=c.c_bool
core.retro_unserialize.restype=c.c_bool
def state():
 n=core.retro_serialize_size();b=c.create_string_buffer(n);assert core.retro_serialize(b,n);return b.raw
def run(name,n):
 global pressed
 pressed=set() if name=='idle' else {dict(up=4,down=5,left=6,right=7,r=11,select=2,l=10,a=8,b=0,start=3)[name]}
 for j in range(n):core.retro_run()

import struct
romBytes=rom.read_bytes()
def streams():
 out=[]
 for table,length,shift,count in [(0xf63b84,576,0,8),(0xf63bb8,384,1088,8)]:
  fs=[]
  for j in range(count):
   at=struct.unpack_from('<I',romBytes,table+4*j)[0]-0x08000000+shift
   fs.append(romBytes[at:at+length])
  out.append(fs)
 return out
run('idle',620)
for k,n in [('start',1),('idle',95),('a',1),('idle',115),('a',1),('idle',120)]:run(k,n)
for _ in range(3):run('a',1);run('idle',150)
s=state();match=bytes.fromhex(sys.argv[2])
where=s.find(match,0x21000,0x61000)
print('SaveBlock1 match',hex(where),flush=True)
assert where>=0
out=Path(sys.argv[1]);out.mkdir(exist_ok=True);screen().save(out/'first.png')

banks=streams(); seen=[set(),set()]; prev=[None,None]; first=[0x4400,0x4840]; chronology=[[],[]]
for i in range(266):
 if i%2==0:screen().save(out/f'{i//2:03}.png')
 d=state()
 for j,rows in enumerate(banks):
  at=first[j]
  for k,frame in enumerate(rows):
   if d[at:at+len(frame)]!=frame:continue
   seen[j].add(k)
   if prev[j]!=k:chronology[j].append((i,k));prev[j]=k
   break
 run('idle',1)
for j,tick in enumerate((8,16)):
 distinct={bytes(x) for x in banks[j]}
 assert len(seen[j])==len(distinct)>1,(j,seen,len(distinct),chronology)
 assert len(chronology[j])>=8
 assert all(q[0]-p[0]==tick for p,q in zip(chronology[j][1:],chronology[j][2:])),chronology[j]
 expected=[banks[j].index(frame) for frame in banks[j]]
 observed=[k for i,k in chronology[j][1:]]
 assert any(all(k==expected[(off+i)%8] for i,k in enumerate(observed)) for off in range(8)),(expected,observed)
print('Native 8-slot shore and waterfall cycles at 8 and 16 ticks:', [len(k) for k in seen],flush=True)
core.retro_unload_game();core.retro_deinit()
