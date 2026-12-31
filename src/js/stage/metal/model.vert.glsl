#version 300 es
precision highp float;
in vec3 pos,nor,cen,hal,dis;in vec2 kin;
uniform vec4 rot;uniform vec3 open;uniform vec4 fit;uniform vec2 view;
out vec3 vP,vL,vH,vN,vW;flat out float vK;
vec3 turn(vec3 p){float a=p.x*rot.x-p.y*rot.y,b=p.x*rot.y+p.y*rot.x;return vec3(a,b*rot.w+p.z*rot.z,p.z*rot.w-b*rot.z);}
void main(){
  float o=kin.x<.5?open.x:kin.x<1.5?open.y:open.z;
  vec3 v=turn(pos+dis*o);vP=v;vL=pos-cen;vH=hal;vN=nor;vW=pos;vK=kin.y;
  float w=1.-v.z/900.;
  gl_Position=vec4((fit.x/view.x*2.-1.)*w+v.x*fit.z*2./view.x,(1.-fit.y/view.y*2.)*w+v.y*fit.z*2./view.y,-v.z/600.*w,w);
}
