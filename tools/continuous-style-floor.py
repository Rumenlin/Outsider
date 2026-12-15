from pathlib import Path
from PIL import Image, ImageFilter, ImageChops, ImageStat
import numpy as np,json,argparse
parser=argparse.ArgumentParser();parser.add_argument("--source",default="tower-approved.png");parser.add_argument("--crop",default="60,220,572,364");parser.add_argument("--name",default="stone-floor-continuous");parser.add_argument("--width",type=int,default=1024);parser.add_argument("--height",type=int,default=683);args=parser.parse_args()
root=Path('D:/Outsider/assets/style/fantasy')
src=Image.open(root/args.source).convert('RGB').crop(tuple(map(int,args.crop.split(','))))
low=src.filter(ImageFilter.GaussianBlur(36));mean=tuple(round(v) for v in ImageStat.Stat(src).mean)
src=ImageChops.add(ImageChops.subtract(src,low,offset=128),Image.new('RGB',src.size,mean),offset=-128)
s=np.asarray(src,dtype=np.int32);H,W=args.height,args.width;canvas=np.zeros((H,W,3),dtype=np.int32);rng=np.random.default_rng(53172);ph,pw,oy,ox=96,128,24,32

def cut(cost):
    h,w=cost.shape;dp=cost.copy();parent=np.zeros((h,w),dtype=np.int16)
    for y in range(1,h):
        for x in range(w):
            lo=max(0,x-1);hi=min(w,x+2);p=lo+int(np.argmin(dp[y-1,lo:hi]));dp[y,x]+=dp[y-1,p];parent[y,x]=p
    seam=np.zeros(h,dtype=np.int16);seam[-1]=int(np.argmin(dp[-1]))
    for y in range(h-2,-1,-1):seam[y]=parent[y+1,seam[y+1]]
    return np.arange(w)[None,:]<=seam[:,None]

for y in range(0,H,ph-oy):
    for x in range(0,W,pw-ox):
        h=min(ph,H-y);w=min(pw,W-x);old=canvas[y:y+h,x:x+w];best=None;score=float('inf')
        for k in range(28):
            sy=int(rng.integers(0,s.shape[0]-h+1));sx=int(rng.integers(0,s.shape[1]-w+1));p=s[sy:sy+h,sx:sx+w]
            e=0
            if x:e+=float(np.mean((old[:,:min(ox,w)]-p[:,:min(ox,w)])**2))
            if y:e+=float(np.mean((old[:min(oy,h)]-p[:min(oy,h)])**2))
            if e<score:score=e;best=p.copy()
        mask=np.zeros((h,w),dtype=bool)
        if x:
            n=min(ox,w);mask[:,:n]|=cut(np.mean((old[:,:n]-best[:,:n])**2,axis=2).astype(float))
        if y:
            n=min(oy,h);mask[:n,:]|=cut(np.mean((old[:n,:]-best[:n,:])**2,axis=2).T.astype(float)).T
        canvas[y:y+h,x:x+w]=np.where(mask[:,:,None],old,best)
Image.fromarray(np.clip(canvas,0,255).astype(np.uint8)).save(root/(args.name+'.png'))
info={'source':args.source,'file':args.name+'.png','crop':args.crop,'size':[W,H],'method':'Deterministic minimum-error overlap quilting; single full-map surface without repeating tile joins'}; (root/(args.name+'.json')).write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8'); print('Built continuous floor atlas '+args.name)
