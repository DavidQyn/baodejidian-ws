uniform float day;
vec2 at;float box(vec3 r,vec3 n,vec3 u,vec2 s,float k){n=normalize(n);u=normalize(u-n*dot(u,n));vec3 v=cross(n,u);float d=dot(r,n);at=vec2(0.);
  if(d<=.02)return 0.;vec2 p=vec2(dot(r,u),dot(r,v))/d;at=p/s;vec2 m=1.-smoothstep(s-k,s+k,abs(p));return m.x*m.y;}
void main(){
  vec3 r=dir();float h=r.y;
  vec3 c=mix(mix(vec3(.030,.032,.037),vec3(.060,.062,.068),day),mix(vec3(.060,.065,.078),vec3(.150,.156,.170),day),smoothstep(-.35,.65,h));
  float m=box(r,vec3(-.40,.88,-.24),vec3(1,0,.35),vec2(.52,.34),.035);
  c+=vec3(1.,.985,.96)*m*1.25*(1.12-.80*smoothstep(.05,1.15,length(at-vec2(-.35,.1))));
  m=box(r,vec3(.55,.80,-.16),vec3(.2,0,1),vec2(.085,.80),.02);c+=vec3(.90,.95,1.)*m*3.0;
  m=box(r,vec3(.95,.02,.30),vec3(0,1,0),vec2(.95,.17),.03);c+=vec3(.86,.92,1.)*m*1.9*(.75-.25*at.x);
  m=box(r,vec3(-.95,-.05,.25),vec3(0,1,0),vec2(.80,.24),.04);c+=vec3(1.,.97,.93)*m*1.05*(.8-.25*at.x);
  m=box(r,vec3(.05,.42,-.92),vec3(1,0,0),vec2(1.1,.07),.02);c+=vec3(.95,.97,1.)*m*1.6;
  m=box(r,vec3(-.10,-.80,.62),vec3(1,0,.25),vec2(.30,.44),.16);c+=vec3(1.)*m*.46*(1.1-.5*length(at));
  frag=vec4(ENC(c),1.);
}
