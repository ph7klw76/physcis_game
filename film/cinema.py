"""Editable Cairo compositor for the six shots in each Last Light episode."""
import os,sys,json,subprocess,random,time
from math import pi,sin,cos
from pathlib import Path
import av,cairo as ca,numpy as np
from PIL import Image
root=Path('../renders'); out=Path('public/films')
episodes=json.loads(Path('film/story.json').read_text(encoding='utf8'))
timeline=json.loads(Path('film/timeline.json').read_text(encoding='utf8'))
sim=json.loads((root/'sweep.json').read_text(encoding='utf8'))
W,H=1920,1080
C='72eaff';G='a5f9d9';A='f7bb76';N='07111f';B='15283e';L='b2cbe1';white='f7faff'
colors=['7ce7ff','64dfff','cf95ff','ffac5a','fb8581','65f7de','ffd879','7ebaff','f498e8','ffbd89','c19bff']
questions=['Which model survives?','Does the ratio hold?','Does speed matter?','Which law fits at speed?','Will the probe return?','Can one period fit both?','What changes sign?','Do the speeds agree?','Is the fraction possible?','Sharp jump or crossover?','Can one effect explain it?']
tips=['Test where the forecasts split','Double the separation again','Compare equal pushes','Save one faster run','Check both sides of zero','Compare the shift with noise','Reverse the launch','Track one wave crest','Check the bounds from 0 to 1','Look between your readings','Reverse at a new radius']
def rgb(h):return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def ink(c,a=1):g.set_source_rgba(*rgb(c),max(0,min(a,1)))
def box(x,y,w,h,c,a=1):
 ink(c,a);g.rectangle(x,y,w,h);g.fill()
def line(coords,c,w=1,a=1,fill=False):
 ink(c,a);g.set_line_width(w);g.move_to(*coords[0])
 for p in coords[1:]:g.line_to(*p)
 if fill:g.close_path();g.fill()
 else:g.stroke()
def circle(x,y,r,c,w=1,a=1,fill=False):
 ink(c,a);g.set_line_width(w);g.arc(x,y,max(r,.01),0,2*pi)
 if fill:g.fill()
 else:g.stroke()
def glow(x,y,r,c,alpha):
 p=ca.RadialGradient(x,y,0,x,y,r)
 for d,v in [(0,1),(.2,.36),(.56,.1),(1,0)]:p.add_color_stop_rgba(d,*rgb(c),v*alpha)
 g.set_source(p);g.rectangle(x-r,y-r,2*r,2*r);g.fill()
def text(s,x,y,size=22,c=white,bold=False,maxw=1130,alpha=1,mono=False):
 g.select_font_face('Consolas' if mono else 'Arial',ca.FONT_SLANT_NORMAL,ca.FONT_WEIGHT_BOLD if bold else ca.FONT_WEIGHT_NORMAL)
 g.set_font_size(size);width=g.text_extents(s).x_advance
 if width>maxw:g.set_font_size(size*maxw/width)
 ink(c,alpha);g.move_to(x,y);g.show_text(s)
def plot(i,t,u):
 data=sim[i-1];ys=[p[2] for row in data['passes']for p in row];lo,hi=min(ys),max(ys)
 text(data['y'][0]+'   '+data['y'][1],696,216,23,C,True,454)
 box(692,240,482,235,N,.82)
 for n in range(5):line([(692,240+n*58),(1174,240+n*58)],C,1,.28)
 text(f'{hi:.2g}',628,268,18,L,True,60,mono=True);text(f'{lo:.2g}',628,460,18,L,True,60,mono=True)
 text(f"{data['passes'][0][0][0]:g}",693,501,18,L,True,60,mono=True)
 text(f"{data['passes'][0][60][0]:g}",1138,501,18,L,True,55,mono=True)
 if lo<0<hi:
  zero=455+195*lo/(hi-lo)
  line([(692,zero),(1174,zero)],L,1.6,.7);text("0",664,zero+5,16,L)
 for k,row in enumerate(data['passes']):
  pts=[(706+452*(x-row[0][0])/(row[60][0]-row[0][0]),455-195*(y-lo)/(hi-lo))for x,z,y in row[:61]]
  n=int(min(60,max(0,(u-.24*k)*96)))
  line(pts[:n+1],[C,A][k],3)
  for x,y in pts[:n+1:10]:circle(x,y,5,[C,A][k],1,1,True)
  text(f'{data["z"][0]}   {row[0][1]:g} {data["z"][1]}',697,549+32*k,22,[C,A][k],True,478)
 text(data['x'][0]+'   '+data['x'][1]+'   →',755,505,21,L,True,345)
def lab(i,b,t,u):
 data=sim[i-1];idx=int(120*u)%120
 x,z,y=data['passes'][b][idx]
 text("DEMO   /   "+('SECOND PASS' if b else 'FIRST PASS'),73,167,21,col,True,mono=True)
 text(('New fixed ' + data['z'][0].lower()) if b else ('Vary ' + data['x'][0].lower()),70,234,48,white,True,392)
 for r,(lbl,v) in enumerate(zip(['x','z','y'],[x,z,y])):
  label,unit=data[lbl]
  text(label,75,310+r*101,21,L,True,355)
  text(f'{v:.3g} '+unit,75,352+r*101,38,[C,A,G][r],True,357,mono=True)
 box(480,187,734,351,N,.84)
 for n in range(18):line([(500+n*40,201),(500+n*40,525)],C,1,.11)
 for n in range(8):line([(494,218+n*40),(1201,218+n*40)],C,1,.11)
 g.save();g.translate(499,214);g.scale(2/3,2/3)
 diagram=ca.ImageSurface.create_from_png(str(root/f'rig-{i}-{b}-{idx}.png'))
 g.set_source_surface(diagram);g.set_operator(ca.OPERATOR_ADD);g.paint();g.restore()
 text(['Amber arrow   /   inward acceleration','Blue   /   velocity      Amber   /   acceleration','Blue   /   velocity      Amber   /   drag','Amber arrow   /   radial force','Release position   /   rest at center','Blue   /   velocity      Amber   /   force','Wave snapshots   /   equal elapsed time','Incoming and transmitted amplitudes','Mean spin   /   40 illustrative sites','Blue   /   velocity      Amber   /   acceleration'][i-1],482,577,22,L,True,720)
def background(i,j):
 flight.setup(i,j)
 if not i or j not in (2,3,4):return None
 pic=flight.render(.4)
 ctx=ca.Context(pic);ctx.set_source_rgba(*rgb('030d1d'),.9);ctx.paint()
 return pic
def draw(n,j,event,bg):
 global g
 t=n/30;dt=(n-event['start'])/30;u=(n-event['start'])/(event['end']-event['start'])
 q=1-(1-min(1,dt*1.3))**3
 if bg is None:
  frame=flight.render(u)
  g=ca.Context(frame);g.scale(1.5,1.5)
  for x,y,r in flight.glows:
   glow(x,y,r*1.25,'30adff',.55)
   glow(x,y,r*.58,'a1ebff',.83)
  if i==3 and j!=5:
   for x,y,s in stars:
    xx=(x-230*s*s*t)%1300
    line([(xx,y),(xx+3*s*s,y+.2)],A,.8*s,.35)
  grad=ca.LinearGradient(0,0,0,650) if j<2 else ca.LinearGradient(0,0,815,0)
  stops=[(0,.42),(.34,0),(.48,.08),(.68,.69),(.86,.94),(1,.97)] if j<2 else [(0,.95),(.6,.86),(.82,.52),(1,0)]
  for stop,opacity in stops:grad.add_color_stop_rgba(stop,*rgb('020612'),opacity)
  g.set_source(grad);g.paint()
  box(0,0,1280,48,'02040a');box(0,648,1280,72,'02040a')
 else:
  frame=ca.ImageSurface(ca.FORMAT_RGB24,W,H)
  g=ca.Context(frame);g.set_source_surface(bg);g.paint();g.scale(1.5,1.5)
 if j==0:
  text('LAST LIGHT     /     '+(f'UNIVERSE   {i:02}     /     ' if i else '')+e['phase'],72,445,22,col,True,920,q,True)
  text(e['title'],68-15*(1-q),523,76,white,True,955,q)
  text(e['world'],72,575,32,white,False,740,q)
  box(72,603,235*q,3,col)
 elif j==1:
  calls=['MERIDIAN    /    40 LIFE SIGNS','BEACON    /    LOSING LOCK','SCOUTS    /    UNEQUAL RESPONSE','RESERVES    /    CRITICAL','RELAY    /    UNSTABLE LINK','LENA    /    CLOCK DRIFT','SCOUT    /    COURSE ERROR','LENA    /    AUDIO LOSS','RECEIVER    /    WEAK SIGNAL','BEACON    /    40 LIFE SIGNS','DAWN    /    40 RESCUED']
  text(calls[i],74,478,23,col,True,685,q,True)
  text(e['incident'],71,543,55,white,True,870,q)
  if i in (0,9,10):
   for k in range(40):
    a=1 if (k<100*u or i==10) else .12
    if i==9:a*=1-.78*u
    box(76+k*14,576,9,15,col,a)
  elif i in (5,7):
   for k in range(150):
    h=2+abs(19*sin(k*1.5+t*6))*max(0,sin(k*.13-t*4))
    box(75+3*k,592-h,2,h*2,col,.9)
  else:box(74,580,223*q,3,col)
 elif j==5:
  text('FLIGHT ORDER    /    '+str(i or 1).zfill(2),76,206,24,col,True,mono=True)
  text(e['goal'],72,282,60,white,True,610)
  if i:
   text('First test',75,356,24,col,True)
   text(['','Double separation at fixed mass','Compare speeds at fixed force','Vary speed at fixed density','Find opposite force signs at one gain','Vary amplitude at fixed mass','Reverse velocity at fixed charge','Vary wavenumber at fixed tension','Vary width at fixed energy','Vary thermal energy at fixed bias','Reverse velocity at fixed radius'][i],75,402,33,white,True,596)
   text('Predict 3 values with uncertainty',75,488,27,white,False,556)
  else:
   text('Enter Universe 01   /   Altered Gravity',75,359,31,white,True,572)
   text('Hold mass fixed. Double the separation.',75,420,27,L,False,571)
  for k in range(10):box(76+k*47,535,38,6,col if k<max(1,i) else '40536a')
 elif i and j in (2,3):lab(i,j-2,t,u)
 elif i:
  text('YOUR TEST',74,230,22,col,True,mono=True)
  text(questions[i],70,308,49,white,True,550);text(tips[i],73,370,29,L,False,540)
  text('Predict   /   '+sim[i-1]['y'][0],74,455,30,G,True,535)
  plot(i,t,u)
 else:
  k=j-2
  text(['01    /    INVESTIGATE','02    /    CONTROL','03    /    CHALLENGE'][k],74,231,24,C,True,mono=True)
  text(['Ten crossings','One change at a time','Three forecasts'][k],72,312,58,white,True,562)
  text(['The laws change at each boundary.','Repeat a reading. Save a test credit.','Compare two models. Report uncertainty.'][k],74,371,26,white,False,550)
  for m in range(10):box(78+46*m,440,36,10,C if m<1+9*u else B)
 if bg is not None:
  text(f'UNIVERSE  {i:02}    /    '+e['world'].upper(),73,83,22,white,True,560,mono=True)
  text('SIMULATED EXAMPLE    /    SEPARATE SEED',744,83,21,col,True,470,mono=True)
  box(73,108,1138,1,L,.33)
 if dt<.23:box(0,0,1280,720,'000000',(1-dt/.23)**2)
 if n>tl['frames']-25:box(0,0,1280,720,'000000',(n-tl['frames']+25)/25)
 frame.flush()
 return frame
def encode(i,sample=False):
 name=tl['id'];base=root/name
 t0=time.time()
 tmp=str(base)+'.picture.mp4'
 movie=av.open(tmp,'w')
 stream=movie.add_stream('libx264',rate=30)
 stream.width=W;stream.height=H;stream.pix_fmt='yuv420p'
 stream.options={'preset':'veryfast','crf':'20','threads':'5','x264-params':'colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:keyint=60:vbv-maxrate=3900:vbv-bufsize=6500'}
 for j,event in enumerate(tl['events']):
  bg=background(i,j)
  for n in range(event['start'],event['end']):
   if sample and n>=100:break
   frame=draw(n,j,event,bg)
   if n==79 or (sample and n==event['start']+55):
    frame.write_to_png(str(base)+'.png')
   pixels=np.ndarray((H,W,4),np.uint8,buffer=frame.get_data())
   f=av.VideoFrame.from_ndarray(pixels,format='bgra').reformat(format='yuv420p',dst_colorspace='ITU709')
   f.pts=n
   for pkt in stream.encode(f):movie.mux(pkt)
  if sample:break
 for pkt in stream.encode():movie.mux(pkt)
 movie.close()
 if sample:
  for j,event in enumerate(tl['events']):
   draw(event['start']+65,j,event,background(i,j)).write_to_png(str(root/f'sample-{i}-{j}.png'))
 mux(name,sample)
 print(name,round(time.time()-t0,1),'seconds',flush=True)
def mux(name,sample=False):
 base=root/name
 tmp=str(base)+'.picture.mp4'
 dest=(root/'preview.mp4') if sample else (out/(name+'.mp4'))
 # Only expose completed MP4s. The scratch and project folders share a volume.
 ready=str(base)+'.ready.mp4'
 subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-v','error','-y','-i',tmp,'-i',str(base)+'.wav','-i',str(base)+'.meta','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','160k','-ar','48000','-af','loudnorm=I=-18:TP=-3.5:LRA=9','-t',str((100 if sample else tl['frames'])/30),'-movflags','+faststart',ready],check=True)
 os.replace(ready,dest)
 Image.open(str(base)+'.png').resize((960,540),Image.Resampling.LANCZOS).save(out/(name+'.jpg'),quality=90)
 print(name,dest.stat().st_size,flush=True)
rng=random.Random(534)
stars=[(rng.random()*1280,rng.random()*720,.5+1.4*rng.random()) for k in range(145)]
if __name__=='__main__':
 if 'mux' not in sys.argv:
  from flight import Flight
  flight=Flight()
 for arg in sys.argv[1:]:
  if not arg.isdigit():continue
  i=int(arg);e=episodes[i];tl=timeline[i];col=colors[i]
  if 'mux' in sys.argv:mux(tl['id'])
  else:encode(i,'sample' in sys.argv)
