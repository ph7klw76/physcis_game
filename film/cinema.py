"""Editable Cairo compositor for the six shots in each Last Light episode."""
import os,sys,json,math,subprocess,random,io,functools,time
from math import pi,sin,cos
from pathlib import Path
import av,cairo as ca,numpy as np
from PIL import Image,ImageOps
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
def surface(pic):
 f=io.BytesIO();pic.save(f,format='PNG',compress_level=1);f.seek(0);return ca.ImageSurface.create_from_png(f)
@functools.lru_cache(3)
def art(k):
 if k<2:pic=Image.open('src/gravity.png').convert('RGB')
 else:
  a=Image.open('src/atlas.png');w,h=a.width//3,a.height//3
  x,y=(k-2)%3*w,(k-2)//3*h
  pic=a.crop((x+2,y+2,x+w-2,y+h-2)).convert('RGB')
 return surface(ImageOps.fit(pic,(W,H),method=Image.Resampling.LANCZOS))
def background(i,j):
 global g
 pic=ca.ImageSurface(ca.FORMAT_RGB24,W,H)
 g=ca.Context(pic);g.set_source_surface(art(i));g.paint();g.scale(1.5,1.5)
 if j in (0,5):
  grad=ca.LinearGradient(0,0,1280,0)
  for stop,opacity in [(0,.96),(.42,.88),(.62,.56),(.75,.12),(1,.02)]:grad.add_color_stop_rgba(stop,*rgb('040914'),opacity)
  g.set_source(grad);g.paint()
 else:
  box(0,0,1280,720,'030d1d',.91)
  for x in range(0,1280,40):line([(x,0),(x,720)],C,.6,.075)
  for y in range(0,720,40):line([(0,y),(1280,y)],C,.6,.075)
 for y,d in [(0,160),(720,-200)]:
  grad=ca.LinearGradient(0,y,0,y+d)
  grad.add_color_stop_rgba(0,*rgb('020714'),.96);grad.add_color_stop_rgba(1,*rgb('020714'),0)
  g.set_source(grad);g.paint()
 return pic
def ship(x,y,s,t,angle=-.16):
 g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s)
 # Twin plasma engines, modular rescue pods and a faceted command cabin.
 for side in (-1,1):
  g.save();g.scale(1,side)
  for m in range(6):
   line([(-99,22-m),(-245-10*sin(t*14+m)+m*20,28),(-99,34+m)],C,1,.22,True)
  line([(-96,13),(-110,70),(-24,47),(61,7)],'263950',1,1,True)
  line([(-100,64),(-57,26),(19,21)],'506175',1,1,True)
  line([(-83,63),(-53,52),(-47,37),(-77,47)],'ee7547',1,1,True)
  for k in range(3):
   a=-101+40*k
   box(a,13,37,28,'101f30');box(a+2,14,33,20,'9badbb');box(a+3,14,30,6,'d7e5ed')
   box(a+7,23,16,4,'304355');box(a+25,23,5,4,A)
  box(-112,16,11,24,'34496a');box(-115,18,4,19,white)
  glow(-115,28,65,C,.95);g.restore()
 for pts,h in [([(-99,-15),(49,-17),(118,-2),(83,12),(-84,18)],'8397b2'),([(-94,-14),(42,-20),(112,-3),(8,-3)],'ecf6fc'),([(-100,2),(118,-2),(62,15),(-90,17)],'354561'),([(42,-17),(76,-10),(85,-4),(35,-6)],'0b1b2e')]:
  line(pts,h,1,1,True)
 for n in range(11):box(-75+9*n,5,5,3,C)
 box(-71,-16,12,18,'f78f45');box(-49,-17,4,19,'1e3652')
 glow(87,-6,10,A,.8);g.restore()
def station(x,y,t,s=1):
 g.save();g.translate(x,y);g.scale(s,s);g.rotate(t*.16)
 for r,w,c in [(89,18,'42556e'),(83,4,C),(92,4,L),(56,2,L),(24,9,'bbd5ea')]:circle(0,0,r,c,w)
 for k in range(8):
  g.rotate(pi/4);box(-5,22,10,64,'788da0');box(-12,72,24,25,'203551');box(-8,76,16,5,A)
 glow(0,0,80,C,.8);circle(0,0,8,white,1,1,True);g.restore()
def route(j,t,u):
 pts=[(115+116*k,340+85*sin(k*1.1+1))for k in range(10)]
 line(pts,'47708b',3)
 for a,(x,y) in enumerate(pts):
  active=(a==i-1 if i else a==int(10*u))
  if active:glow(x,y,114,col,.75);circle(x,y,32+10*sin(t*3),col,2)
  circle(x,y,15,'0d2034',1,1,True);circle(x,y,12,col if active else L,2)
  circle(x,y,5,col if active else L,1,1,True);text(f'{a+1:02}',x-12,y+61,22,col if active else L,True,mono=True)
 index=max(0,min(8.999,(i-2+u if i>1 else (u*9 if not i else 0))))
 k=int(index);f=index-k
 x,y=pts[k];dx,dy=pts[k+1]
 ship(x+(dx-x)*f,y+(dy-y)*f-34,.36,t)
 station(1170,171,t,.42)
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
 text(episodes[i]['z' if b else 'x'],70,234,54,white,True,430)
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
def draw(n,j,event,bg):
 global g
 frame=ca.ImageSurface(ca.FORMAT_RGB24,W,H);g=ca.Context(frame)
 g.set_source_surface(bg);g.paint();g.scale(1.5,1.5)
 t=n/30;dt=(n-event['start'])/30;u=(n-event['start'])/(event['end']-event['start'])
 q=1-(1-min(1,dt*1.3))**3
 for x,y,s in stars:
  xx=(x-s*t*13)%1290
  box(xx,y,s*1.6,s,white,.44+.3*sin(t*2+y))
 if j in [0,5]:
  if j==5:
   for k in range(5):
    r=65+((k*45+t*42)%225)
    circle(966,325,r,col,1.7,1-r/290)
   glow(966,325,195,col,.35+.12*cos(3*t))
   ship(803+177*u,500-174*u,1.45-1.17*u,t,-.41)
  else:
   station(1070,255,t,.53)
   ship(638+305*u,469-79*u,1.43-.3*u,t,-.22)
  text(('TRANSMISSION  /  '+e['phase']) if j==0 else 'FLIGHT ORDER    /    '+str(i or 1).zfill(2),78,247,23,col,True,mono=True)
  text(e['title'] if j==0 else e['goal'],72-25*(1-q),335,78,white,True,624,q)
  text(e['world'] if j==0 else ('Enter the lab   /   Record three forecasts' if i else 'Enter Universe 01   /   Altered Gravity'),78,394,32,L,False,555)
  box(78,426,330*q,3,col)
  if j==0:
   text('DAWN    /    CAPTAIN',78,526,20,col,True,mono=True)
   for a in range(47):
    amp=4+abs(14*sin(a*.3+t*6)+10*cos(a*7+t*5))*(.5+.5*sin(t*3))
    box(78+a*6,562-amp,3,2*amp,col)
  else:
   for k in range(10):
    box(78+k*47,497,38,8,col if k<i else '40536a')
   text('MERIDIAN    /    '+('40 ABOARD' if i==10 else '40 AWAITING RESCUE'),78,552,22,G,True,mono=True)
 elif j==1:
  text('ROUTE   /   DAWN TO MERIDIAN' if i!=10 else 'ROUTE   /   RETURN TO BASE',74,156,20,col,True,mono=True)
  text(e['incident'],71,217,49,white,True,930)
  route(j,t,u)
  text('CROSSING   '+(str(i).zfill(2) if i else '01 – 10')+'     /     '+e['world'].upper(),74,572,25,L,True,1050,mono=True)
 elif j in (2,3) and i:lab(i,j-2,t,u)
 elif j==4 and i:
  text('YOUR TEST',74,230,22,col,True,mono=True)
  text(questions[i],70,308,49,white,True,573);text(tips[i],73,370,29,L,False,562)
  for k in range(3):
   box(74+144*k,435,132,46,B);text('CASE 0'+str(k+1),87+144*k,466,20,C,True,114,mono=True)
  plot(i,t,u)
 else:
  k=j-2;station(939,335,t,1.78)
  for r in range(3):circle(939,335,202+r*27+8*sin(t*2),C,1.5,.55)
  ship(664+200*u,443-85*u,.65,t)
  text(['01    /    INVESTIGATE','02    /    CONTROL','03    /    CHALLENGE'][k],74,231,24,C,True,mono=True)
  text(['Ten crossings','One change at a time','Three forecasts'][k],72,312,58,white,True,570)
  text(['The laws change at each boundary.','Repeat a reading. Save a test credit.','Compare two models. Report uncertainty.'][k],74,371,26,L,False,560)
  for m in range(10):box(78+46*m,440,36,10,C if m<1+9*u else B)
 box(0,0,1280,75,'030b16',.82)
 for k in range(3):box(74+k*9,26+k*3,5,24-k*6,col)
 text('LAST LIGHT    /    '+('PROLOGUE' if not i else f'UNIVERSE  {i:02}'),118,47,21,white,True,570,mono=True)
 text(('DAWN    /    AUDIO LINK' if not j else 'FLIGHT CONTROL    /    '+f'{j+1:02}  06'),862,47,20,col,True,366,mono=True)
 box(0,72,1280*(n+1)/tl['frames'],2,col,.86)
 text('THE UNKNOWN UNIVERSE',73,670,17,L,True,360,mono=True)
 text('SIMULATED EXAMPLE    /    SEPARATE SEED' if i and j in (2,3,4) else 'DEEP SPACE    /    RESCUE SERVICE',776,670,17,L,True,450,mono=True)
 if dt<.32:box(0,0,1280,720,N,(1-dt/.32)**2)
 if n>tl['frames']-25:box(0,0,1280,720,N,(n-tl['frames']+25)/25)
 frame.flush()
 return frame
def encode(i,sample=False):
 name=tl['id'];base=root/name
 t0=time.time()
 tmp=str(base)+'.picture.mp4'
 movie=av.open(tmp,'w')
 stream=movie.add_stream('libx264',rate=30)
 stream.width=W;stream.height=H;stream.pix_fmt='yuv420p'
 stream.options={'preset':'veryfast','crf':'20','threads':'5','x264-params':'colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:keyint=60'}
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
 subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-v','error','-y','-i',tmp,'-i',str(base)+'.wav','-i',str(base)+'.meta','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','160k','-ar','48000','-af','loudnorm=I=-18:TP=-3.5:LRA=9','-t',str((100 if sample else tl['frames'])/30),'-movflags','+faststart',str(dest)],check=True)
 Image.open(str(base)+'.png').resize((960,540),Image.Resampling.LANCZOS).save(out/(name+'.jpg'),quality=90)
 print(name,dest.stat().st_size,flush=True)
rng=random.Random(534)
stars=[(rng.random()*1280,rng.random()*720,.5+1.4*rng.random()) for k in range(145)]
if __name__=='__main__':
 for arg in sys.argv[1:]:
  if not arg.isdigit():continue
  i=int(arg);e=episodes[i];tl=timeline[i];col=colors[i]
  if 'mux' in sys.argv:mux(tl['id'])
  else:encode(i,'sample' in sys.argv)
