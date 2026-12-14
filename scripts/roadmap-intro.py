"""Render the BOCKIS roadmap. Dependencies: pillow, numpy, imageio-ffmpeg."""
from pathlib import Path
import math as m, subprocess, sys, tempfile, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from functools import lru_cache
import imageio_ffmpeg as ff
base=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]).resolve()
W,H,F=1920,1080,30
scenes=[
('BOCKIS','eDEX Desktop UI','Dein Desktop. Deine Steuerung.','ROADMAP   /   VORSCHAU','CORE'),
('Media Center','1.2.11.0','YouTube, Windows-Mixer und Aktionssuche','IN ENTWICKLUNG','AUDIO'),
('Plugin-API','1.2.12.0','Pakete verwalten und Rechte vergeben','GEPLANT','API'),
('Stream Deck','1.2.12.1','Touch Portal und Stream Deck verbinden','GEPLANT','KEYS'),
('Wave Link','1.2.12.2','Audiokanäle und Denon AVR steuern','GEPLANT','MIX'),
('Discord','1.2.13.0','Rich Presence und weitere Panels','GEPLANT','CHAT')]
cyan=(67,230,252); white=(226,246,255); muted=(135,173,201); gold=(255,152,77)
@lru_cache(None)
def font(size,mono=False):
 return ImageFont.truetype(str(base/'assets/fonts'/('share-tech-mono.ttf' if mono else 'rajdhani-700.ttf')),size)
def text(d,x,y,s,size,c=white,mono=False,anchor='lm'):
 d.text((x,y),s,font=font(size,mono),fill=c,anchor=anchor)
def smooth(x):
 x=min(1,max(0,x));return x*x*(3-2*x)
Y,X=np.mgrid[:H,:W]
g=np.exp(-((X-1410)**2+(Y-515)**2)/245000)
bg=Image.fromarray(np.stack([4+4*g,11+30*g,23+43*g],2).astype('uint8'))
del X,Y,g
grid=ImageDraw.Draw(bg)
for x in range(60,W,60):
 for y in range(60,H,60):grid.point((x,y),(31,65,84))
def render(n):
 time=n/F;i=n//120;u=time-i*4
 title,ver,sub,tag,kind=scenes[i];accent=gold if i in (2,4) else cyan
 im=bg.copy();d=ImageDraw.Draw(im);cx,cy=1430,510
 # Rotating instrument rings around the moving glyph
 for j,r in enumerate([360,335,277]):
  box=(cx-r,cy-r,cx+r,cy+r)
  d.ellipse(box,outline=(21,61,82),width=2)
  for k in range(3):
   a=time*(14+j*6)*(-1)**j+k*120+j*35
   d.arc(box,a,a+27+j*7,fill=accent if k==0 else (46,127,158),width=4 if j==1 else 2)
 for k in range(120):
  a=k*m.pi/60+time*.06
  def pt(r):return cx+r*m.cos(a),cy+r*m.sin(a)
  d.line([pt(312),pt(325 if k%5==0 else 317)],accent if k%10==0 else (66,113,139),2)
 s=.8+.2*smooth(u*2)
 def point(x,y):return round(cx+x*s),round(cy+y*s)
 def rect(x,y,w,h,c=cyan,fill=None):
  d.rounded_rectangle([point(x,y),point(x+w,y+h)],radius=8,outline=c,fill=fill,width=4)
 if i==0:
  for k in range(3):
   p=[point((185-k*25)*m.cos(a*m.pi/3+time*.16),(185-k*25)*m.sin(a*m.pi/3+time*.16)) for a in range(7)]
   d.line(p,accent if k==0 else (30,107,130),5)
  text(d,cx,cy,'B',194,white,False,'mm')
 elif i==1:
  for k in range(37):
   h=int((30+135*(.5+.5*m.sin(time*7+k*.46)))*(.33+.67*m.sin(m.pi*k/36)))
   d.line([point(k*11-198,-h),point(k*11-198,h)],gold if k in (14,15,16) else cyan,6)
 elif i==2:
  for k in range(6):
   a=k*m.pi/3+time*.2
   x,y=190*m.cos(a),190*m.sin(a)
   d.line([point(0,0),point(x,y)],(90,138,157),3)
   r=(time*.7+k/6)%1;px,py=point(x*r,y*r)
   d.ellipse((px-6,py-6,px+6,py+6),fill=white)
   rect(x-28,y-28,56,56,cyan,(8,39,55))
  rect(-80,-56,160,112,gold,(8,27,42));text(d,cx,cy,'API',64,white,True,'mm')
 elif i==3:
  rect(-200,-132,400,264,muted,(7,22,36))
  for k in range(15):
   x,y=k%5*72-172,k//5*72-100
   active=k==int(time*4)%15
   rect(x,y,56,56,gold if active else cyan,gold if active else (7,48,66))
   d.line([point(x+16,y+28),point(x+40,y+28)],white,3)
 elif i==4:
  for k in range(5):
   x=78*(k-2);v=95*m.sin(time*2+k*1.7)
   d.line([point(x,-138),point(x,138)],(61,106,129),7)
   d.line([point(x,v),point(x,138)],cyan,7)
   rect(x-26,v-13,52,26,gold,(8,26,38))
 else:
  rect(-164,-115,328,202,cyan,(8,34,51))
  d.line([point(-99,87),point(-99,149),point(-22,87)],cyan,5)
  for k in range(3):
   x,y=point(74*(k-1),-13+12*m.sin(time*5+k))
   d.ellipse((x-14,y-14,x+14,y+14),fill=white)
 # Typography and timeline
 text(d,116,94,'BOCKIS   /   eDEX',35,white,True)
 text(d,1800,94,'ROADMAP    0'+str(i+1)+' / 06',27,muted,True,'rm')
 d.line((116,145,1800,145),(39,75,97),2)
 x=116+int(70*(1-smooth(u/.55)))
 text(d,x,320,tag,31,accent,True)
 text(d,x,462,title,145 if i else 191)
 text(d,x,606,ver,66,accent,True)
 text(d,x,722,sub,43)
 d.line((x,808,x+int(smooth(u/.75)*780),808),(43,84,108),2)
 text(d,cx,908,'[ '+kind+' ]',26,accent,True,'mm')
 for k in range(6):
  x=116+282*k
  d.line((x,977,x+264,977),(33,68,88),6)
  if k<=i:d.line((x,977,x+264*(1 if k<i else u/4),977),accent if k==i else muted,6)
 fade=smooth(u/.24)*smooth((4-u)/.34)
 if fade<1:im=Image.blend(bg,im,fade)
 return im
def audio(path):
 rate=48000;track=np.zeros(24*rate)
 for j in range(48):
  t=np.arange(min(rate*2,len(track)-j*rate//2))/rate
  basehz=[55,65.406,49,73.416,55,49][j//8]
  hz=basehz*[4,6,8,12,8,6,12,16][j%8]
  wavelet=.14*np.sin(2*m.pi*hz*t)*np.exp(-5*t)*(1-np.exp(-150*t))
  if j%2==0:wavelet+=.26*np.sin(2*m.pi*basehz*t)*np.exp(-2.7*t)*(1-np.exp(-60*t))+.24*np.sin(2*m.pi*(47*t+1.6*(1-np.exp(-40*t))))*np.exp(-12*t)
  if j%8==0:
   for ratio in [2,3,4,5]:wavelet+=.05*np.sin(2*m.pi*basehz*ratio*t)*np.sin(m.pi*t/2)**2
  track[j*rate//2:j*rate//2+len(t)]+=wavelet
 track[-rate:]*=np.linspace(1,0,rate)
 with wave.open(str(path),'wb') as w:
  w.setparams((1,2,rate,0,'NONE',''));w.writeframes((track*31000).astype('<i2').tobytes())
with tempfile.TemporaryDirectory() as tmp:
 wav=Path(tmp)/'score.wav';audio(wav)
 p=subprocess.Popen([ff.get_ffmpeg_exe(),'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','30','-i','-','-i',str(wav),'-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
 for n in range(720):
  frame=render(n)
  if n==300:frame.save(out.with_suffix('.png'))
  p.stdin.write(frame.tobytes())
 p.stdin.close()
 if p.wait():raise RuntimeError('Encoding failed')
