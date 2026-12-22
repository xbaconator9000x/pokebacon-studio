#!/usr/bin/env python3
"""Run each stage in a private fresh mGBA libretro process; only Flash crosses stages."""
import ctypes as c
import sys
from pathlib import Path
import struct
import subprocess
import tempfile

def stage(core_path, rom_path, probe_address, stage_number, save_path):
    lib=c.CDLL(str(Path(core_path).resolve()))
    V,U,S=c.c_void_p,c.c_uint,c.c_size_t
    cb=c.CFUNCTYPE
    @cb(c.c_bool,U,V)
    def env(cmd,p):
        if cmd==10: return True
        if cmd==3: c.cast(p,c.POINTER(c.c_bool))[0]=False; return True
        return False
    @cb(None,V,U,U,S)
    def video(*args): pass
    @cb(None)
    def poll(): pass
    @cb(c.c_int16,U,U,U,U)
    def keys(*args): return 0
    @cb(S,V,S)
    def batch(data,count): return count
    @cb(None,c.c_int16,c.c_int16)
    def audio(*args): pass
    for name,fn in [('environment',env),('video_refresh',video),('input_poll',poll),
                    ('input_state',keys),('audio_sample',audio),('audio_sample_batch',batch)]:
        getattr(lib,'retro_set_'+name)(fn)
    lib.retro_init()
    class Game(c.Structure):
        _fields_=[('path',c.c_char_p),('data',V),('size',S),('meta',c.c_char_p)]
    rom=Path(rom_path).resolve()
    raw=c.create_string_buffer(rom.read_bytes())
    game=Game(str(rom).encode(),c.cast(raw,V),rom.stat().st_size,None)
    lib.retro_load_game.restype=c.c_bool
    assert lib.retro_load_game(c.byref(game))
    lib.retro_get_memory_size.restype=S
    lib.retro_get_memory_data.restype=V
    flash,size=lib.retro_get_memory_data(0),lib.retro_get_memory_size(0)
    assert flash and size==131072
    save=Path(save_path)
    if stage_number==1:
        assert not save.exists()
        c.memset(flash,255,size)
    else:
        data=save.read_bytes()
        assert len(data)==size
        c.memmove(flash,data,size)
    # mGBA's libretro state stores EWRAM at 0x21000. Observation only:
    # never load or transfer this state between processes.
    lib.retro_serialize_size.restype=S
    n=lib.retro_serialize_size()
    assert n>=0x61000
    lib.retro_serialize.restype=c.c_bool
    snapshot=c.create_string_buffer(n)
    probe=0x21000+probe_address-0x02000000
    for frame in range(1200):
        lib.retro_run()
        if frame%10: continue
        assert lib.retro_serialize(snapshot,n)
        values=struct.unpack_from('<4I',snapshot,probe)
        if values[0]: break
    assert values[0]==stage_number, (stage_number,values)
    expected=(1069,874) if stage_number==1 else (483,0)
    assert values[1:3]==expected,(stage_number,values)
    if stage_number!=1: assert values[3]==1,values
    lib.retro_run()
    before=save.read_bytes() if save.exists() else None
    data=c.string_at(flash,size)
    assert data!=b'\xff'*size
    if stage_number==3: assert data==before,'Cold check must not write save.'
    else:
        assert data!=before
        save.write_bytes(data)
    print(f'PASS fresh stage {stage_number}: species={values[1]} held={values[2]} status={values[3]} Flash={size} bytes')
    lib.retro_unload_game()
    lib.retro_deinit()

if __name__=='__main__':
    if len(sys.argv)==6:
        stage(sys.argv[1],sys.argv[2],int(sys.argv[3],0),int(sys.argv[4]),sys.argv[5])
    elif len(sys.argv)==4:
        with tempfile.TemporaryDirectory(prefix='pb-snag-private-') as directory:
            save=str(Path(directory)/'fixture.sav')
            for n in (1,2,3):
                subprocess.run([sys.executable,__file__,*sys.argv[1:],str(n),save],check=True)
    else:
        raise SystemExit('Usage: verify-held-form-cold-save.py mGBA-libretro.so disposable-probe.gba 0xPROBE_ADDRESS')
