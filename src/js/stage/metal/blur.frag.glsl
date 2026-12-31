uniform samplerCube env;uniform float rough;
void main(){
  vec3 n=dir(),up=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0),t=normalize(cross(up,n)),b=cross(n,t),sum=vec3(0.);
  float a=max(rough*rough,.002),a2=a*a,w=0.;
  for(int i=0;i<48;i++){
    float u=(float(i)+.5)/48.,f=fract(float(i)*.61803399)*6.2831853;
    float ct=sqrt((1.-u)/(1.+(a2-1.)*u)),st=sqrt(max(0.,1.-ct*ct));
    vec3 h=t*(cos(f)*st)+b*(sin(f)*st)+n*ct,l=2.*ct*h-n;float nl=dot(n,l);
    if(nl>0.){float q=ct*ct*(a2-1.)+1.,pdf=a2/(3.14159*q*q)*.25,lod=max(0.,.5*log2(6.*SIZE*SIZE/(48.*12.566*pdf))+.8);
      sum+=DEC(textureLod(env,l,lod).rgb)*nl;w+=nl;}
  }
  frag=vec4(ENC(sum/w),1.);
}
