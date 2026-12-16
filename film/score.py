"""One measured timeline for audio, animation, chapters and captions."""
import wave,math,json,textwrap,subprocess,os,re
import numpy as np
from scipy.signal import butter,sosfilt
from pathlib import Path
from scipy.io import wavfile
root=Path('../renders')
dist=Path('public/films')
dist.mkdir(exist_ok=True,parents=True)
sr=24000
fps=30
def stamp(t):
 ms=round(t*1000)
 return f'00:{ms//60000:02d}:{ms//1000%60:02d}.{ms%1000:03d}'
def mix(i,e):
 rng=np.random.default_rng(i)
 fn=f'last-light-{i:02}'
 head=0;voices=[];events=[]
 cap='WEBVTT\n\n';srt='';index=0
 for j,line in enumerate(e['lines']):
  hz,v=wavfile.read(root/f'{i:02}-{j}.wav')
  assert hz==sr
  v=v.astype(float)/32768
  v*=.137/np.sqrt((v*v).mean())
  if j==0:v=sosfilt(butter(2,[180,6100],fs=sr,btype='bandpass',output='sos'),v)
  start=head+(30 if j==0 else 11)
  end=math.ceil(start+len(v)/800)+(53 if j==5 else 14)
  events.append(dict(id=fn+'-'+str(j),start=head,end=end,voice=start,samples=len(v),text=line))
  voices.append((800*start,v))
  # Locate caption breaks near real pauses, approximately at phrase boundaries.
  words=line.split();count=math.ceil(len(line)/68)
  cuts=[0]
  for k in range(1,count):
   mid=round(len(words)*k/count)
   marks=range(max(cuts[-1]+3,mid-3),min(len(words)-2,mid+4))
   cuts.append(min(marks,key=lambda a:abs(a-mid)-(3.4 if words[a-1][-1] in '.?!,' else 0)))
  cuts.append(len(words));prev=0
  for n,(a,b) in enumerate(zip(cuts,cuts[1:])):
   index+=1
   goal=int(len(v)*b/len(words))
   stop=len(v) if b==len(words) else min(range(max(prev+sr,goal-13500),min(len(v)-sr//2,goal+13500),300),key=lambda l:np.abs(v[l-420:l+420]).mean()+.003*abs(l-goal)/12000)
   cue=stamp(start/fps+prev/sr)+' --> '+stamp(start/fps+stop/sr)+'\n'
   body=('['+('Captain' if j==0 else 'Control')+'] ' if a==0 else '')+' '.join(words[a:b])
   body='\n'.join(textwrap.wrap(body,42))+'\n\n'
   cap+=cue+body;srt+=str(index)+'\n'+cue.replace('.',',')+body
   prev=stop
  head=end
 assert head<=120*fps
 mix=np.zeros(head*800)
 def add(t,length,player):
  p=round(sr*t);l=min(round(length*sr),len(mix)-p)
  if l>0:mix[p:p+l]+=player(np.arange(l)/sr)
 # Original sustained chords, telemetry and repeating three-note call.
 for j,(offset,v) in enumerate(voices):
  mix[offset:offset+len(v)]+=v
  t=events[j]['start']/30
  duration=(events[j]['end']-events[j]['start'])/30+1.1
  rootHz=55*2**(([0,-2,3,-4,0,5,2,7,-2,0,5][i]+[0,3,-2,-5,3,0][j])/12)
  for tone,g in zip([0,7,12,15 if j!=5 or i!=10 else 16,26],[.031,.015,.017,.009,.006]):
   f=rootHz*2**(tone/12)
   add(t,duration,lambda s:g*np.sin(np.pi*s/duration)**.6*np.sin(2*np.pi*f*s+.42*np.sin(2*s)))
  for k in range(3 if j in [0,5] else 1):
   f=rootHz*[8,12,16][k]
   add(t+.10+k*.19,1.4,lambda s:.033*(1-np.exp(-s*110))*np.exp(-s*4)*np.sin(2*np.pi*f*s))
  add(t,1.2,lambda s:.065*np.exp(-s*4)*np.sin(2*np.pi*(38*s+42*(1-np.exp(-s*6)))))
  # Engine pass, airlock and radio noise. Leave speech frequencies clear.
  if j in (0,1,5):
   rumble=sosfilt(butter(2,[38,310],fs=sr,btype='bandpass',output='sos'),rng.normal(size=round(duration*sr)))
   add(t,duration,lambda s:.14*rumble[:len(s)]*np.exp(-((s-duration*.41)/1.5)**2))
  if j==0:
   add(t+.68,.35,lambda s:.018*rng.standard_normal(len(s))*np.sin(np.pi*s/.35)**2)
  for q in np.arange(1,duration-1,.84):
   add(t+q,.36,lambda s:.017*np.exp(-s*13)*np.sin(2*np.pi*(rootHz*2*s+2*np.sin(4*s))))
 mix[-sr:]*=np.linspace(1,0,sr)
 mix=.79*np.tanh(mix/.79)
 wavfile.write(root/(fn+'.wav'),sr,(mix*32767).astype(np.int16))
 (dist/(fn+'.vtt')).write_text(cap.rstrip()+'\n',encoding='utf8',newline='\n')
 (root/(fn+'.srt')).write_text(srt,encoding='utf8')
 labels=[e['phase'],e['incident'],e['x'],e['z'],'Prediction',e['goal']]
 meta=';FFMETADATA1\n'
 for a,label in zip(events,labels):
  a['chapter']=label
  meta+=f"[CHAPTER]\nTIMEBASE=1/30\nSTART={a['start']}\nEND={a['end']}\ntitle={label}\n"
 (root/(fn+'.meta')).write_text(meta,encoding="utf8")
 print(fn,head,round(head/30,2),flush=True)
 return dict(id=fn,title=e['title'],world=e['world'],frames=head,events=events)
episodes=json.loads(Path('film/story.json').read_text(encoding='utf8'))
Path('film/timeline.json').write_text(json.dumps([mix(i,e) for i,e in enumerate(episodes)],indent=2,ensure_ascii=False)+'\n',encoding='utf8')
