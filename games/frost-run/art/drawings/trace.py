"""Traces a picture on nothing (an RGBA PNG; its own size is the drawing's units) into the fewest flat, smooth shapes that still read. Needs: pip install vtracer opencv-python-headless pillow numpy.

    shapes(image, colours=18, least=.95)   ->  [(colour, path data), ...], from the back to the front
    group(shapes)                          ->  the SVG of them

vtracer finds the shapes; its own curves are far too long for 16 KB, so only its corners are taken, thinned out, and joined again by short curves in whole numbers. Then every two shapes of one colour
that nothing lies between become one. `colours` (12 to 22), `least` (how far a line may stray, .75 to 1.6) and `speckle` (the smallest shape kept) are what the size is turned down with.
"""
import vtracer, re, io, cv2, math, numpy as np
from PIL import Image
def flatten(im, colours, smooth, even=5):
    a=np.asarray(im.convert("RGBA")).copy(); alpha=a[...,3]; solid=alpha>110
    rgb=a[...,:3].copy(); k=np.ones((3,3),np.uint8); filled=rgb.copy(); known=(alpha>200).astype(np.uint8)
    for _ in range(4):
        grown=cv2.dilate(filled*known[...,None],k); new=cv2.dilate(known,k); filled=np.where((known==0)[...,None]&(new==1)[...,None],grown,filled); known=new
    rgb=np.where(known[...,None]==1,filled,rgb)
    rgb=cv2.pyrMeanShiftFiltering(rgb,smooth[0],smooth[1])
    lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(np.float32); pts=lab[solid]
    rng=np.random.default_rng(1); some=pts[rng.choice(len(pts),min(len(pts),40000),replace=False)]
    cv2.setRNGSeed(7); _,_,c=cv2.kmeans(some,colours,None,(3,40,0.4),3,cv2.KMEANS_PP_CENTERS)
    d=((pts[:,None,:]-c[None])**2).sum(-1).argmin(1); out=np.zeros_like(lab); out[solid]=c[d]
    # ragged edges between two colours are evened out: each point takes the colour most of those round it have
    label=np.zeros(solid.shape,np.uint8); label[solid]=d; votes=np.stack([cv2.blur(((label==k)&solid).astype(np.float32),(even,even)) for k in range(colours)]); label=votes.argmax(0)
    out[solid]=c[label[solid]]
    q=cv2.cvtColor(out.clip(0,255).astype(np.uint8),cv2.COLOR_LAB2RGB)
    return np.dstack([q,np.where(solid,255,0).astype(np.uint8)])
token=re.compile(r"[a-zA-Z]|-?\d*\.?\d+")
def polygons(d):
    t=token.findall(d); i=0; x=y=0.; sx=sy=0.; subs=[]; cur=[]; c=None
    while i<len(t):
        if t[i].isalpha(): c=t[i]; i+=1
        if c in "Zz":
            if cur: subs.append(cur); cur=[]
            x,y=sx,sy; continue
        if c in "Hh": v=float(t[i]); i+=1; x=v if c=="H" else x+v
        elif c in "Vv": v=float(t[i]); i+=1; y=v if c=="V" else y+v
        else:
            a,b=float(t[i]),float(t[i+1]); i+=2
            if c in "ml": a,b=x+a,y+b
            x,y=a,b
            if c in "Mm":
                if cur: subs.append(cur); cur=[]
                sx,sy=x,y; c="L" if c=="M" else "l"
        cur.append((x,y))
    if cur: subs.append(cur)
    return subs
def simpler(p,least):
    # as few points as keep every other within `least` of the line
    p=[q for k,q in enumerate(p) if q!=p[k-1]]
    if len(p)<4: return p
    c=cv2.approxPolyDP(np.array(p,np.float32).reshape(-1,1,2),least,True).reshape(-1,2)
    return [tuple(map(float,q)) for q in c]
class Pen:
    def __init__(s): s.out=""; s.x=s.y=0; s.last=""; s.cmd=""
    def num(s,v):
        t=str(v); s.out+=t if s.last=="a" or t.startswith("-") else " "+t; s.last="n"
    def op(s,c):
        if s.cmd!=c or c=="m": s.out+=c; s.last="a"; s.cmd=c
    def to(s,c,*pts):
        s.op(c)
        for q in pts: s.num(q[0]-s.x); s.num(q[1]-s.y)
        s.x,s.y=pts[-1]
    def move(s,q):
        s.out+="M"; s.last="a"; s.cmd=""; s.num(q[0]); s.num(q[1]); s.x,s.y=q
def curve(pen,p,sharp):
    n=len(p); r=lambda q:(int(round(q[0])),int(round(q[1]))); mid=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2)
    def turn(k):
        a,b,c=p[k-1],p[k],p[(k+1)%n]; u=math.atan2(b[1]-a[1],b[0]-a[0]); v=math.atan2(c[1]-b[1],c[0]-b[0]); return abs((v-u+math.pi)%(2*math.pi)-math.pi)
    hard=[turn(k)>sharp for k in range(n)]
    pen.move(r(mid(p[-1],p[0])))
    for k in range(n):
        here=r(p[k]); end=r(mid(p[k],p[(k+1)%n]))
        if hard[k]: pen.to("l",here); 
        elif here!=(pen.x,pen.y) and here!=end: pen.to("q",here,end); continue
        if end!=(pen.x,pen.y): pen.to("l",end)
    pen.out+="z"; pen.cmd=""; pen.last="a"
def shapes(im, colours=16, smooth=(9,18), speckle=8, least=0.9, sharp=1.05, even=5):
    q=flatten(im,colours,smooth,even); h,w=q.shape[:2]
    s=vtracer.convert_pixels(q.tobytes(),w,h,vtracer.Config(filter_speckle=speckle,color_precision=8,layer_difference=0,path_precision=0,length_threshold=3.5,corner_threshold=60,mode="polygon"))
    got=[]
    for m in re.finditer(r"<path ([^>]*)/>",s):
        at=dict(re.findall(r'([\w-]+)="([^"]*)"',m[1])); dx=dy=0.
        if "transform" in at: dx,dy=map(float,re.findall(r"-?[\d.]+",at["transform"])[:2])
        subs=[simpler([(x+dx,y+dy) for x,y in sub],least) for sub in polygons(at["d"])]; subs=[s for s in subs if len(s)>2]
        if not subs: continue
        mask=np.zeros((h,w),np.uint8); cv2.fillPoly(mask,[np.round(np.array(s)).astype(np.int32) for s in subs],1)
        if mask.sum()<speckle*2: continue
        got.append([at["fill"].lower(),subs,mask])
    # the same colour twice is one shape, where nothing drawn between the two lies over the second
    k=0
    while k<len(got):
        for j in range(k-1,-1,-1):
            if got[j][0]==got[k][0]: got[j][1]+=got[k][1]; got[j][2]|=got[k][2]; got.pop(k); k-=1; break
            if (got[j][2]&got[k][2]).any(): break
        k+=1
    out=[]
    for fill,subs,_ in got:
        for part in split(subs,sharp): out.append((fill,part))
    return out
def split(subs,sharp,most=3900):
    done=[]; pen=Pen()
    for s in subs:
        one=Pen(); curve(one,s,sharp)
        if pen.out and len(pen.out)+len(one.out)>most: done.append(pen.out); pen=Pen()
        curve(pen,s,sharp)
    done.append(pen.out); return done
def group(got, place=None):
    c=lambda f: "#"+f[1]+f[3]+f[5] if f[1]==f[2] and f[3]==f[4] and f[5]==f[6] else f
    body="".join(f'<path d="{d}" fill="{c(f)}"/>' for f,d in got)
    return f'<g transform="{place}">{body}</g>' if place else body
