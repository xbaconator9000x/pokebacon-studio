# Records a decomp's clean build plan and file list for the browser runner.
# Usage: python3 make-manifest.py /path/to/clean/decomp out/manifest.json
# The plan comes from `make -n -B` with each tool replaced by a name the runner
# knows (GFX, CPP, CC1, AS, LD, ...). It is a recorded plan: the runner replays it
# and does not yet work out on its own what needs rebuilding.
import os,sys,json,subprocess
root,out=sys.argv[1],sys.argv[2]
names='CPP CC1 PREPROC AS LD OBJCOPY GFX AIF MID RAMSCRGEN FIX MAPJSON JSONPROC'.split()
txt=subprocess.run(['make','-n','-B','MODERN=1','SCANINC=tools/scaninc/scaninc']+[f'{n}={n}' for n in names],cwd=root,capture_output=True,text=True).stdout
plan=[];cwd=''
for line in txt.splitlines():
    if not line or line.startswith('echo "') or line==':': continue
    if line.startswith('make -C libagbsyscall'): cwd='libagbsyscall';continue
    plan.append({'cwd':cwd,'cmd':line})
    if line.startswith('arm-none-eabi-ar'): cwd=''
proj=[]
for r,ds,fs in os.walk(root):
    rel=os.path.relpath(r,root)
    if rel=='.': ds[:]=[d for d in ds if d not in ('.git','build','tools')]
    proj+= [os.path.normpath(os.path.join(rel,f)) for f in fs]
sysdirs=['/usr/lib/gcc/arm-none-eabi/13.2.1/include','/usr/lib/gcc/arm-none-eabi/13.2.1/include-fixed','/usr/include/newlib','/usr/lib/gcc/arm-none-eabi/13.2.1/thumb/nofp','/usr/lib/arm-none-eabi/lib/thumb/nofp']
sysf=[os.path.join(r,f) for d in sysdirs for r,ds,fs in os.walk(d,followlinks=True) for f in fs]
json.dump({'plan':plan,'proj':proj,'sys':sysf},open(out,'w'))
print(len(plan),'steps',len(proj),'files')
