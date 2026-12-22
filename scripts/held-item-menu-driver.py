import ctypes as c
import sys,struct,os
from pathlib import Path
from PIL import Image
import numpy as np
core_path,rom_path,probe_str,folder,*save = sys.argv[1:]
folder=Path(folder);folder.mkdir(exist_ok=True,parents=True)
lib=c.CDLL(str(Path(core_path).resolve()))
V,U,S=c.c_void_p,c.c_uint,c.c_size_t
cb=c.CFUNCTYPE
fmt=0;frame=None;pressed=set()
@cb(c.c_bool,U,V)
def env(cmd,p):
    global fmt
    if cmd==10:fmt=c.cast(p,c.POINTER(c.c_int))[0];return True
    if cmd==3:c.cast(p,c.POINTER(c.c_bool))[0]=False;return True
    return False
@cb(None,V,U,U,S)
def video(p,w,h,pitch):
    global frame
    if p:frame=(c.string_at(p,pitch*h),w,h,pitch,fmt)
@cb(None)
def poll():pass
@cb(c.c_int16,U,U,U,U)
def keys(port,device,index,button):return int(port==0 and button in pressed)
@cb(S,V,S)
def batch(data,count):return count
@cb(None,c.c_int16,c.c_int16)
def audio(*args):pass
for name,fn in [('environment',env),('video_refresh',video),('input_poll',poll),('input_state',keys),('audio_sample',audio),('audio_sample_batch',batch)]:getattr(lib,'retro_set_'+name)(fn)
lib.retro_init()
class Game(c.Structure):_fields_=[('path',c.c_char_p),('data',V),('size',S),('meta',c.c_char_p)]
rom=Path(rom_path).resolve();raw=c.create_string_buffer(rom.read_bytes());game=Game(str(rom).encode(),c.cast(raw,V),rom.stat().st_size,None)
lib.retro_load_game.restype=c.c_bool;assert lib.retro_load_game(c.byref(game))
lib.retro_get_memory_data.restype=V;lib.retro_get_memory_size.restype=S
flash,size=lib.retro_get_memory_data(0),lib.retro_get_memory_size(0);assert flash and size==131072
if save:
    data=Path(save[0]).read_bytes();assert len(data)==size;c.memmove(flash,data,size)
else:c.memset(flash,255,size)
lib.retro_serialize_size.restype=S;lib.retro_serialize.restype=c.c_bool
n=lib.retro_serialize_size();snap=c.create_string_buffer(n);probe=0x21000+int(probe_str,0)-0x02000000
buttons={'b':0,'select':2,'start':3,'up':4,'down':5,'left':6,'right':7,'a':8,'l':10,'r':11}
i=0
def run(n,key=None):
    global pressed
    pressed={buttons[key]} if key else set()
    for _ in range(n):lib.retro_run()
def output():
    global i
    if not frame: return
    b,w,h,pitch,fmt=frame
    if fmt==1:
        a=np.frombuffer(b,'<u4').reshape(h,pitch//4)[:,:w];rgb=np.stack([(a>>16)&255,(a>>8)&255,a&255],-1)
    else:
        a=np.frombuffer(b,'<u2').reshape(h,pitch//2)[:,:w].astype(np.uint32);shift,mask=(11,63) if fmt==2 else (10,31);rgb=np.stack([((a>>shift)&31)*255//31,((a>>5)&mask)*255//mask,(a&31)*255//31],-1)
    dest=folder/f'{i:03d}.png';Image.fromarray(rgb.astype('uint8')).resize((480,320),Image.Resampling.NEAREST).save(dest)
    assert lib.retro_serialize(snap,n)
    vals=struct.unpack_from('<4I',snap,probe)
    print(f'{dest} observed={vals}',flush=True);i+=1
run(600);output()
for line in sys.stdin:
    line=line.strip()
    if not line:continue
    if line=='quit':break
    if line.startswith('flash '):
        p=Path(line[6:]);p.write_bytes(c.string_at(flash,size));print('Flash saved',p,size,flush=True);continue
    for token in line.split():
        key,sep,frames=token.partition(':')
        if key=='idle':run(int(frames or '60'));continue
        run(int(frames or '1'),key);run(20)
    output()
lib.retro_unload_game();lib.retro_deinit()
