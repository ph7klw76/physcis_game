"""Headless GPU flight unit. Meshes, materials and terrain are generated locally."""
from pathlib import Path
import math,functools
from math import sin,cos,pi
import numpy as np
import moderngl as gl
import cairo as ca
from PIL import Image
W,H=1920,1080
def rot(a,b=0,c=0):
 return np.array([[cos(c),-sin(c),0],[sin(c),cos(c),0],[0,0,1]])@np.array([[cos(b),0,sin(b)],[0,1,0],[-sin(b),0,cos(b)]])@np.array([[1,0,0],[0,cos(a),-sin(a)],[0,sin(a),cos(a)]])
def noise():
 rng=np.random.default_rng(4782)
 size=2048
 layers=np.zeros((size,size,3),'f')
 for k in range(3,12):
  n=2**k
  data=rng.integers(0,256,(n,n,3),'uint8')
  pad=2*size//n
  layer=Image.fromarray(np.pad(data,((2,2),(2,2),(0,0)),mode="wrap")).resize((size+2*pad,)*2,Image.Resampling.BICUBIC)
  layers+=(np.asarray(layer)[pad:-pad,pad:-pad].astype('f')-128)*.76**(k-3)
 return np.clip(128+layers*.38,0,255).astype('uint8').tobytes()

# Local longitudinal axis is +X. Chamfered frames and cylindrical sections
# use flat face normals to catch the key light as they roll past the lens.
@functools.lru_cache(None)
def primitive(n):
 verts=[]
 def face(a,b,c):
  normal=np.cross(b-a,c-a)
  for p in (a,b,c):verts.append([*p,*normal])
 r=.5/math.cos(pi/n)
 rim=[np.array([-.5,r*cos((2*k+1)*pi/n),r*sin((2*k+1)*pi/n)]) for k in range(n)]
 step=np.array([1.,0,0])
 for k,b in enumerate(rim):
  a=rim[k-1]
  face(a,b,b+step);face(a,b+step,a+step)
  face(np.array([-.5,0,0]),b,a);face(np.array([.5,0,0]),a+step,b+step)
 return np.array(verts)
def build(kind):
 rng=np.random.default_rng(113)
 parts=[]
 def block(p,size,mat=0,n=4,R=np.eye(3)):
  data=primitive(n)
  pos=data[:,:3]*size@R.T+p
  normals=(data[:,3:]/size)@R.T
  normals/=np.linalg.norm(normals,axis=1)[:,None]
  parts.append(np.column_stack([pos,normals,np.full(len(data),mat)]))
 def radiator(x,y,z,span,length,R):
  block((x,y,z),(length,.028,span),1,4,R)
  for k in range(7):
   p=R@[0,0,(k-3)*span/7]+[x,y,z]
   block(p,(length*.97,.04,span/7*.95),5,4,R)
  for k in [-1,0,1]:
   block(R@[k*length*.49,0,0]+[x,y,z],(.023,.052,span),0,4,R)
 if kind=='dawn':
  block((0,0,0),(4.6,.53,.53),1,8)
  # Docking spine, pressure hulls, bow observatory and running lamps.
  for x,l,r,m in [(-2,.9,.91,1),(-1.76,.26,1,2),(-1.36,.47,.85,0),(.82,.27,.93,1),(1.31,.72,.95,0),(1.58,.17,.98,2),(1.9,.43,.84,0),(2.18,.19,.7,1),(2.33,.16,.53,0),(2.43,.08,.34,1)]:
   block((x,0,0),(l,r,r),m,12)
  block((1.65,.32,0),(1.15,.35,.65),0,8)
  block((1.76,.49,0),(.84,.16,.56),1,8)
  block((1.66,.58,0),(.79,.07,.54),0,8)
  for side in (-1,1):
   for k in range(8):
    block((1.51+k*.077,.502,.28*side),(.052,.048,.016),4)
   for k in range(4):
    x=-.98+.49*k
    block((x,.02,.44*side),(.45,.75,.49),0,8)
    block((x,.02,.44*side),(.076,.77,.5),2 if k in (0,3) else 1,8)
    block((x,.04,.69*side),(.32,.18,.055),1)
    for h in range(3):block((x-.106+.11*h,.06,.718*side),(.063,.061,.01),3)
   block((-1.42,0,.82*side),(.69,.34,1.43),1)
   block((-1.45,.23,.89*side),(.41,.17,1.18),0)
   z=1.22*side
   for x,l,r,m in [(-1.64,1.62,.61,0),(-1.21,.19,.64,2),(-.85,.28,.5,1),(-.66,.11,.35,0),(-2.33,.38,.72,1),(-2.54,.14,.62,0),(-2.7,.25,.54,1),(-2.83,.03,.43,3)]:
    block((x,0,z),(l,r,r),m,12)
   for k in range(11):block((-2.71+k*.05,0,z),(.022,.59,.59),6,12)
   for k in range(18):
    R=rot(2*pi*k/18)
    block(R@[0,.326,0]+[-1.78,0,z],(.62,.043,.06),1 if k%4 else 6,4,R)
   block((-.05,-.38,.91*side),(.1,.12,1.57),1)
   radiator(-.06,-.38,1.29*side,1.06,1.54,rot(-.21*side))
   block((.69,-.48,1.79*side),(.07,.08,.08),4)
  for k in range(220):
   a=rng.integers(12)*pi/6;R=rot(a)
   x,r=[(-1.98,.46),(1.28,.48),(.825,.47),(-1.36,.43)][k%4]
   block(R@[rng.uniform(-.107,.107),r,rng.uniform(-.085,.085)]+[x,0,0],(rng.uniform(.025,.125),rng.uniform(.01,.054),.026),int(rng.choice([0,1,6])),4,R)
  for k in range(156):
   a=rng.integers(12)*pi/6+pi/12;R=rot(a)
   x=rng.uniform(-1.22,.74)
   block(R@[0,.316,0]+[x,0,0],(rng.uniform(.07,.32),rng.uniform(.08,.19),.092),int(rng.choice([0,1,6])),4,R)
  for x,h in [(1.27,.81),(-1.29,1.05),(-1.41,.83)]:
   block((x,h*.5,0),(.023,h,.023),0)
   block((x,h,0),(.05,.039,.05),4)
 else:
  station=kind=='meridian'
  block((0,0,0),(2.8,.46,.46),1,12)
  for x in np.arange(-1.4,1.42,.22):
   block((x,0,0),(.16,.64,.64),0 if abs(x)>.22 else 2,12)
  for side in (-1,1):
   block((side*1.43,0,0),(.11,.52,.52),1,16)
   block((side*1.5,0,0),(.04,.28,.28),3,16)
  if station:
   for k in range(48):
    R=rot(2*pi*k/48)
    def ring(x,r,sz,mat):block(R@[x,r,0],sz,mat,4,R)
    if k%4==0:ring(0,1,(.13,1.58,.14),1);ring(0,1.41,(.23,.62,.19),0)
    ring(0,1.84,(.46,.31,.245),1)
    ring(0,1.92,(.59,.28,.236),2 if k%6==0 else 0)
    ring(0,2.08,(.38,.095,.19),6)
    for s in (-1,1):
     ring(.31*s,1.92,(.04,.078,.17),4 if k%3 else 3)
     ring(.17*s,1.55,(.043,.043,.205),0)
     if k%6==0:ring(.61*s,1.9,(.65,.14,.18),1)
     if k%2==0:ring(.65*s,1.88,(.62,.027,.248),5)
  else:
   for k in range(4):
    R=rot(k*pi/2)
    block(R@[0,0,1],(.079,.08,1.78),1,4,R)
    radiator(0,*(R@[0,0,1.43])[1:],1.86,1.05,R)
   for k in range(4):
    block((1.34+.085*k,0,0),(.081,1.22-.18*k,1.22-.18*k),0,32)
   block((1.82,0,0),(.61,.04,.04),1)
   block((2.13,0,0),(.15,.11,.11),4)
 return np.concatenate(parts).astype('f')

quad="""#version 330
out vec2 xy;
void main(){
 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(xy,0.,1.);
}"""
plate="""#version 330
uniform sampler2D sky;
uniform vec2 pan;
in vec2 xy;
out vec4 color;
void main(){
 vec2 p=xy*vec2(.395,-.395)+.5+pan;
 vec3 c=texture(sky,p).rgb;
 color=vec4(c.bgr*(1.-.22*dot(xy,xy)),1.);
}"""
vertex="""#version 330
in vec3 point,norm;
in float surface;
uniform mat3 rotation,shadow;
uniform vec3 center;
uniform float pass;
out vec3 local,normal,eye;
out vec4 proj;
flat out int mat;
void main(){
 local=point;
 vec3 p=rotation*point;
 proj=vec4(shadow*p*.32,1.);
 normal=rotation*norm;
 eye=p+center;
 float z=-eye.z;
 mat=int(surface);
 gl_Position=pass>0.?proj:vec4(1.38*eye.x,-2.45*eye.y,1.004*z-.80,z);
}"""
def unit(x):return x/np.linalg.norm(x)
def matrix(m):return np.array(m.T,dtype='f').tobytes()
class Flight:
 def __init__(self):
  c=self.ctx=gl.create_standalone_context(require=330)
  self.frame=c.simple_framebuffer((W,H),components=4)
  self.dst=bytearray(W*H*4)
  self.depth=c.depth_texture((1024,1024))
  self.map=c.framebuffer(depth_attachment=self.depth)
  self.mapTex=c.texture((2440,1372),3)
  self.orbit=c.framebuffer(self.mapTex)
  self.geology=c.texture((2048,2048),3,noise())
  self.geology.build_mipmaps()
  def program(f,v=quad):
   return c.program(vertex_shader=v,fragment_shader=Path('film/'+f+'.frag').read_text() if f in ['orbit','hull'] else f)
  self.scene=program('orbit')
  self.sky=c.vertex_array(self.scene,[])
  self.screen=program(plate)
  self.show=c.vertex_array(self.screen,[])
  self.shader=program('hull',vertex)
  self.mesh={name:c.vertex_array(self.shader,[(c.buffer(build(name)),'3f 3f 1f','point','norm','surface')]) for name in ('dawn','meridian','scout')}
  self.shader['depth']=1
  self.screen['sky']=2
  self.geology.use(0)
  self.depth.use(1)
  self.mapTex.use(2)
 def setup(self,i,j):
  self.i=i;self.j=j
  self.orbit.use()
  self.ctx.disable(gl.DEPTH_TEST)
  a=[2.26,2.62,1.32,1.96,2.91,2.14,1.12,2.58,1.98,2.37,2.48][i]-.46*(j%3)
  self.sun=unit(np.array([cos(a),sin(a),[-.155,.18,-.42][(i+j)%3]]))
  tint=['54aaff','79bdff','9486eb','d8934a','d26a4b','21a89f','f1b56b','3d68de','c071ad','ff9558','509dea'][i]
  tint=tuple(v/255 for v in bytes.fromhex(tint))
  r=[.86,.47,1.09,.69,.39,1.4,.58,.97,.34,.73,1.15][i]
  if j==1:r=.42 if r>.7 else 1.1
  if j==5:r=.29+i*.019
  x=[.52,.69,-.49,.84,.46,.27][j]
  y=[.18,.12,-.29,.08,.21,.27][j]-r
  if r<.61:y=-.16
  if j==1:x=-.53
  for name,val in dict(tint=tint,light=tuple(self.sun),center=(x,y),seed=(.137*i+.034*j,.315*i+.06*j),radius=r,tilt=.13*(i%5-2)+.18,rings=float(i in (1,4,6,8,10) or j==5)).items():self.scene[name].value=val
  self.sky.render(vertices=3)
  self.shader['light'].value=tuple(self.sun)
  self.shader['tint'].value=tint
  right=unit(np.cross([0,0,1],self.sun))
  self.shader['shadow'].write(matrix(np.array([right,np.cross(right,self.sun),-self.sun])))
 def model(self,kind,x,y,z,R):
  if kind=='dawn' and R[2,0]<-.44 and self.i!=3:
   for s in (-1,1):
    X,Y,Z=R@[-2.86,0,1.22*s]+[x*z/1.38,y*z/2.45,-z]
    self.glows.append((640*(1-1.38*X/Z),360*(1+2.45*Y/Z),-620/Z))
  self.map.use();self.map.clear()
  self.shader['rotation'].write(matrix(R))
  self.shader['center'].value=(x*z/1.38,y*z/2.45,-z)
  self.shader['pass'].value=1
  self.mesh[kind].render()
  self.frame.use()
  self.shader['pass'].value=0
  self.mesh[kind].render()
 def render(self,u):
  self.glows=[]
  i=self.i;j=self.j
  self.ctx.disable(gl.DEPTH_TEST)
  self.frame.use();self.frame.clear()
  self.screen['pan'].value=((u-.5)*(.12 if j%2 else -.078),.035*sin(u*2+i))
  self.show.render(vertices=3)
  self.ctx.enable(gl.DEPTH_TEST)
  roll=.1*(i%6)-.23
  if j==0:
   ang=[-.52,.65,-.91,-.74,.61,.24,-.89,.88,-.4,.38,-1.05][i]
   self.model('dawn',.04+.47*u,.12+roll*(u-.5),[4.6+4.3*u,9-4.5*u,5.4+1.8*u][i%3],rot(.35+.34*u+roll,ang+.43*(u-.45),roll+.17*u))
  elif j==1:
   dest='meridian' if i in (0,4,5,7,9,10) else 'scout'
   self.model(dest,.35-.29*u,.07,[8.-3.*u,4.6+3.5*u,6.-1.4*u][i%3],rot(.44*u+i,.74+u*.66,.3+roll))
   if i in (2,6):self.model('scout',-.85+.53*u,-.6+.44*u,14+u*6,rot(.3+u,.4+u,.3))
  elif j==5:
   self.model('dawn',.42+.17*u,.07+.25*u,5.1+12*u,rot(.32+.34*u,1.03+.34*u,.29+roll))
  elif j==2:
   self.model('dawn',.47,.09,8.-3*u,rot(.2,.98-.7*u,.2))
  elif j==3:
   self.model('scout',.42,.18,5+5*u,rot(1.5*u,1.36,.43))
  else:
   self.model('meridian',.42,.1,9-3.2*u,rot(.83*u,1.11,-.1))
  self.frame.read_into(self.dst,components=4)
  return ca.ImageSurface.create_for_data(self.dst,ca.FORMAT_RGB24,W,H)
