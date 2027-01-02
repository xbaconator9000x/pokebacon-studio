from PIL import Image,ImageDraw
from collections import defaultdict
from pathlib import Path
import re, argparse
# Original 52×114 extreme close-up pixel artwork, based on the native
# Snorlax palette as reference. No source sprite pixels are copied.
# The two 52×57 panels meet at the edge-to-edge mouth, like the Groudon shell.
W,H=52,57
C={'outline':'#103038','deep':'#103941','body':'#315a7b','body_mid':'#528bac','light':'#73a4bd','cream':'#f6e6bd','cream_mid':'#f6d5bd','cream_shadow':'#e6c5ac','cream_deep':'#a47352','teeth':'#f8f8f8','mouth':'#35222e','tongue_shadow':'#805066','tongue':'#c58a91','black':'#101008'}
def im(bg):return Image.new('RGB',(W,H),C[bg])
def poly(d,key,pts):d.polygon(pts,fill=C[key])
def r(d,key,box):d.rectangle(box,fill=C[key])
def pal(a):return '#%02x%02x%02x'%a[:3]
upper=im('body');d=ImageDraw.Draw(upper)
# Slight low-angle alternative: the blue rounded forehead and cropped ear
# roots are visible above the cream mask, while the huge full-width mouth
# remains at the exact same seam. The face is foreshortened below the eyes.
poly(d,'deep',[(0,0),(8,0),(7,5),(3,10),(0,16)])
poly(d,'outline',[(0,2),(4,0),(8,7),(12,11),(6,13),(0,20)])
poly(d,'body_mid',[(0,4),(3,1),(7,8),(9,10),(5,12),(0,17)])
poly(d,'outline',[(44,0),(48,0),(51,3),(51,20),(45,13),(40,11),(44,7)])
poly(d,'body',[(46,1),(49,1),(51,5),(51,17),(46,12),(43,11)])
poly(d,'body_mid',[(6,9),(11,5),(18,3),(27,2),(34,3),(39,5),(35,7),(25,6),(17,7),(10,11),(5,16),(0,22),(0,18)])
poly(d,'deep',[(40,5),(46,9),(50,15),(51,21),(51,35),(47,26),(46,19),(42,13),(36,9)])
# The cream heart mask is shifted down a little, with a more oblique
# top edge and more of the blue head showing. Its cheeks still fill the screen.
poly(d,'outline',[(0,21),(3,17),(8,13),(14,12),(19,13),(23,16),(25,19),(26,19),(29,16),(33,13),(38,12),(44,13),(49,17),(51,21),(51,56),(0,56)])
poly(d,'cream_shadow',[(0,23),(4,19),(8,15),(14,14),(18,15),(22,18),(25,21),(26,21),(29,18),(34,15),(38,14),(43,15),(48,19),(51,23),(51,56),(0,56)])
poly(d,'cream',[(0,25),(3,21),(9,16),(14,16),(18,17),(22,20),(25,23),(26,23),(29,20),(34,17),(38,16),(43,17),(47,21),(50,26),(51,35),(51,46),(48,51),(43,54),(8,54),(3,51),(0,46)])
poly(d,'cream_mid',[(0,27),(2,31),(3,38),(5,44),(9,49),(14,51),(17,54),(8,54),(3,51),(0,46)])
poly(d,'cream_shadow',[(51,27),(49,33),(48,39),(46,44),(42,48),(36,51),(34,54),(43,54),(48,51),(51,46)])
poly(d,'cream_mid',[(1,40),(4,46),(7,49),(13,51),(18,52),(17,54),(8,54),(3,51),(0,46)])
# The inward ends sit a pixel lower, a gentle downward sleepy expression.
poly(d,'black',[(2,29),(5,26),(9,25),(14,25),(19,28),(21,30),(18,30),(15,28),(9,28),(5,29)])
poly(d,'black',[(30,30),(32,28),(37,25),(42,25),(47,26),(50,29),(47,29),(43,28),(37,28),(34,30)])
poly(d,'cream_mid',[(3,31),(8,32),(14,32),(19,31),(17,33),(8,34),(4,33)])
poly(d,'cream_mid',[(32,31),(37,32),(43,32),(48,31),(46,33),(37,34),(33,33)])
# The mouth seam spans the viewport. Corners are cropped, not a small oval.
# The lower face and huge mouth will pull apart at this exact screen seam.
poly(d,'cream_shadow',[(0,49),(6,49),(14,51),(21,52),(30,52),(38,51),(45,49),(51,49),(51,56),(0,56)])
poly(d,'black',[(0,55),(6,55),(14,56),(38,56),(45,55),(51,55),(51,56),(0,56)])
poly(d,'teeth',[(5,55),(7,55),(6,56)])
poly(d,'teeth',[(44,55),(46,55),(45,56)])
# The lower jaw fills the whole panel. Its rounded chin shading recedes
# into the cropped blue collar at the far lower corners: no torso/waist.
lower=im('body');d=ImageDraw.Draw(lower)
poly(d,'cream_shadow',[(0,0),(51,0),(51,45),(49,51),(44,56),(7,56),(2,51),(0,45)])
poly(d,'cream',[(0,0),(51,0),(51,40),(48,46),(43,51),(36,54),(15,54),(8,51),(3,46),(0,40)])
poly(d,'cream_mid',[(0,0),(51,0),(51,8),(47,12),(40,16),(33,18),(18,18),(11,16),(4,12),(0,8)])
poly(d,'cream_shadow',[(0,0),(51,0),(51,5),(45,9),(37,11),(14,11),(6,9),(0,5)])
r(d,'black',(0,0,51,0))
# Side and underside planes follow the broad round lower jaw, filling screen.
poly(d,'cream_mid',[(0,19),(4,26),(5,37),(8,45),(15,50),(22,53),(15,54),(8,51),(3,46),(0,40)])
poly(d,'cream_mid',[(51,19),(47,28),(46,37),(43,45),(36,50),(29,53),(36,54),(43,51),(48,46),(51,40)])
poly(d,'body_mid',[(0,48),(3,52),(7,56),(0,56)])
poly(d,'deep',[(51,48),(48,52),(44,56),(51,56)])
# Real inner lip art stays on the respective moving panels, edge to edge.
# It is not a fixed image behind the opening. The editor is visible through
# the seam from the first moving frame, like Groudon.
upperlip=Image.new('RGBA',(52,10),(0,0,0,0));d=ImageDraw.Draw(upperlip)
poly(d,'black',[(0,5),(5,4),(12,2),(20,1),(31,1),(39,2),(46,4),(51,5),(51,9),(0,9)])
poly(d,'mouth',[(0,7),(7,6),(14,4),(21,3),(30,3),(37,4),(44,6),(51,7),(51,9),(0,9)])
poly(d,'teeth',[(4,5),(9,5),(8,7),(7,9),(5,9)])
poly(d,'teeth',[(42,5),(47,5),(46,9),(44,9),(43,7)])
lowerlip=Image.new('RGBA',(52,10),(0,0,0,0));d=ImageDraw.Draw(lowerlip)
poly(d,'black',[(0,0),(51,0),(51,5),(46,6),(38,8),(31,9),(20,9),(13,8),(5,6),(0,5)])
poly(d,'mouth',[(0,0),(51,0),(51,3),(45,4),(37,6),(30,7),(21,7),(14,6),(6,4),(0,3)])
poly(d,'tongue_shadow',[(9,0),(15,0),(21,1),(26,2),(31,1),(37,0),(43,0),(41,4),(36,6),(16,6),(11,4)])
poly(d,'tongue',[(12,0),(20,1),(26,3),(32,1),(40,0),(38,3),(34,4),(18,4),(14,3)])
def svg(img,klass):
 colors=defaultdict(list);w,h=img.size
 for y in range(h):
  x=0
  while x<w:
   c=img.getpixel((x,y));start=x;x+=1
   while x<w and img.getpixel((x,y))==c:x+=1
   if len(c)==3 or c[3]:colors[c].append(f'M{start} {y}h{x-start}v1h-{x-start}z')
 return f'<svg class="{klass}" aria-hidden="true" viewBox="0 0 {w} {h}" preserveAspectRatio="none" shape-rendering="crispEdges">'+''.join(f'<path fill="{pal(c)}" d="{"".join(runs)}"/>' for c,runs in colors.items())+'</svg>'
def main():
 parser=argparse.ArgumentParser(description="Render the original Snorlax launcher artwork as integer pixel paths.")
 parser.add_argument("--index",default="dist/index.html",help="Existing Studio index.html to update")
 parser.add_argument("--preview-dir",help="Optionally save logical pixel-resolution QA previews")
 args=parser.parse_args()
 if args.preview_dir:
  target=Path(args.preview_dir);target.mkdir(parents=True,exist_ok=True)
  closed=Image.new('RGB',(W,H*2));closed.paste(upper,(0,0));closed.paste(lower,(0,H));closed.save(target/'snorlax-native-closed.png')
  top=upper.convert('RGBA');top.alpha_composite(upperlip,(0,H-upperlip.height));bottom=lower.convert('RGBA');bottom.alpha_composite(lowerlip,(0,0));opened=Image.new('RGB',(W,H*2),'#24262d');opened.paste(top,(0,-8));opened.paste(bottom,(0,H+13));opened.save(target/'snorlax-native-yawn.png')
 p=Path(args.index);text=p.read_text()
 assets=[(upper,'intro-snorlax-face'),(upper.crop((0,H-1,W,H)),'intro-snorlax-lip-seam'),(lower,'intro-snorlax-jaw'),(upperlip,'intro-snorlax-open-upper'),(lowerlip,'intro-snorlax-open-lower')]
 for img,klass in assets:
  replacement=svg(img,klass);pattern=r'<svg class="'+re.escape(klass)+r'"[^>]*>.*?</svg>'
  if len(re.findall(pattern,text,re.S))!=1:raise ValueError('Expected exactly one existing '+klass+' layer')
  text=re.sub(pattern,lambda _:replacement,text,count=1,flags=re.S)
 p.write_text(text)
 print('Original palette colours',len({v[:3] for img in (upper,lower,upperlip,lowerlip) for v in img.getdata() if len(v)==3 or v[3]}))
if __name__=='__main__':main()
