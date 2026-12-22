#!/usr/bin/env python3
"""Replay real menus in three fresh mGBA processes using only temporary Flash."""
from pathlib import Path
import subprocess,sys,tempfile

if len(sys.argv)!=4:
    raise SystemExit("Usage: verify-held-item-menu.py mGBA-libretro.so fixture.gba 0xPROBE_ADDRESS")
driver=Path(__file__).with_name("held-item-menu-driver.py")
core,rom,address=sys.argv[1:]
def run(base,steps,expected,flash=None):
    args=[sys.executable,str(driver),core,rom,address,str(base)]
    if flash: args.append(str(flash))
    result=subprocess.run(args,input="\n".join(steps+["quit"])+"\n",
                          text=True,check=True,capture_output=True)
    actual=[line for line in result.stdout.splitlines() if " observed=" in line]
    assert actual and actual[-1].endswith(str(expected)),result.stdout
    print(result.stdout,end="")
with tempfile.TemporaryDirectory(prefix="pb-held-menu-") as directory:
    base=Path(directory);held=base/"held.sav";removed=base/"removed.sav"
    run(base/"give",[
        "a idle:180 a idle:90", "start idle:90 a idle:120",
        "idle:180 a idle:120 a idle:90 a idle:90 a idle:90",
        "a idle:120 a idle:120 a idle:120 a idle:120 a idle:120 a idle:120 a idle:120",
        " ".join(["a"]*40)," ".join(["a:4"]*100),
        "a:4 idle:300 a:4 idle:180 start idle:90","idle:600 start idle:90",
        "start:4 idle:90","down a idle:90","a idle:40","right a idle:90 a idle:180",
        "a idle:60 b idle:90 b idle:90 start idle:60",
        "down down a idle:120","a idle:300","idle:600","flash "+str(held)],(1069,874,40,1))
    assert held.stat().st_size==131072 and held.read_bytes()!=b"\xff"*131072
    run(base/"take",[
        "a idle:180 a idle:90 start idle:120","a idle:300 start idle:60 a idle:90",
        "a idle:30","down a idle:30","down a idle:180","a idle:60 b idle:90 start idle:60",
        "start:4 idle:60 down a idle:90","b idle:90 start idle:60","start:4 idle:60",
        "down down a idle:120 a idle:150","idle:120 a idle:150 a idle:900",
        "flash "+str(removed)],(483,0,40,1),held)
    assert removed.stat().st_size==131072 and removed.read_bytes()!=held.read_bytes()
    run(base/"continue",[
        "a idle:180 a idle:90 start idle:120","a idle:300 start idle:60 a idle:90"],
        (483,0,40,1),removed)
    print("PASS Bag Give, native Save, cold Continue, Take, native resave and second cold Continue")
