#!/usr/bin/env python3
"""Render approved Studio launcher vector art; Inkscape and Pillow required.
No artwork is redrawn or recoloured. Native adaptive foreground is uniformly
scaled to fit the 66dp diameter safe circle in the 108dp layer.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import subprocess, tempfile, xml.etree.ElementTree as ET, math

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'development/branding'
FULL = SOURCE / 'Pokebacon-Studio.svg'
FOREGROUND = SOURCE / 'Pokebacon-Studio-foreground.svg'
NS = '{http://www.w3.org/2000/svg}'
ET.register_namespace('', NS[1:-1])

def render(svg, png):
    subprocess.run(['inkscape',str(svg),'--export-filename='+str(png),
                    '--export-width=512','--export-height=512'], check=True, stdout=subprocess.DEVNULL)
    return Image.open(png).convert('RGBA')

def save(im, file, size):
    file.parent.mkdir(parents=True, exist_ok=True)
    im.resize((size,size), Image.Resampling.LANCZOS).save(file,optimize=True)

def mask(im, kind):
    m=Image.new('L', im.size)
    draw=ImageDraw.Draw(m)
    if kind=='round':
        draw.ellipse((0,0,511,511), fill=255)
    else:
        draw.rounded_rectangle((0,0,511,511),radius=94,fill=255)
    out=im.copy();out.putalpha(m)
    return out

with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    full=render(FULL,tmp/'full.png')
    front=render(FOREGROUND,tmp/'front.png')
    # Preserve the source geometry exactly for web and legacy artwork, and
    # separately render the adaptive foreground at a uniformly smaller scale.
    fgroot=ET.parse(FOREGROUND).getroot()
    group=ET.Element(NS+'g', {'transform':'translate(256 256) scale(0.87) translate(-256 -256)'})
    for child in list(fgroot):
        if child.tag!=NS+'defs':
            fgroot.remove(child);group.append(child)
    fgroot.append(group)
    ET.ElementTree(fgroot).write(tmp/'adapt.svg',encoding='unicode')
    adaptive=render(tmp/'adapt.svg',tmp/'adaptive.png')
    pts=[(i%512,i//512) for i,a in enumerate(adaptive.getchannel('A').getdata()) if a>128]
    maximum=max(math.hypot(x-255.5,y-255.5) for x,y in pts)
    assert maximum <= 512*33/108, (maximum,'adaptive safe circle')
    # Background is the original full image without its central artwork group.
    bgroot=ET.parse(FULL).getroot()
    for child in list(bgroot):
        if child.tag==NS+'g': bgroot.remove(child)
    ET.ElementTree(bgroot).write(tmp/'bg.svg',encoding='unicode')
    bg=render(tmp/'bg.svg',tmp/'bg.png')
    assert bg.getchannel('A').getextrema()==(255,255)
    assert full.getchannel('A').getextrema()==(255,255)
    assert max(math.hypot(i%512-255.5,i//512-255.5) for i,a in enumerate(front.getchannel('A').getdata()) if a>128)<=512*.4
    web=ROOT/'dist/assets'
    legacy=mask(full,'squircle')
    for size in (32,192,512):save(legacy,web/f'icon-{size}.png',size)
    save(full,web/'icon-180.png',180)
    save(full,web/'icon-512-maskable.png',512)
    res=ROOT/'android/res'
    for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
        save(legacy,res/f'mipmap-{density}'/'ic_launcher.png',size)
        save(mask(full,'round'),res/f'mipmap-{density}'/'ic_launcher_round.png',size)
    save(adaptive,res/'drawable-nodpi'/'ic_launcher_foreground.png',512)
    save(bg,res/'drawable-nodpi'/'ic_launcher_background.png',512)
    d=res/'mipmap-anydpi-v26';d.mkdir(parents=True,exist_ok=True)
    xml='<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@drawable/ic_launcher_background"/>\n  <foreground android:drawable="@drawable/ic_launcher_foreground"/>\n</adaptive-icon>\n'
    for name in ('ic_launcher.xml','ic_launcher_round.xml'):(d/name).write_text(xml)
    print(f'Adaptive foreground opaque-pixel radius {maximum:.2f}/512; native 66dp safe limit {512*33/108:.2f}.')
