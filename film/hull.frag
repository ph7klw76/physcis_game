#version 330
in vec3 local,normal,eye;
in vec4 proj;
flat in int mat;
uniform sampler2D geology;
uniform sampler2DShadow depth;
uniform vec3 light,tint;
out vec4 color;
void main(){
 vec3 v=normalize(-eye),n=normalize(normal);
 vec3 albedo=vec3(.77,.79,.8);
 if(mat==1)albedo=vec3(.072,.088,.111);
 if(mat==2)albedo=vec3(.9,.17,.032);
 if(mat==6)albedo=vec3(.24,.23,.22);
 vec3 h=normalize(v+light);
 vec2 p=vec2(local.x+.42*local.y,local.z+local.y*.8);
 vec3 tex=texture(geology,p*.23).rgb;
 vec2 g=abs(fract(p*vec2(4.,8.))-.5);
 float seam=smoothstep(.443,.5,max(g.x,g.y));
 float dirt=clamp(.74+.85*(tex.b-.5)+.46*(texture(geology,p*2.).g-.5),.2,1.);
 albedo*=dirt*(1.-seam*.52);
 if(mat==5){
  albedo=mix(vec3(.012,.032,.097),vec3(.18),seam);
 }
 vec3 q=proj.xyz*.5+.5;
 float shade=texture(depth,vec3(q.xy,q.z-.0028));
 float spec=pow(max(0.,dot(h,n)),mat==5?95.:38.);
 vec3 sun=vec3(1.,.886,.713);
 vec3 fill=vec3(.23,.42,.68)*(.16+.45*max(0.,dot(n,normalize(vec3(.4,-1,.35)))));
 vec3 result=albedo*fill+(albedo*max(0.,dot(n,light))*1.65+spec*(mat==5?2.:.63))*sun*shade;
 result+=pow(1.-abs(dot(n,v)),4.)*tint*.2;
 if(mat==3)result=vec3(.68,2.9,4.);
 if(mat==4)result=vec3(4.,1.44,.48);
 color=vec4(pow(1.-exp(-result.bgr*1.55),vec3(.5)),1.);
}
