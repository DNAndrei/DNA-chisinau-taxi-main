"""Generate original tileable stone, grass and foliage textures from dist."""
import random as R, math as M, numpy as np
from PIL import Image,ImageDraw,ImageFilter
R.seed(413)
rng=np.random.default_rng(42)
def color(c,m):
 return tuple(max(0,min(255,int(i*m))) for i in c)
def grain(im,rough):
 a=np.array(im,dtype=float)
 h,w=a.shape[:2]
 for n,amp in [(1,rough),(4,rough*.6),(16,rough*.45),(64,rough*.5)]:
  noise=Image.fromarray(rng.normal(0,amp,(h//n,w//n)).astype('float32')).resize((w,h),Image.Resampling.BICUBIC)
  a+=np.asarray(noise)[:,:,None]
 return Image.fromarray(np.uint8(a.clip(0,255)))
def tile():
 im=Image.new('RGB',(512,512),(97,91,82))
 d=ImageDraw.Draw(im)
 for j in range(12):
  for i in range(-1,8):
   x=64*i+32*(j%2);y=round(j*512/12);y1=round((j+1)*512/12)
   c=color((194,187,172),R.uniform(.91,1.055))
   d.rounded_rectangle((x+1,y+1,x+63,y1-1),2,fill=c)
   d.line((x+2,y+1,x+61,y+1),fill=color(c,1.18))
   d.line((x+1,y1-1,x+62,y1-1),fill=color(c,.81))
 grain(im,6).save('stone.webp',quality=90)
 im=Image.new('RGB',(512,512),(117,145,73));d=ImageDraw.Draw(im)
 for i in range(30000):
  x,y=R.randrange(512),R.randrange(512)
  d.line((x,y,x+R.randrange(-2,3),y-R.randrange(1,6)),fill=color(R.choice([(140,166,69),(90,122,52),(180,181,99)]),R.uniform(.7,1.1)))
 grain(im,13).save('grass.webp',quality=84)
def foliage():
 im=Image.new('RGBA',(1024,1024))
 d=ImageDraw.Draw(im)
 def leaf(x,y,r,c):
  a=R.random()*6.28;u,v=r*M.sin(a),r*M.cos(a)
  d.polygon([(x-u,y-v),(x+v*.49,y-u*.49),(x+u,y+v),(x-v*.49,y+u*.49)],c)
 for j in range(4):
  cx=256+512*(j%2);cy=256+512*(j//2)
  clusters=[]
  def twig(x,y,a,l,t):
   end=(x+l*M.sin(a),y-l*M.cos(a))
   if max(abs(end[0]-cx),abs(end[1]-cy))>185:return
   d.line((x,y,*end),fill=(76,61,42),width=t)
   if t<=3:clusters.append((*end,R.uniform(26,54)))
   if t>1:
    for s in [-1,1]:twig(*end,a+s*R.uniform(.23,.9),l*R.uniform(.56,.85),t-1)
  for i in range(12):twig(cx,cy,i*M.pi/6,68,5)
  for i in range(80):
   a=R.random()*6.28;r=R.random()*173
   clusters.append((cx+r*M.cos(a),cy+r*M.sin(a),R.uniform(25,49)))
  for x,y,r in clusters:
   light=R.uniform(.7,1.15)*(1-(y-cy)/610)
   c=[(88,127,53),(111,142,54),(81,123,71),(131,149,58)][j]
   d.ellipse((x-r*.66,y-r*.6,x+r*.66,y+r*.66),fill=color(c,light*.55))
   for k in range(88):
    a=R.random()*6.28;q=R.random()**.5*r
    dx=q*M.sin(a);dy=q*M.cos(a)
    k=light*R.uniform(.54,1.48)*(1-.38*dy/r)
    leaf(x+dx,y+dy,R.uniform(2,7),color(c,k))
 im.save('foliage.webp',quality=88)
tile()
foliage()
