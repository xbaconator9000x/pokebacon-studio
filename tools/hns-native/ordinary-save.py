#!/usr/bin/env python3
"""Exact reviewed local H&S source export: native normal Save and fresh Continue.

No proprietary ROM or save is bundled. The fixture is a fictional earlier
native New Bark checkpoint. A separate process loads only newly written Flash.
"""
import argparse
import ctypes as C
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

ROM = 'b4d5541bb1d10d51c8554747e8ec709a52fff8aa7b132995a5b80e2c3afd6b70'
CORE = '1ebfd9fe60ead75a5f949b617775a38febffd0cc13ac4f0eef14ab9cc1b6602f'
FIXTURE = 'ed9c651aa19139495d3f629177f7f1077df2541bb539354f8cf8db59c23fdc83'
SCENE = '7305162ef2aad016f0199f558d68f78e733bd82a75a61251f93155f43cd74ba2'
def sha(b):return hashlib.sha256(b).hexdigest()

def native(rom,core,flash,save):
    U,V,S=C.c_uint,C.c_void_p,C.c_size_t
    g=C.CDLL(str(core.resolve())); keys=set(); pix=0; last=None
    @C.CFUNCTYPE(C.c_bool,U,V)
    def env(cmd,p):
        nonlocal pix
        if cmd==10:pix=C.cast(p,C.POINTER(C.c_int))[0];return pix in (0,1,2)
        if cmd==3:C.cast(p,C.POINTER(C.c_bool))[0]=False;return True
        return False
    @C.CFUNCTYPE(None,V,U,U,S)
    def video(p,w,h,stride):
        nonlocal last
        if p and (w,h)==(240,160):last=(C.string_at(p,stride*h),stride,pix)
    @C.CFUNCTYPE(None)
    def poll():pass
    @C.CFUNCTYPE(C.c_int16,U,U,U,U)
    def key(port,device,index,button):return int(port==0 and device==1 and not index and button in keys)
    @C.CFUNCTYPE(None,C.c_int16,C.c_int16)
    def audio(l,r):pass
    @C.CFUNCTYPE(S,V,S)
    def batch(p,n):return n
    for n,cb in [('environment',env),('video_refresh',video),('input_poll',poll),('input_state',key),('audio_sample',audio),('audio_sample_batch',batch)]:getattr(g,'retro_set_'+n)(cb)
    class Game(C.Structure):_fields_=[('path',C.c_char_p),('data',V),('size',S),('meta',V)]
    g.retro_init();raw=C.create_string_buffer(rom.read_bytes());game=Game(str(rom.resolve()).encode(),C.cast(raw,V),rom.stat().st_size,None)
    g.retro_load_game.restype=C.c_bool;g.retro_get_memory_size.restype=S;g.retro_get_memory_data.restype=V
    if not g.retro_load_game(C.byref(game)):raise ValueError('Core refused reviewed ROM')
    def act(seq):
        ids=dict(start=3,a=8,down=5)
        for item in seq.split():
            k,n=item.split('=');keys.clear()
            if k!='idle':keys.add(ids[k])
            for _ in range(int(n)):g.retro_run()
        keys.clear()
    def scene():
        # Static central crop deliberately excludes the animated water, flowers
        # and temporary notification. Compare the actual house/player/path.
        b,stride,p=last;out=bytearray()
        for y in range(35,117):
            for x in range(70,151):
                if p==1:
                    z=struct.unpack_from('<I',b,y*stride+x*4)[0];out.extend(((z>>16)&255,(z>>8)&255,z&255))
                else:
                    z=struct.unpack_from('<H',b,y*stride+x*2)[0];shift,mask=(11,63) if p==2 else (10,31)
                    out.extend((((z>>shift)&31)*255//31,((z>>5)&mask)*255//mask,(z&31)*255//31))
        return sha(out)
    try:
        addr,n=g.retro_get_memory_data(0),g.retro_get_memory_size(0)
        if not addr or n!=131072 or len(flash)!=n:raise ValueError('Expected native 128 KiB Flash')
        C.memmove(addr,flash,n)
        act('idle=1500 start=8 idle=90 a=8 idle=180')
        if save:
            act('down=17 idle=40 start=8 idle=30 down=1 idle=12 down=1 idle=12 down=1 idle=12 a=1 idle=120 a=1 idle=180 a=1 idle=1200')
        else:act('idle=120')
        s=scene();f=C.string_at(addr,n)
        if s!=SCENE:raise ValueError('Native post-save location does not match the reviewed scene')
        if save and f==flash:raise ValueError('Native Save did not write Flash')
        if not save and f!=flash:raise ValueError('Cold Continue altered Flash')
        return f
    finally:g.retro_unload_game();g.retro_deinit()

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('rom',type=Path);p.add_argument('core',type=Path);p.add_argument('fixture',type=Path);p.add_argument('--cold',action='store_true');a=p.parse_args()
    if sha(a.rom.read_bytes())!=ROM or sha(a.core.read_bytes())!=CORE:raise ValueError('Unreviewed local ROM/core; revalidate oracle first')
    original=a.fixture.read_bytes()
    if a.cold:
        native(a.rom,a.core,original,False)
        print(json.dumps({'cold_continue':True,'flash_unchanged':True,'scene':SCENE}));return
    if sha(original)!=FIXTURE:raise ValueError('Expected exact fictional H&S fixture')
    new=native(a.rom,a.core,original,True)
    with tempfile.TemporaryDirectory(prefix='pb-hns-native-') as temp:
        flash=Path(temp)/'fictional.sav';flash.write_bytes(new)
        result=subprocess.run([sys.executable,__file__,str(a.rom),str(a.core),str(flash),'--cold'],check=True,capture_output=True,text=True,timeout=120)
        proof=json.loads(result.stdout)
        if proof!={'cold_continue':True,'flash_unchanged':True,'scene':SCENE}:raise ValueError('Cold native proof missing')
    if sha(a.fixture.read_bytes())!=FIXTURE:raise ValueError('Original fixture changed')
    print('PASS_HNS_ORDINARY_SAVE_CONTINUE native_flash=131072 original_unchanged=1 cold_scene_identical=1')
if __name__=='__main__':main()
