import ctypes as C,hashlib,struct,sys,os
from pathlib import Path
from PIL import Image
rom=Path(os.environ['PB_ROM']);core=Path(os.environ['PB_CORE']);out=Path(os.environ['PB_OUT']);out.mkdir(exist_ok=True,parents=True)
expected=os.environ['PB_ROM_SHA'];assert hashlib.sha256(rom.read_bytes()).hexdigest()==expected
g=C.CDLL(str(core));U,V,S=C.c_uint,C.c_void_p,C.c_size_t;keys=set();fmt=0;last=None
@C.CFUNCTYPE(C.c_bool,U,V)
def env(op,p):
 global fmt
 if op==10:fmt=C.cast(p,C.POINTER(C.c_int))[0];return fmt in (0,1,2)
 if op==3:C.cast(p,C.POINTER(C.c_bool))[0]=False;return True
 return False
@C.CFUNCTYPE(None,V,U,U,S)
def video(p,w,h,pitch):
 global last
 if p and (w,h)==(240,160):last=(C.string_at(p,pitch*h),pitch,fmt)
@C.CFUNCTYPE(None)
def poll():pass
@C.CFUNCTYPE(C.c_int16,U,U,U,U)
def key(port,device,index,button):return int(port==0 and device==1 and not index and button in keys)
@C.CFUNCTYPE(None,C.c_int16,C.c_int16)
def audio(l,r):pass
@C.CFUNCTYPE(S,V,S)
def batch(p,n):return n
for n,cb in [('environment',env),('video_refresh',video),('input_poll',poll),('input_state',key),('audio_sample',audio),('audio_sample_batch',batch)]:getattr(g,'retro_set_'+n)(cb)
g.retro_init();g.retro_load_game.restype=C.c_bool;g.retro_get_memory_size.restype=S;g.retro_get_memory_data.restype=V;g.retro_serialize_size.restype=S;g.retro_serialize.restype=g.retro_unserialize.restype=C.c_bool
class Game(C.Structure):_fields_=[('path',C.c_char_p),('data',V),('size',S),('meta',V)]
data=rom.read_bytes();buf=C.create_string_buffer(data);game=Game(str(rom).encode(),C.cast(buf,V),len(data),None);assert g.retro_load_game(C.byref(game))
flash=Path(os.environ['PB_FLASH']).read_bytes(); assert len(flash)==g.retro_get_memory_size(0); C.memmove(g.retro_get_memory_data(0),flash,len(flash))
def act(seq):
 ids=dict(start=3,a=8,b=0,up=4,down=5,left=6,right=7)
 for pair in seq.split():
  k,n=pair.split('=');keys.clear()
  if k!='idle':keys.add(ids[k])
  for _ in range(int(n)):g.retro_run()
 keys.clear()
def snap(name):
 b,pitch,fmt=last;pixels=bytearray()
 for y in range(160):
  for x in range(240):
   if fmt==1:
    z=struct.unpack_from('<I',b,y*pitch+x*4)[0];pixels.extend(((z>>16)&255,(z>>8)&255,z&255))
   else:
    z=struct.unpack_from('<H',b,y*pitch+x*2)[0];shift,mask=(11,63) if fmt==2 else (10,31);pixels.extend((((z>>shift)&31)*255//31,((z>>5)&mask)*255//mask,(z&31)*255//31))
 Image.frombytes('RGB',(240,160),bytes(pixels)).save(out/(name+'.png'))
def state(name):
 b=C.create_string_buffer(g.retro_serialize_size());assert g.retro_serialize(b,len(b));(out/(name+'.state')).write_bytes(b.raw)
if len(sys.argv)>1 and sys.argv[1]!='new':
 b=(out/(sys.argv[1]+'.state')).read_bytes();assert g.retro_unserialize(C.create_string_buffer(b),len(b));act('idle=2')
else:act('idle=1000 start=1 idle=100 a=1 idle=150')
for i,seq in enumerate(sys.argv[2:]):
 act(seq);snap(f'step{i}');state(f'step{i}');print(i,seq,flush=True)
if len(sys.argv)==2:snap('start');state('start')
n=g.retro_get_memory_size(0); (out/'native-flash.private.sav').write_bytes(C.string_at(g.retro_get_memory_data(0),n))
g.retro_unload_game();g.retro_deinit()
