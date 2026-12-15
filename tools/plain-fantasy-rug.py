from pathlib import Path
from PIL import Image,ImageFilter
import random
root=Path('D:/Outsider/assets/style/fantasy');im=Image.open(root/'blue-rug.png').convert('RGB');w,h=im.size;mask=Image.new('L',im.size);p=im.load();m=mask.load();samples=[]
for y in range(20,h-20):
 for x in range(24,w-24):
  r,g,b=p[x,y]
  if x<100 and b>r and b>=g-3:samples.append((r,g,b))
  if w*.27<x<w*.74 and h*.18<y<h*.83 and r>b*1.1 and g>b*1.05:m[x,y]=255
mask=mask.filter(ImageFilter.MaxFilter(5));m=mask.load();rng=random.Random(72)
for y in range(h):
 for x in range(w):
  if m[x,y]:p[x,y]=samples[rng.randrange(len(samples))]
im.save(root/'blue-rug-plain.png');print('Removed decorative central carpet emblem; border retained.')
