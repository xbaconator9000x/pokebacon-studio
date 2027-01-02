from PIL import Image,ImageDraw
from collections import defaultdict
from pathlib import Path
import re, argparse
# Original 64×144 pixel artwork using the user's supplied native Snorlax
# palette as the colour reference. No source sprite pixels are copied.
W,H=64,72
C={'outline':'#103038','deep':'#103941','body':'#315a7b','body_mid':'#528bac','light':'#73a4bd','cream':'#f6e6bd','cream_mid':'#f6d5bd','cream_shadow':'#e6c5ac','cream_deep':'#a47352','teeth':'#f8f8f8','mouth':'#35222e','tongue_shadow':'#805066','tongue':'#c58a91','black':'#101008'}
def im(bg):return Image.new('RGB',(W,H),C[bg])
def poly(d,key,pts):d.polygon(pts,fill=C[key])
def r(d,key,box):d.rectangle(box,fill=C[key])
def pal(a):return '#%02x%02x%02x'%a
upper=im('deep');d=ImageDraw.Draw(upper)
# Rounded teal head, oversized ears above both cheeks. Side edges bleed into
# the screen, but the two ear silhouettes remain pronounced at the top.
poly(d,'outline',[(0,25),(2,20),(5,17),(5,11),(7,7),(10,9),(19,17),(24,13),(39,13),(44,15),(54,9),(57,7),(59,11),(59,19),(63,22),(63,71),(0,71)])
poly(d,'body',[(0,28),(3,22),(7,18),(7,12),(9,10),(17,18),(24,15),(39,15),(46,17),(55,10),(57,11),(57,20),(61,23),(63,28),(63,71),(0,71)])
poly(d,'body_mid',[(8,13),(11,15),(16,19),(11,19),(9,21),(8,17)])
poly(d,'deep',[(55,13),(56,17),(55,21),(50,19)])
poly(d,'body_mid',[(0,29),(4,23),(9,22),(16,18),(24,17),(36,17),(41,19),(23,19),(15,23),(8,29),(3,36),(0,40)])
poly(d,'deep',[(59,25),(63,30),(63,71),(56,71),(59,62),(60,50),(60,39),(58,31)])
# Cream heart-shaped mask with slightly recessed center of forehead.
face=[(0,57),(2,49),(5,42),(9,36),(14,31),(19,28),(24,28),(28,30),(31,34),(32,34),(36,30),(40,28),(45,28),(50,31),(55,36),(59,43),(62,51),(63,57),(63,71),(0,71)]
poly(d,'outline',face)
poly(d,'cream_shadow',[(1,58),(3,49),(7,42),(11,36),(15,32),(19,30),(24,30),(27,32),(31,36),(33,36),(37,32),(40,30),(45,30),(49,32),(54,37),(58,44),(61,51),(62,59),(62,71),(1,71)])
poly(d,'cream',[(2,59),(4,50),(8,43),(12,37),(16,33),(20,31),(23,31),(27,34),(31,38),(33,38),(37,34),(41,31),(44,31),(49,34),(53,39),(56,45),(58,50),(59,57),(59,68),(55,71),(7,71),(3,65)])
poly(d,'cream_mid',[(3,61),(5,53),(7,50),(6,59),(7,65),(11,69),(17,71),(7,71),(3,66)])
poly(d,'cream_mid',[(53,42),(57,46),(59,51),(60,58),(59,66),(57,71),(49,71),(54,67),(56,60),(56,52)])
# Relaxed closed eyes, dark stepped curves with matching line weight.
for pts in [[(11,48),(13,47),(16,46),(20,46),(24,48),(24,49),(21,48),(18,48),(16,48),(13,49)],[(40,48),(44,46),(48,46),(51,47),(53,48),(51,49),(48,48),(45,48),(42,49),(40,49)]]:poly(d,'black',pts)
# Small shadow curves below the sleeping eyes, no cheek blush or added symbols.
poly(d,'cream_mid',[(11,51),(15,52),(19,52),(22,51),(21,53),(15,54),(12,53)])
poly(d,'cream_mid',[(42,51),(45,52),(49,52),(53,51),(52,53),(46,54),(43,53)])
# Natural closed mouth centered on the seam; little ivory canines sit on the lip.
poly(d,'cream_mid',[(17,70),(22,68),(42,68),(47,70),(48,71),(16,71)])
poly(d,'black',[(18,71),(22,70),(42,70),(46,71)])
poly(d,'teeth',[(21,70),(23,70),(22,71)])
poly(d,'teeth',[(41,70),(43,70),(42,71)])
# Lower chin and broad belly. Cream field continues seamlessly from the head;
# the sides keep Snorlax's distinctive teal body, not a separate backdrop.
lower=im('body');d=ImageDraw.Draw(lower)
poly(d,'outline',[(0,0),(63,0),(63,71),(0,71)])
poly(d,'body',[(0,1),(63,1),(63,71),(0,71)])
poly(d,'deep',[(59,0),(63,0),(63,71),(57,71),(60,57),(61,39),(59,22)])
poly(d,'body_mid',[(0,1),(7,4),(5,14),(3,30),(3,52),(0,61)])
# Broad creamy abdomen runs offscreen at the bottom; chin is shaded softly.
poly(d,'outline',[(0,0),(63,0),(63,12),(61,20),(61,27),(62,38),(63,48),(63,71),(0,71),(0,48),(2,38),(2,27),(1,19),(0,12)])
poly(d,'cream_shadow',[(1,0),(62,0),(62,11),(59,21),(60,27),(61,38),(62,49),(62,71),(1,71),(1,49),(4,37),(4,27),(2,20),(1,11)])
poly(d,'cream',[(7,0),(55,0),(58,5),(58,11),(55,19),(57,25),(59,34),(59,46),(59,60),(58,71),(6,71),(4,60),(4,46),(7,34),(7,25),(7,19),(6,11),(5,5)])
poly(d,'cream_mid',[(5,4),(9,14),(14,18),(22,21),(42,21),(50,18),(55,14),(59,4),(58,12),(54,21),(48,24),(42,25),(22,25),(16,24),(10,21),(6,12)])
poly(d,'cream_mid',[(6,38),(9,34),(7,45),(7,60),(9,71),(6,71),(4,60),(4,46)])
poly(d,'cream_mid',[(56,34),(59,39),(60,49),(60,63),(58,71),(55,71),(57,60),(57,45)])
poly(d,'black',[(18,0),(46,0),(43,1),(21,1)])
poly(d,'cream_mid',[(18,3),(23,4),(41,4),(46,3),(44,5),(20,5)])
# Mouth cavity exposed only during the initial yawn. Dark inner shape and
# tongue, no detached outline or sprite bubble; the moving panels cover it.
cavity=Image.new('RGB',(64,38),C['cream']);d=ImageDraw.Draw(cavity)
# The visible centre slice continues the cream cheeks at both panel edges.
# Only the inner mouth expands; the outer cheeks don't detach into blocks.
r(d,'cream_shadow',(0,0,1,37));r(d,'cream_shadow',(62,0,63,37));r(d,'cream_mid',(2,0,5,37));r(d,'cream_mid',(59,0,61,37))
poly(d,'black',[(18,0),(46,0),(46,6),(49,9),(52,14),(53,20),(52,26),(49,31),(46,34),(46,37),(18,37),(18,34),(15,31),(12,26),(11,20),(12,14),(15,9),(18,6)])
poly(d,'mouth',[(20,2),(44,2),(44,7),(47,11),(50,15),(51,20),(50,25),(47,30),(44,33),(44,35),(20,35),(20,33),(17,30),(14,25),(13,20),(14,15),(17,11),(20,7)])
poly(d,'tongue_shadow',[(16,27),(19,23),(24,21),(29,21),(32,23),(35,21),(40,21),(45,23),(48,27),(44,32),(40,34),(24,34),(20,32)])
poly(d,'tongue',[(19,27),(22,24),(27,23),(31,25),(33,25),(37,23),(42,24),(45,27),(44,29),(40,31),(24,31),(20,29)])
# Match the exact visible cheek edges to the moving face and jaw at yawn hold.
for y in range(38):
 for x in range(17):
  source=upper.getpixel((x,71)) if y<20 else lower.getpixel((x,0))
  if x<10 or y<8 or y>34:cavity.putpixel((x,y),source)
 for x in range(47,64):
  source=upper.getpixel((x,71)) if y<20 else lower.getpixel((x,0))
  if x>53 or y<8 or y>34:cavity.putpixel((x,y),source)
# Teeth stay on the moving upper lip; the cavity itself has none.
def svg(img,klass):
 colors=defaultdict(list);w,h=img.size
 for y in range(h):
  x=0
  while x<w:
   c=img.getpixel((x,y));start=x;x+=1
   while x<w and img.getpixel((x,y))==c:x+=1
   colors[c].append(f'M{start} {y}h{x-start}v1h-{x-start}z')
 return f'<svg class="{klass}" aria-hidden="true" viewBox="0 0 {w} {h}" preserveAspectRatio="none" shape-rendering="crispEdges">'+''.join(f'<path fill="{pal(c)}" d="{"".join(runs)}"/>' for c,runs in colors.items())+'</svg>'
def main():
 parser=argparse.ArgumentParser(description="Render the original Snorlax launcher artwork as integer pixel paths.")
 parser.add_argument("--index",default="dist/index.html",help="Existing Studio index.html to update")
 parser.add_argument("--preview-dir",help="Optionally save logical pixel-resolution QA previews")
 args=parser.parse_args()
 if args.preview_dir:
  target=Path(args.preview_dir);target.mkdir(parents=True,exist_ok=True)
  closed=Image.new('RGB',(64,144));closed.paste(upper,(0,0));closed.paste(lower,(0,72));closed.save(target/'snorlax-native-closed.png')
  cavity.save(target/'snorlax-native-mouth.png');opened=Image.new('RGB',(64,144),C['body']);opened.paste(cavity,(0,53));opened.paste(upper,(0,-12));opened.paste(lower,(0,91));opened.save(target/'snorlax-native-yawn.png')
 p=Path(args.index);text=p.read_text()
 assets=[(upper,'intro-snorlax-face'),(upper.crop((0,71,64,72)),'intro-snorlax-lip-seam'),(lower,'intro-snorlax-jaw'),(cavity,'intro-snorlax-mouth')]
 for img,klass in assets:
  replacement=svg(img,klass);pattern=r'<svg class="'+re.escape(klass)+r'"[^>]*>.*?</svg>'
  if len(re.findall(pattern,text,re.S))!=1:raise ValueError('Expected exactly one existing '+klass+' layer')
  text=re.sub(pattern,lambda _:replacement,text,count=1,flags=re.S)
 p.write_text(text)
 print('Original palette colours',len(set(upper.getdata())|set(lower.getdata())|set(cavity.getdata())))
if __name__=='__main__':main()
