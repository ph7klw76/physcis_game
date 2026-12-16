"""Render the two laboratory instrument sweeps per world with Manim's Cairo camera."""
import json, math,sys,runpy,io
from pathlib import Path
import numpy as np
from manim import Camera,VMobject,Dot,Circle,Rectangle,Polygon
from math import sin,cos,pi
path=Path('../renders')
# The project's Python reference is executable as a stdin program.
sys.stdin=io.StringIO('[]')
oracle=runpy.run_path('tests/oracle.py')['oracle']
data=json.loads((path/'sweep.json').read_text(encoding='utf8'))
C='#62deff';G='#93ffcd';A='#ffb776';D='#304965'
cam=Camera(pixel_width=1050,pixel_height=450,frame_width=14,frame_height=6,background_color='#000000')
def p(x,y):return np.array([x,y,0.])
def line(points,color=C,w=6):
 objects.append(VMobject(stroke_color=color,stroke_width=w).set_points_as_corners([p(*v) for v in points]))
def circle(x,y,r,c,fill=0):
 objects.append(Circle(radius=r,color=c,stroke_width=4,fill_opacity=fill).move_to(p(x,y)))
def arrow(x,y,dx,dy,c=A):
 if abs(dx)+abs(dy)<.025:return
 v=np.array([dx,dy]); L=np.linalg.norm(v); n=v/L; side=np.array([-n[1],n[0]]);end=np.array([x,y])+v
 a=end-min(.24,.45*L)*n
 line([(x,y),end],c,8)
 objects.append(Polygon(*[p(*q) for q in (end,a+.11*side,a-.11*side)],color=c,fill_opacity=1))
checked=0
for entry in data:
 i=entry['i']; param=entry['params']
 if len(sys.argv)>1 and str(i+1) not in sys.argv:continue
 for b,rows in enumerate(entry['passes']):
  for j,(x,z,expected) in enumerate(rows):
   y=oracle(i,param,x,z)
   assert abs(y-expected)<2e-6*max(1,abs(y)),(i,j,y,expected)
   checked+=1
   file=path/f'rig-{i+1}-{b}-{j}.png'
   if file.exists() and "--refresh" not in sys.argv:continue
   objects=[]
   t=j/30
   if i in (0,3,9):
    c=-5;pos=c+2.25*x
    circle(c,0,.72+.08*abs(z),C,.2);circle(c,0,.56,G,.45)
    for r in (1.3,1.7,2.2):circle(c,0,r,D)
    line([(c,-1.6),(pos,-1.6)],D)
    for v in [c,pos]:line([(v,-1.42),(v,-1.78)],C)
    circle(pos,0,.23,G,1)
    arrow(pos,0,(1 if i==3 else -1)*1.95*math.tanh(y*(2.1 if i==3 else .4)),0)
    if i==9:arrow(pos,0,0,z*.8,C)
   if i in (1,2,5):
    pos=-1 if i!=5 else 0
    for k in range(8):
     for l in range(5):
      xx=-6+((k*1.6-.45*t*x)%12.8)
      circle(xx,l-2,.037*(z if i==2 else 1),D,1)
    circle(pos,0,.4,C,.6);arrow(pos,0,x*(.7 if i!=5 else 1.5),0,C)
    if i==5:arrow(pos,0,0,2.5*math.tanh(y*.5))
    elif i==2:arrow(pos,0,-4*math.tanh(y*.2),0)
    else:arrow(pos,1.12,4*math.tanh(y*.5),0)
   if i==4:
    # Release positions of two separate trials, rather than a sinusoidal approximation.
    for sign in (-1,1):line([(sign*x,-1.4),(sign*x,1.4)],D)
    line([(-6,-1.4),(-6,1.4)],G)
    line([(-6+(x+5.55)*k/40,.45*(1 if k%2 else -1) if 0<k<40 else 0)for k in range(41)])
    circle(x,0,.4*z**.33,A,1)
    arrow(x,-1.8,-x,0,G)
   if i==6:
    # Snapshot at 0.7 s for each k. Compare at fixed phase origin.
    line([(-6,0),(6,0)],D)
    line([(u,1.6*sin(x*u-.7*y))for u in np.linspace(-6,6,120)],C,8)
    for n in range(-4,4):
     u=(.7*y+pi/2+2*pi*n)/x
     if abs(u)<6:circle(u,1.6,.11,A,1)
   if i==7:
    span=3*x
    objects.append(Rectangle(width=span,height=4.6,stroke_color=A,fill_color=A,fill_opacity=.19).move_to(p(0,0)))
    for s in [-1,1]:
     line([(s*(span/2+u),math.sqrt(y if s==1 else 1)*1.5*sin(3*s*u*math.sqrt(z)-2*pi*t))for u in np.linspace(0,6-span/2,60)],G if s>0 else C)
   if i==8:
    for k in range(40):
     xx=(k%10)*1.2-5.4;yy=k//10*1.33-2
     d=1 if (k*17)%40<round(20*(1+y)) else -1
     arrow(xx,yy-d*.38,0,d*.76,G if d==1 else A)
   cam.reset().capture_mobjects(objects)
   cam.get_image().convert('RGB').save(file,compress_level=1)
  print(i,b,checked,flush=True)
