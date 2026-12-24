"""Compare same-phase 240x160 native LCD captures for the verified flower recolour.
Collect at least 80 paired captures from the same save and identical frame/input
sequence on original US Emerald and the candidate exported by the mobile test.
Only the chosen petal-index colour may change. Do not bundle ROMs or saves.
"""
from PIL import Image
from pathlib import Path
import argparse
p=argparse.ArgumentParser()
p.add_argument('original',type=Path);p.add_argument('edited',type=Path)
a=p.parse_args();old=sorted(a.original.glob('*.png'));new=sorted(a.edited.glob('*.png'))
assert len(old)==len(new)>=80
bounds=set();counts=[]
for x,y in zip(old,new):
    before=Image.open(x).convert('RGB');after=Image.open(y).convert('RGB')
    assert before.size==after.size==(240,160)
    delta=[]
    for i,(c,d) in enumerate(zip(before.getdata(),after.getdata())):
        if c==d:continue
        col,row=i%240,i//240
        assert (c,d)==((205,64,82),(222,105,98)),(i,c,d)
        assert 30<=col<=100 and 57<=row<=105
        bounds.add((col,row));delta.append(i)
    assert delta
    counts.append(len(delta))
print(f'PASS {len(old)} paired native frames; {min(counts)}–{max(counts)} petal pixels each; {len(bounds)} unique pixels; zero unrelated changes.')
