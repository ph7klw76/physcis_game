#version 330
// Orthographic distant planet and thin atmospheric shell. Camera tracks
// across this much larger field while nearby models move in perspective.
uniform sampler2D geology;
uniform vec3 tint,light;
uniform vec2 center,seed;
uniform float radius,tilt,rings;
in vec2 xy;
out vec4 color;
vec3 rock(vec2 uv){return texture(geology,uv).rgb;}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 stars(vec2 p,float z){
 vec2 g=p*z;
 float k=hash(floor(g));
 float t=clamp((k-.982)/.018,0.,1.);
 float d=length(fract(g)-.5);
 return mix(vec3(.58,.79,1),vec3(1,.81,.59),hash(floor(g)+1.1))*t*t*(exp(-d*d*165.)*2.+.14*exp(-d*8.));
}
void main(){
 vec2 p=xy*vec2(1.14,.64);
 vec2 q=(p-center)/radius;
 float d=length(q),edge=(d-1.)*radius;
 vec2 uv=p*.3+seed;
 vec3 dust=rock(uv);
 float clouds=pow(max(0.,dust.r*.8+dust.b*.36-.34),3.);
 vec3 c=vec3(.003,.006,.014)+tint*clouds*.58+stars(p+seed,154.)+stars(p,67.);
 vec3 sun=vec3(1.,.86,.65);
 vec3 air=mix(tint,vec3(.25,.53,1.),.37);
 float lit=max(0.,dot(normalize(q),light.xy));
 if(d<1.){
  vec3 n=vec3(q,sqrt(1.-d*d));
  float nl=dot(n,light);
  float day=smoothstep(-.13,.19,nl);
  vec2 v=seed+.39*vec2(atan(n.x,n.z),asin(n.y));
  vec3 r=rock(v);
  vec3 f=rock(v*5.1);
  float land=smoothstep(.49,.535,r.r+.15*(f.r-.5));
  vec3 earth=mix(vec3(.024,.057,.102),mix(vec3(.13,.11,.08),tint*.7,r.g),land);
  vec3 a=rock(v*1.3+.27*r.gb);
  float vapor=smoothstep(.41,.76,a.b+.14*(f.b-.5)+.12*abs(n.y));
  float spec=pow(max(0.,dot(n,normalize(light+vec3(0,0,1)))),58.);
  vec3 surface=mix(earth+spec*(1.-land)*sun,vec3(.88,.90,.92),vapor);
  c=surface*(sun*max(0.,nl)*1.2+day*air*.18+.012);
  c+=vec3(1,.48,.14)*smoothstep(.67,.85,f.g)*land*(1.-day)*(1.-vapor)*smoothstep(.48,.69,r.b)*1.3;
  c+=air*(.04+.42*day)*pow(1.-n.z,2.6);
 }
 c+=air*(.04+lit*1.23)*(.41*exp(-abs(edge)*33.)+1.18*exp(-abs(edge)*188.));
 c+=sun*pow(lit,13.)*.8*exp(-abs(edge)*25.);
 vec2 r=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
 float rr=length(vec2(r.x,r.y*5.));
 if(rings>.5 && rr>1.21 && rr<2.22 && (d>1.||r.y<0.)){
  float density=.3+.58*rock(vec2(rr*.46,seed.x)).r;
  density*=smoothstep(1.21,1.46,rr)*(1.-smoothstep(2.,2.22,rr));
  density*=1.-.9*exp(-abs(rr-1.86)*130.);
  c=mix(c,sun*(.3+.68*lit)*(.68+.25*sin(76.*rr)+.1*sin(373.*rr)),density);
 }
 vec2 s=p-(center+normalize(light.xy)*(radius+.022));
 float h=length(s);
 c+=sun*(.0035/(.00055+h*h)+.16*exp(-abs(s.y)*330.-abs(s.x)*2.));
 c+=tint*.07*exp(-abs(length(p+.72*(p-s))-.08)*120.);
 color=vec4(pow(1.-exp(-c*1.36),vec3(.52)),1.);
}
