"""Run with local Kokoro ONNX v1.0 weights. No external speech service."""
import os,json,wave,hashlib,sys
from pathlib import Path
from importlib.metadata import version
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro
from pathlib import Path
base=Path(os.environ["KOKORO_DIR"])
out=Path("../renders")
out.mkdir(exist_ok=True)
for f,digest in [("kokoro-v1.0.onnx","beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a"),("voices-v1.0.bin","bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d")]:
 assert hashlib.sha256((base/f).read_bytes()).hexdigest()==digest
opts=ort.SessionOptions()
opts.intra_op_num_threads=4
opts.inter_op_num_threads=1
opts.log_severity_level=3
k=Kokoro.from_session(ort.InferenceSession(str(base/'kokoro-v1.0.onnx'),sess_options=opts,providers=['CPUExecutionProvider']),str(base/'voices-v1.0.bin'))
print(version('kokoro-onnx'),ort.__version__,flush=True)
def speak(text,voice,stem):
 spoken=text.replace('Dr.','Doctor').replace('±','plus or minus').replace('AI','A I')
 key=hashlib.sha256((spoken+voice+'0.96'+version('kokoro-onnx')+ort.__version__).encode()).hexdigest()
 filename=out/(stem+".wav")
 stamp=out/(stem+".sha256")
 if filename.exists() and stamp.exists() and stamp.read_text()==key:return
 x,sr=k.create(spoken,voice=voice,speed=.96,lang='en-us')
 assert sr==24000 and len(x)>sr and np.isfinite(x).all()
 x=x/max(np.abs(x).max()/.87,np.mean(x*x)**.5/.115)
 with wave.open(str(filename),'wb') as w:
  w.setparams((1,2,sr,0,'NONE','NONE'))
  w.writeframes((x*32767).astype('<i2').tobytes())
 stamp.write_text(key)
 print(stem,round(len(x)/sr,2),flush=True)
if 'sample' in sys.argv:
 for voice in ['af_heart','af_bella','am_michael']:
  speak("This is flight control. Dawn, do you read me? Check the acceleration, the barrier width, and the transmission probability.",voice,voice)
else:
 for i,ep in enumerate(json.loads(Path('film/story.json').read_text(encoding='utf8'))):
  for j,t in enumerate(ep['lines']):
   speak(t,'am_michael' if j==0 else 'af_heart',f'{i:02}-{j}')
