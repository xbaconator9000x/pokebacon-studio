#!/usr/bin/env python3
"""Read-only emulator diagnostics for an isolated, rebuilt Yellow patrol ROM.
Supply a diagnostic save already standing at Pallet (23,15), near Charmander;
the existing nativeqa.Game runner clones that save, never mutates the input.
No ROM or save injection is performed by this test.
"""
import argparse, importlib.util, pathlib, re, struct, sys, time
ap=argparse.ArgumentParser()
ap.add_argument('--runner-dir', required=True, type=pathlib.Path)
ap.add_argument('--rom', required=True, type=pathlib.Path)
ap.add_argument('--map', required=True, type=pathlib.Path)
ap.add_argument('--save', required=True, type=pathlib.Path)
ap.add_argument('--pattern', choices=['loop','pingpong'], required=True)
ap.add_argument('--tag', default='patrol-reviewed')
ap.add_argument('--collision', action='store_true')
a=ap.parse_args()
assert re.fullmatch(r'[a-zA-Z0-9_-]{1,64}',a.tag)
sys.path.insert(0,str(a.runner_dir))
from nativeqa import Game
symbols=a.map.read_text()
def addr(name):
 m=re.search(r'^\s*(0x[0-9a-fA-F]+)\s+'+re.escape(name)+r'\s*$',symbols,re.M)
 assert m, name
 return int(m[1],16)
objects=addr('gObjectEvents')
expected=[(23,14),(23,13),(22,13),(22,14)] if a.pattern=='loop' else [(23,14),(23,13),(22,13),(23,13)]
g=Game(a.rom,a.save,a.tag)
def state():
 raw=g.read(objects,16*0x24)
 actors=[raw[i*0x24:(i+1)*0x24] for i in range(16)]
 active=[r for r in actors if r[0]&1]
 npc=[r for r in active if tuple(r[8:11])==(6,0,68)]
 player=[r for r in active if r[2]&1]
 assert len(npc)==len(player)==1, 'Load the diagnostic save in Pallet near Charmander'
 n,p=npc[0],player[0]
 assert n[6]==0x54, ('Unexpected movement type',n.hex())
 pos=lambda r:tuple(v-7 for v in struct.unpack_from('<hh',r,0x10))
 return pos(n),pos(p),n[0],n[0x21]
def collect(count):
 points=[]
 for _ in range(count):
  g.frame(0,4)
  n,p,flags,index=state()
  assert n in expected, ('Off-path tile',n,index)
  assert 0<=index<len(expected), ('Unexpected sequence index',index)
  assert n!=p, ('NPC overlaps player',n)
  if not points or n!=points[-1]:points.append(n)
 return points
def cycles(points):
 return any(points[i:i+len(expected)*2]==expected*2 for i in range(len(points)-len(expected)*2+1))
try:
 g.boot()
 initial=state()
 print('native map, actor, player',initial,flush=True)
 moves=collect(90)
 print('native distinct route',moves,flush=True)
 assert cycles(moves), ('Two complete native cycles not observed',moves)
 g.shot(a.tag+'-route')
 if a.collision:
  assert state()[1]==(23,15), 'Collision test needs player positioned one tile south of spawn.'
  # Reach the spawn through ordinary D-pad input only and hold it occupied.
  for _ in range(18):
   g.frame(64,16);g.frame(0,8)
   if state()[1]==(23,14):break
  assert state()[1]==(23,14), 'Could not reach the spawn tile through ordinary input'
  blocked=collect(60)
  print('blocked route while player occupies spawn',blocked,flush=True)
  assert blocked and blocked[-1]==expected[-1] and (23,14) not in blocked
  for _ in range(20):
   g.frame(0,4);assert state()[0]==expected[-1], 'Patrol did not wait at occupied target'
  g.shot(a.tag+'-player-block')
  g.frame(128,16);g.frame(0,8)
  assert state()[1]==(23,15)
  resumed=collect(90)
  assert cycles(resumed), resumed
  g.shot(a.tag+'-resumed')
 print('PASS native patrol cycles and selected collision check',flush=True)
finally:
 g.close()
