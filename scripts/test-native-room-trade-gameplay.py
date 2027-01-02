#!/usr/bin/env python3
"""Native room regression on authorised Yellow fixtures. Interactive keys only; no ROM writes.
Set NATIVE_ROOM_QA_DIR (local nativeqa.py + runner), NATIVE_ROOM_QA_SOURCE
(candidate build directory), NATIVE_ROOM_QA_CONVERTER (local bag_v2_converter.py).
Run early, late, cold and cross separately. Each run authors a unique disposable
clone. Late and cross explicitly use location/layout-only diagnostic relocation.
The operator selects actual native UI keys; assertions are independent of operator
judgement. No PASS until every required assertion for the chosen phase succeeds.
"""
import argparse, hashlib, importlib.util, json, os, re, struct, sys, time
from pathlib import Path

ap=argparse.ArgumentParser()
ap.add_argument('phase',choices=['early','late','cold','cross'])
ap.add_argument('--input-save',type=Path)
ap.add_argument('--output-save',type=Path,required=True)
args=ap.parse_args()
D=Path(os.environ['NATIVE_ROOM_QA_DIR'])
S=Path(os.environ['NATIVE_ROOM_QA_SOURCE'])
sys.path.insert(0,str(D))
from nativeqa import Game
cs=importlib.util.spec_from_file_location('converter',os.environ['NATIVE_ROOM_QA_CONVERTER'])
c=importlib.util.module_from_spec(cs);cs.loader.exec_module(c)
rom=Path(os.getenv('NATIVE_ROOM_QA_ROM',str(S/'pokepikayellow.gba')))
mp=Path(os.getenv('NATIVE_ROOM_QA_MAP',str(S/'pokepikayellow.map')))
sym={}
for line in mp.read_text().splitlines():
    m=re.match(r'\s*(0x[0-9a-fA-F]+)\s+([A-Za-z_]\w*)\s*$',line)
    if m:sym[m[2]]=int(m[1],16)
required=['gSaveBlock1Ptr','gSaveBlock3Ptr','gPlayerParty','gPlayerPartyCount','gMain','CB2_Overworld','CB2_OverworldBasic','ScriptContext_IsEnabled']
assert all(k in sym for k in required),[k for k in required if k not in sym]
image=rom.read_bytes();sha=lambda x:hashlib.sha256(x).hexdigest()
tag='cerulean-room-'+args.phase+'-'+str(time.time_ns())
assert not args.output_save.exists(),'Never overwrite an existing checkpoint'
print('ROM',sha(image),'map',sha(mp.read_bytes()),flush=True)
def ru16(address):return struct.unpack_from('<H',image,address-0x08000000)[0]
base=sym['ScriptContext_IsEnabled']&~1
o,p=ru16(base),ru16(base+2)
assert o&0xf800==0x4800 and p&0xf800==0x7800 and (o>>8)&7==(p>>3)&7,('unexpected script status function',hex(o),hex(p))
status=struct.unpack_from('<I',image,((base+4)&~3)+(o&255)*4-0x08000000)[0]+((p>>6)&31)
assert 0x03000000<=status<0x03008000
del image
def banks(raw):
    return [c.load_bank(raw,k,c.SIG1,c.sizes1) for k in range(2)]
def newest(raw):
    bs=[b for b in banks(raw) if b['state']=='complete']
    assert bs,'No complete V1 save bank'
    return max(bs,key=lambda b:b['generation'])
def save_info(path):
    raw=path.read_bytes();b=newest(raw);return b,c.payload(b,c.sizes1,1)
def relocate(src,dst,loc):
    # Map location alone is insufficient: saved layout controls the actual
    # loaded tiles. Resolve the exact candidate map's native layout ID.
    groups=json.loads((S/'data/maps/map_groups.json').read_text())
    name=groups[groups['group_order'][loc[2]]][loc[3]]
    key=json.loads((S/'data/maps'/name/'map.json').read_text())['layout']
    matches=re.findall(r'^#define\s+'+re.escape(key)+r'\s+(\d+)\s*
        if b['state']!='complete':continue
        p=b['phys'][1]*c.SECTOR
        struct.pack_into('<hhbb',out,p+4,*loc)
        struct.pack_into('<H',out,p+0x32,native_layout)
        q=out[p:p+c.SECTOR];struct.pack_into('<H',out,p+4086,c.checksum(q,c.sizes1[1]))
    for before,after in zip(banks(raw),banks(out)):
        assert before['state']==after['state']
        if before['state']!='complete':continue
        assert before['generation']==after['generation']
        old,new=c.payload(before,c.sizes1,1),c.payload(after,c.sizes1,1)
        assert old[0]==new[0] and old[2:]==new[2:]
        assert old[1][:4]==new[1][:4] and old[1][10:0x32]==new[1][10:0x32] and old[1][0x34:]==new[1][0x34:]
        assert struct.unpack_from('<H',new[1],0x32)[0]==native_layout
        assert struct.unpack_from('<hhbb',new[1],4)==loc
    with dst.open('xb') as f:f.write(out)
    print('DIAGNOSTIC location and native layout only',loc,name,key,native_layout,sha(raw),'->',sha(out),flush=True)
O0=[0,0,0,0,0,0,1,1,2,3,2,3,1,1,2,3,2,3,1,1,2,3,2,3]
O3=[3,2,3,2,1,1,3,2,3,2,1,1,3,2,3,2,1,1,0,0,0,0,0,0]
def mon(b):
    pid,ot=struct.unpack_from('<II',b)
    d=bytes(x^y for x,y in zip(b[32:80],struct.pack('<I',pid^ot)*12))
    assert sum(struct.unpack('<24H',d))&65535==struct.unpack_from('<H',b,28)[0]
    gr=O0[pid%24]*12;iv=struct.unpack_from('<I',d,O3[pid%24]*12+4)[0]
    return dict(species=struct.unpack_from('<H',d,gr)[0]&2047,item=struct.unpack_from('<H',d,gr+2)[0]&1023,pid=pid,ot=ot,ivs=[iv>>(5*i)&31 for i in range(6)],hash=sha(b[:80]))
early=args.phase in ('early','cross')
town=(68,3) if early else (0,34)
room=(72,10) if early else (14,6)
pc=(72,3) if early else (14,0)
door=(34,28) if early else (31,40)
src=args.input_save or D/('01-cerulean-before-rival.sav' if early else '99-diagnostic-sevii-ferry-later-vermilion-complete.sav')
if args.phase in ('cold','cross'):assert args.input_save,'Use actual positive native save from late'
origsha=sha(src.read_bytes());old,_=save_info(src)
if args.phase in ('late','cross'):
    diag=D/(tag+'.location-only.sav')
    relocate(src,diag,(7,4,*pc));src=diag
g=Game(rom,src,tag)
def u32(a):return struct.unpack('<I',g.read(a,4))[0]
def sb1():return u32(sym['gSaveBlock1Ptr'])
def location():return struct.unpack('<hhbb',g.read(sb1()+4,6))
def flag():
    a=u32(sym['gSaveBlock3Ptr'])+0x5a
    return bool(g.read(a,1)[0]&0x10)
def party():
    n=g.read(sym['gPlayerPartyCount'],1)[0];assert 0<n<=6
    return [g.read(sym['gPlayerParty']+100*i,100) for i in range(n)]
def active():
    return u32(sym['gMain']+4) in (sym['CB2_Overworld']|1,sym['CB2_OverworldBasic']|1) and g.read(status,1)[0]==2
def state():
    print('loc',location(),'field-ready',active(),'Jynx flag',flag(),'party',[(m['species'],hex(m['pid'])) for m in map(mon,party())],flush=True)
keys={'A':1,'B':2,'SELECT':4,'START':8,'R':16,'L':32,'U':64,'D':128}
def screen():
    g.shot(tag+'-screen')
    print('native screen:',D/(tag+'-screen.png'),flush=True)
def prompt(label,predicate=lambda:True):
    print('\n'+label+'\nEnter actual keys (e.g. D*3 R A, W*120, SHOT, DONE).',flush=True)
    while True:
        state();screen()
        cmd=input('native> ').upper().strip()
        if cmd=='DONE':
            if predicate():return
            print('Required state not reached; continue or QUIT');continue
        if cmd=='SHOT':continue
        if cmd=='QUIT':raise RuntimeError('Operator stopped before PASS')
        for token in cmd.split():
            m=re.fullmatch(r'([A-Z]+)(?:\*(\d+))?',token)
            assert m,token
            k,n=m[1],int(m[2] or 1)
            if k=='W':assert n<=3600;g.frame(0,n)
            else:
                assert k in keys and n<=80,token
                for _ in range(n):g.tap(keys[k],20)
def here(area):return location()[2:]==area and active()
def enter():
    prompt('Leave PC into the town via its actual exit; then approach new door at '+str(door)+'. Enter by walking north.',lambda:here(room))
    print('PASS native new room entry',location())
def exitroom():
    prompt('Walk onto the room centre mat and exit south, no map edits.',lambda:here(town))
    assert abs(location()[0]-door[0])<=1 and abs(location()[1]-door[1])<=2,location()
    print('PASS native reciprocal exit',location())
def checkpoint():
    prompt('Use the native START menu Save; wait for completion and return to overworld. Do not use state or memory writes.',active)
    g.frame(0,120)
def no_trade(before):
    return active() and not flag() and [x[:80] for x in party()]==[x[:80] for x in before]
try:
    g.boot();state();screen()
    if args.phase in ('early','late','cross'):assert here(pc),(location(),pc)
    if args.phase=='late':
        assert not flag()
        before=party()
        print('Actual PC: deposit Pidgey, then withdraw Poliwhirl from Box 2 slot 19 (one-based).')
        prompt('Use actual PC UI near (11,1); return to room field after deposit and withdrawal.',lambda:here(pc) and any(mon(x)['species']==61 for x in party()))
        new=party();pw=[mon(x) for x in new if mon(x)['species']==61];assert len(pw)==1
        assert pw[0]['pid']==0x101acc1e and pw[0]['ot']==0x37e60000
        assert not any(mon(x)['species']==16 for x in new)
        assert sorted(x[:80] for x in before if mon(x)['species']!=16)==sorted(x[:80] for x in new if mon(x)['species']!=61)
        print('PASS real PC transfer',pw[0])
    if args.phase!='cold':enter()
    else:assert here(room) or here(town); 
    if args.phase=='cold' and here(town):enter()
    if args.phase in ('early','late'):
        assert not flag()
        before=party()
        prompt('Talk to Dontae (2,2), choose No on the real trade offer; let dialogue finish.',lambda:no_trade(before))
        print('PASS declined trade state (operator must observe actual dialogue)')
        prompt('Talk again; choose Yes then choose a wrong Pokemon, e.g. Mewtwo. Return to field.',lambda:no_trade(before))
        print('PASS wrong species state (operator must observe actual refusal)')
    if args.phase=='late':
        before=party();slot=next(i for i,x in enumerate(before) if mon(x)['species']==61)
        prompt('Talk to Dontae, accept and select the actual Poliwhirl. Wait through native trade animations.',lambda:active() and flag())
        after=party();assert len(after)==len(before)
        assert all(a[:80]==b[:80] for i,(a,b) in enumerate(zip(before,after)) if i!=slot)
        jm=mon(after[slot]);assert jm['species']==124 and jm['pid']==0x498a2e1d and jm['ot']==36728 and jm['item']==209 and jm['ivs']==[18,17,18,21,22,25],jm
        print('PASS original Jynx identity',jm)
    if args.phase in ('cold','cross'):
        assert flag()
        before=party();assert any(mon(x)['species']==124 and mon(x)['pid']==0x498a2e1d for x in before)
        prompt('Talk to Dontae again. Observe post-trade dialogue and return to field.',lambda:active() and flag() and party()==before)
        print('PASS shared completion state (operator must verify post-trade speech)')
    prompt('Talk to wife/old woman at original relocated position; observe dialogue, finish.',active)
    exitroom()
    prompt('Re-enter via the new entrance; observe the same room and both actor placements.',lambda:here(room))
    checkpoint()
finally:
    g.close()
new,_=save_info(g.s)
assert new['generation']>old['generation'],('native Save was not written',old['generation'],new['generation'])
with args.output_save.open('xb') as f:f.write(g.s.read_bytes())
assert sha(args.output_save.read_bytes())==sha(g.s.read_bytes())
print('PASS',args.phase,'ordinary native saved generation',new['generation'],'sha',sha(g.s.read_bytes()),'output',args.output_save,flush=True)
# Verify fixture hash externally as well. No output marker is a claim of fully
# natural late travel; location-only relocation is labelled at run start.
,(S/'include/constants/layouts.h').read_text(),re.M)
    assert len(matches)==1,(name,key,matches)
    native_layout=int(matches[0]);assert 0<native_layout<=65535
    raw=src.read_bytes();out=bytearray(raw)
    for b in banks(raw):
        if b['state']!='complete':continue
        p=b['phys'][1]*c.SECTOR
        struct.pack_into('<hhbb',out,p+4,*loc)
        q=out[p:p+c.SECTOR];struct.pack_into('<H',out,p+4086,c.checksum(q,c.sizes1[1]))
    for before,after in zip(banks(raw),banks(out)):
        assert before['state']==after['state']
        if before['state']!='complete':continue
        assert before['generation']==after['generation']
        old,new=c.payload(before,c.sizes1,1),c.payload(after,c.sizes1,1)
        assert old[0]==new[0] and old[2:]==new[2:]
        assert old[1][:4]==new[1][:4] and old[1][10:]==new[1][10:]
        assert struct.unpack_from('<hhbb',new[1],4)==loc
    with dst.open('xb') as f:f.write(out)
    print('DIAGNOSTIC location-only',loc,sha(raw),'->',sha(out),flush=True)
O0=[0,0,0,0,0,0,1,1,2,3,2,3,1,1,2,3,2,3,1,1,2,3,2,3]
O3=[3,2,3,2,1,1,3,2,3,2,1,1,3,2,3,2,1,1,0,0,0,0,0,0]
def mon(b):
    pid,ot=struct.unpack_from('<II',b)
    d=bytes(x^y for x,y in zip(b[32:80],struct.pack('<I',pid^ot)*12))
    assert sum(struct.unpack('<24H',d))&65535==struct.unpack_from('<H',b,28)[0]
    gr=O0[pid%24]*12;iv=struct.unpack_from('<I',d,O3[pid%24]*12+4)[0]
    return dict(species=struct.unpack_from('<H',d,gr)[0]&2047,item=struct.unpack_from('<H',d,gr+2)[0]&1023,pid=pid,ot=ot,ivs=[iv>>(5*i)&31 for i in range(6)],hash=sha(b[:80]))
early=args.phase in ('early','cross')
town=(68,3) if early else (0,34)
room=(72,10) if early else (14,6)
pc=(72,3) if early else (14,0)
door=(34,28) if early else (31,40)
src=args.input_save or D/('01-cerulean-before-rival.sav' if early else '99-diagnostic-sevii-ferry-later-vermilion-complete.sav')
if args.phase in ('cold','cross'):assert args.input_save,'Use actual positive native save from late'
origsha=sha(src.read_bytes());old,_=save_info(src)
if args.phase in ('late','cross'):
    diag=D/(tag+'.location-only.sav')
    relocate(src,diag,(7,4,*pc));src=diag
g=Game(rom,src,tag)
def u32(a):return struct.unpack('<I',g.read(a,4))[0]
def sb1():return u32(sym['gSaveBlock1Ptr'])
def location():return struct.unpack('<hhbb',g.read(sb1()+4,6))
def flag():
    a=u32(sym['gSaveBlock3Ptr'])+0x5a
    return bool(g.read(a,1)[0]&0x10)
def party():
    n=g.read(sym['gPlayerPartyCount'],1)[0];assert 0<n<=6
    return [g.read(sym['gPlayerParty']+100*i,100) for i in range(n)]
def active():
    return u32(sym['gMain']+4) in (sym['CB2_Overworld']|1,sym['CB2_OverworldBasic']|1) and g.read(status,1)[0]==2
def state():
    print('loc',location(),'field-ready',active(),'Jynx flag',flag(),'party',[(m['species'],hex(m['pid'])) for m in map(mon,party())],flush=True)
keys={'A':1,'B':2,'SELECT':4,'START':8,'R':16,'L':32,'U':64,'D':128}
def screen():
    g.shot(tag+'-screen')
    print('native screen:',D/(tag+'-screen.png'),flush=True)
def prompt(label,predicate=lambda:True):
    print('\n'+label+'\nEnter actual keys (e.g. D*3 R A, W*120, SHOT, DONE).',flush=True)
    while True:
        state();screen()
        cmd=input('native> ').upper().strip()
        if cmd=='DONE':
            if predicate():return
            print('Required state not reached; continue or QUIT');continue
        if cmd=='SHOT':continue
        if cmd=='QUIT':raise RuntimeError('Operator stopped before PASS')
        for token in cmd.split():
            m=re.fullmatch(r'([A-Z]+)(?:\*(\d+))?',token)
            assert m,token
            k,n=m[1],int(m[2] or 1)
            if k=='W':assert n<=3600;g.frame(0,n)
            else:
                assert k in keys and n<=80,token
                for _ in range(n):g.tap(keys[k],20)
def here(area):return location()[2:]==area and active()
def enter():
    prompt('Leave PC into the town via its actual exit; then approach new door at '+str(door)+'. Enter by walking north.',lambda:here(room))
    print('PASS native new room entry',location())
def exitroom():
    prompt('Walk onto the room centre mat and exit south, no map edits.',lambda:here(town))
    assert abs(location()[0]-door[0])<=1 and abs(location()[1]-door[1])<=2,location()
    print('PASS native reciprocal exit',location())
def checkpoint():
    prompt('Use the native START menu Save; wait for completion and return to overworld. Do not use state or memory writes.',active)
    g.frame(0,120)
def no_trade(before):
    return active() and not flag() and [x[:80] for x in party()]==[x[:80] for x in before]
try:
    g.boot();state();screen()
    if args.phase in ('early','late','cross'):assert here(pc),(location(),pc)
    if args.phase=='late':
        assert not flag()
        before=party()
        print('Actual PC: deposit Pidgey, then withdraw Poliwhirl from Box 2 slot 19 (one-based).')
        prompt('Use actual PC UI near (11,1); return to room field after deposit and withdrawal.',lambda:here(pc) and any(mon(x)['species']==61 for x in party()))
        new=party();pw=[mon(x) for x in new if mon(x)['species']==61];assert len(pw)==1
        assert pw[0]['pid']==0x101acc1e and pw[0]['ot']==0x37e60000
        assert not any(mon(x)['species']==16 for x in new)
        assert sorted(x[:80] for x in before if mon(x)['species']!=16)==sorted(x[:80] for x in new if mon(x)['species']!=61)
        print('PASS real PC transfer',pw[0])
    if args.phase!='cold':enter()
    else:assert here(room) or here(town); 
    if args.phase=='cold' and here(town):enter()
    if args.phase in ('early','late'):
        assert not flag()
        before=party()
        prompt('Talk to Dontae (2,2), choose No on the real trade offer; let dialogue finish.',lambda:no_trade(before))
        print('PASS declined trade state (operator must observe actual dialogue)')
        prompt('Talk again; choose Yes then choose a wrong Pokemon, e.g. Mewtwo. Return to field.',lambda:no_trade(before))
        print('PASS wrong species state (operator must observe actual refusal)')
    if args.phase=='late':
        before=party();slot=next(i for i,x in enumerate(before) if mon(x)['species']==61)
        prompt('Talk to Dontae, accept and select the actual Poliwhirl. Wait through native trade animations.',lambda:active() and flag())
        after=party();assert len(after)==len(before)
        assert all(a[:80]==b[:80] for i,(a,b) in enumerate(zip(before,after)) if i!=slot)
        jm=mon(after[slot]);assert jm['species']==124 and jm['pid']==0x498a2e1d and jm['ot']==36728 and jm['item']==209 and jm['ivs']==[18,17,18,21,22,25],jm
        print('PASS original Jynx identity',jm)
    if args.phase in ('cold','cross'):
        assert flag()
        before=party();assert any(mon(x)['species']==124 and mon(x)['pid']==0x498a2e1d for x in before)
        prompt('Talk to Dontae again. Observe post-trade dialogue and return to field.',lambda:active() and flag() and party()==before)
        print('PASS shared completion state (operator must verify post-trade speech)')
    prompt('Talk to wife/old woman at original relocated position; observe dialogue, finish.',active)
    exitroom()
    prompt('Re-enter via the new entrance; observe the same room and both actor placements.',lambda:here(room))
    checkpoint()
finally:
    g.close()
new,_=save_info(g.s)
assert new['generation']>old['generation'],('native Save was not written',old['generation'],new['generation'])
with args.output_save.open('xb') as f:f.write(g.s.read_bytes())
assert sha(args.output_save.read_bytes())==sha(g.s.read_bytes())
print('PASS',args.phase,'ordinary native saved generation',new['generation'],'sha',sha(g.s.read_bytes()),'output',args.output_save,flush=True)
# Verify fixture hash externally as well. No output marker is a claim of fully
# natural late travel; location-only relocation is labelled at run start.
