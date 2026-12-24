"""Read only private native Flash; verify stock US LeafGreen rev1 save checksums and event persistence."""
import hashlib, json, pathlib, struct, sys
def digest(d):return hashlib.sha256(d).hexdigest()
def latest(path):
    b=pathlib.Path(path).read_bytes(); assert len(b)==131072
    banks=[]
    for bank in range(2):
        sections={}; counters=set()
        for off in range(bank*0xe000,(bank+1)*0xe000,0x1000):
            s=b[off:off+0x1000]; i,c,sig,ctr=struct.unpack_from('<HHII',s,0xff4)
            if sig==0x08012025 and i<14: sections[i]=(s,c);counters.add(ctr)
        if len(sections)==14 and len(counters)==1:banks.append((next(iter(counters)),sections))
    counter,sections=max(banks)
    for i,size in enumerate([0xf24,0xf80,0xf80,0xf80,0xee8]):
        s,c=sections[i]; v=sum(struct.unpack('<'+'I'*(size//4),s[:size]))&0xffffffff
        assert (v+(v>>16))&65535==c,(i,hex(c),hex(v))
    sb1=b''.join(sections[i][0][:0xf80] for i in range(1,5));key=struct.unpack_from('<I',sections[0][0],0xf20)[0]
    bag={i:q^(key&65535) for i,q in struct.iter_unpack('<HH',sb1[0x310:0x3b8]) if i}
    magic,token=struct.unpack_from('<II',sb1,0x348c)
    return dict(reservedRemainderSHA=digest(sb1[0x351c:0x361c]), xy=list(struct.unpack_from('<hh',sb1,0)),sha256=digest(b),counter=counter,bag=bag,questMagic=hex(magic),questToken=token,questFlags=sb1[0x349c],saveSections0through4ChecksumVerified=True)

if len(sys.argv)!=5: raise SystemExit('usage: verify-leafgreen-save.py BEFORE AFTER COLD TOKEN')
a,b,c=map(latest,sys.argv[1:4])
assert a['bag'].get(13,0)==0 and b['bag'].get(13,0)==2
assert a['questMagic']=='0x0'
assert b['questMagic']=='0x31514d53' and b['questToken']==int(sys.argv[4],0) and b['questFlags']&3==3
assert b['counter']==a['counter']+1 and b==c
assert a['reservedRemainderSHA']==b['reservedRemainderSHA']
assert pathlib.Path(sys.argv[2]).read_bytes()==pathlib.Path(sys.argv[3]).read_bytes()
print(json.dumps({'fresh':a,'after_native_yes_and_save':b,'after_cold_continue_no_save':c,'coldFlashByteIdentical':True},indent=2))
