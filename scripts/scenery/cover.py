"""The book's cover: the white page is snow, and he skis a V into it. Run it again after a change."""
import os
import math, random, numpy as np
from PIL import Image, ImageDraw, ImageFont
W,H,Q=494,704,4; ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
FONT=ROOT+'/app/fonts/DepartureMono-Regular.ttf'
INK='#17244f'; hx=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))
B4=np.array([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]).reshape(4,4); YS,XS=np.mgrid[0:H,0:W]; BAY=(B4[YS%4,XS%4]+.5)/16
def bez(p,n=160): return [tuple(sum(c*q[k] for c,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),p)) for k in (0,1)) for t in [i/n for i in range(n+1)]]
class Big:
    """Drawn four times too large with hard edges, so every dot ends up one clean colour."""
    def __init__(s): s.im=Image.new('RGBA',(W*Q,H*Q),(0,0,0,0)); s.d=ImageDraw.Draw(s.im)
    def poly(s,pts,c): s.d.polygon([(x*Q,y*Q) for x,y in pts],fill=c)
    def dot(s,x,y,r,c,ry=None): ry=ry or r; s.d.ellipse(((x-r)*Q,(y-ry)*Q,(x+r)*Q,(y+ry)*Q),fill=c)
    def line(s,pts,w,c,cap=True):
        for a,b in zip(pts,pts[1:]):
            L=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; nx,ny=-(b[1]-a[1])/L*w/2,(b[0]-a[0])/L*w/2; s.poly([(a[0]+nx,a[1]+ny),(b[0]+nx,b[1]+ny),(b[0]-nx,b[1]-ny),(a[0]-nx,a[1]-ny)],c)
            if cap: s.dot(*a,w/2,c); s.dot(*b,w/2,c)
    def small(s):
        a=np.asarray(s.im); return a[Q//2::Q,Q//2::Q].copy()
def lay(img,a): m=a[...,3]>0; img[m]=a[m][:,:3]
def paper():
    img=np.full((H,W,3),255,np.uint8); return img
def spine(img):
    for c,v in enumerate([226,236,244,250,253,254,250,238,228,226,236,248]): img[:,c]=np.minimum(img[:,c],np.array([v-6,v-2,v])) if v<250 else img[:,c]
def text(img,x,y,t,size=22,c=INK,anchor='l'):
    im=Image.fromarray(img); d=ImageDraw.Draw(im); d.fontmode='1'; f=ImageFont.truetype(FONT,size); w=d.textlength(t,font=f); d.text((x-(w if anchor=='r' else w/2 if anchor=='m' else 0),y),t,font=f,fill=c); img[:]=np.asarray(im)
def turnabout(cx,cy,deg,k=1):
    c,n=math.cos(math.radians(deg))*k,math.sin(math.radians(deg))*k; return lambda x,y:(cx+x*c-y*n,cy+x*n+y*c)
TRACK=['#2b49d8','#ffffff','#2b49d8','#ffffff','#2b49d8']; DEEP=['#1c2fa4','#d3deef','#1c2fa4','#d3deef','#1c2fa4']; WIDE=[13,3.4,26,3.4,13]; SNOW=['#2b49d8','#2b49d8','#5c7cf0','#a9bdf6','#d3deef']

def skier(cx,cy,deg,k):
    b=Big(); at=turnabout(cx,cy,deg,k); L=lambda pts,w,c:b.line([at(*p) for p in pts],w*k,c); D=lambda x,y,r,c:b.dot(*at(x,y),r*k,c); G=lambda pts,c:b.poly([at(*p) for p in pts],c)
    # far pole and arm
    L([(-45,-31),(-62,12)],2.2,'#5b6c8c'); L([(-64,6),(-56,8)],2,'#5b6c8c')
    # skis, crossed a little, tips up
    L([(-56,49),(40,37),(58,28)],5,'#17244f'); L([(-48,56),(44,52),(64,44)],5,'#ff4a36'); L([(-46,54.6),(42,50.8)],1.4,'#ffb3a6')
    # legs: bent, trousers dark
    L([(-7,2),(17,18),(4,42)],15,'#22336c'); L([(5,2),(29,21),(17,45)],16,'#2b49d8'); L([(9,4),(30,20)],4,'#5c7cf0')
    for x,y in ((3,45),(17,48)): G([(x-9,y-6),(x+7,y-6),(x+12,y+5),(x-10,y+5)],'#0e1636')
    # scarf in the wind
    tail=[(-8-86*t,-46-9*math.sin(t*6.6)-13*t) for t in [i/40 for i in range(41)]]; L(tail,10,'#ffd838'); L([(x,y+3.4) for x,y in tail],2.6,'#efb71c')
    for a in (15,16,17,25,26,27,35,36,37): x,y=tail[a]; L([(x,y-4.4),(x-.6,y+4.4)],2.2,'#ff9a2e')
    for d in (-4,0,4): x,y=tail[-1]; L([(x,y+d),(x-8,y+d-2)],2,'#ffd838')
    # far arm, body in a big parka
    L([(-9,-28),(-27,-23),(-43,-32)],12,'#d02c24')
    G([(-17,-40),(13,-42),(19,-20),(19,5),(8,12),(-13,10),(-18,-8)],'#ff4a36'); G([(-17,-40),(-9,-41),(-7,10),(-13,10),(-18,-8)],'#d02c24'); L([(4,-38),(6,10)],1.6,'#d02c24')
    L([(-14,9),(12,11)],3,'#17244f')
    # near arm reaching forward with its pole
    L([(9,-30),(27,-18),(45,-30)],12,'#ff4a36'); L([(11,-33),(27,-22)],3,'#ff8674'); D(47,-31,6.4,'#17244f'); L([(47,-31),(60,8)],2.2,'#5b6c8c'); L([(55,4),(62,2)],2,'#5b6c8c'); D(-45,-33,6,'#17244f')
    # fur collar
    for i in range(9): D(-13+3.6*i,-42+1.6*math.sin(i*1.9)+abs(i-4)*-.5,5.2,'#fff3dc')
    for i in range(6): D(-10+4.6*i,-39,3,'#e6cfa4')
    # head
    D(3,-58,13.5,'#c98a5c'); G([(-10,-60),(-5,-46),(-11,-52)],'#241a22'); D(15.5,-55.5,3.6,'#c98a5c')
    G([(1,-52),(16,-53),(14,-45),(6,-43),(0,-47)],'#241a22'); G([(6,-51),(14,-51.5),(13,-49.6),(7,-49)],'#fff'); D(-9,-54,2,'#ffd838')
    # goggles
    G([(1,-63),(17.5,-64),(18,-56),(10,-55),(2,-56)],'#17244f'); G([(3.4,-61.4),(15.6,-62),(16,-57.6),(9,-57),(4,-57.6)],'#2fb4ff'); G([(5,-61),(9,-61.4),(6.5,-57.6),(4.2,-57.8)],'#d9f2ff'); L([(-10,-60),(1,-60)],3.4,'#17244f')
    # hat, with its bobble
    G([(-12,-62),(-11,-72),(-4,-79),(6,-80),(14,-75),(17,-66),(17,-64),(-12,-61)],'#2b49d8'); L([(-12,-63.5),(17,-66)],6.5,'#fff'); L([(-12,-61.4),(17,-63.6)],1.6,'#cfdcf4')
    for x in (-6,1,8): L([(x-1.4,-69.5),(x+1.6,-74),(x+4.4,-70)],2,'#ffd838')
    D(0,-84,7,'#fff'); D(-1.4,-82,4.6,'#cfdcf4'); D(.6,-85.6,4,'#fff')
    return b.small()

def outline(a,c=INK):
    m=a[...,3]>0; g=np.zeros_like(m)
    for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)): g|=np.roll(np.roll(m,dy,0),dx,1)
    o=a.copy(); o[g&~m]=(*hx(c),255); return o

def ski():
    img=paper(); left=bez([(66,-60),(112,150),(156,322),(194,478)]); turn=bez([(194,478),(210,546),(260,552),(284,486)],80); right=bez([(284,486),(316,400),(354,322),(408,256)]); path=left+turn[1:]+right[1:]
    n=len(path)
    def ribbon(shift=(0,0),cols=TRACK,dark=DEEP):
        b=Big(); e=Big()
        for i,c in enumerate(cols):
            wide=WIDE[i]; off=sum(WIDE[:i])+wide/2-sum(WIDE)/2
            for j in range(n-1):
                (x0,y0),(x1,y1)=path[j],path[j+1]; l=math.hypot(x1-x0,y1-y0) or 1; nx,ny=-(y1-y0)/l,(x1-x0)/l
                jn=min(n-1,j+2); (x2,y2),(x3,y3)=path[max(0,jn-1)],path[jn]; l2=math.hypot(x3-x2,y3-y2) or 1; mx,my=-(y3-y2)/l2,(x3-x2)/l2
                a0,a1=off-wide/2,off+wide/2; q=[(x0+nx*a0,y0+ny*a0),(x1+mx*a0,y1+my*a0),(x1+mx*a1,y1+my*a1),(x0+nx*a1,y0+ny*a1)]; q=[(x+shift[0],y+shift[1]) for x,y in q]; b.poly(q,c); e.poly(q,dark[i])
        return b.small(),e.small()
    sh,_=ribbon((9,11),['#c9d6ec']*5); m=(sh[...,3]>0)&(BAY<.62); img[m]=hx('#d3deef')
    top,dk=ribbon(); 
    # it sinks into the snow at the turn: darker there, dot by dot
    depth=np.clip((YS-330)/210,0,1)*np.clip(1-np.abs(XS-240)/150,0,1); lay(img,top); d=(dk[...,3]>0)&(BAY<depth*.8); img[d]=dk[d][:,:3]
    # powder where he left the ground
    random.seed(4)
    for i in range(150):
        t=random.random(); a=-.95+random.gauss(0,.34); r=6+92*t**1.15; x=405+r*math.cos(a)*.62+random.gauss(0,16*(1-t)); y=250+r*math.sin(a)*1.02+random.gauss(0,5); s=random.choice([2,2,3,3,4,5]) if t<.6 else random.choice([1,2,2,3]); x,y=int(x),int(y); 
        if 12<x<W-6 and 4<y<330: img[y:y+s,x:x+s]=hx(random.choice(SNOW))
    a=outline(skier(372,142,-24,1.06)); lay(img,a)
    text(img,40,618,'Varad Puranik',33); text(img,41,658,'Designer and developer',22,'#5b6c8c')
    spine(img); return img

Image.fromarray(ski()).save(ROOT+'/public/work/cover.webp',lossless=True,method=6)
