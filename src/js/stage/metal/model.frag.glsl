in vec3 vP,vL,vH,vN,vW;flat in float vK;out vec4 frag;
uniform vec4 rot;uniform vec3 open;uniform float day,levels;uniform samplerCube env;uniform vec4 mat[6];uniform float brush[6];
vec3 turn(vec3 p){float a=p.x*rot.x-p.y*rot.y,b=p.x*rot.y+p.y*rot.x;return vec3(a,b*rot.w+p.z*rot.z,p.z*rot.w-b*rot.z);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
/* 灯箱离模型不是无限远：按所在位置修正反射方向，平面上也会有自然的明暗过渡 */
vec3 near(vec3 r){float b=dot(vP,r),q=dot(vP,vP)-520.*520.;return vP+r*(-b+sqrt(b*b-q));}
vec3 look(vec3 r,float rough){return DEC(textureLod(env,near(r),rough*levels).rgb);}
void main(){
  int id=int(vK+.5);float ao=1.,cover=1.,bore=0.;vec3 ln,grain=vec3(0.);
  float shut0=1.-max(open.x,open.z),shut1=1.-max(open.y,open.z),streak=0.;
  if(id==4){
    float d=length(vN.xy),w=fwidth(d);cover=1.-smoothstep(1.-w,1.,d);
    bore=1.-smoothstep(.70-w,.70+w,d);
    ln=normalize(vec3(-vN.xy*mix(1.,.6,bore),1.));ao=mix(1.,.25+.6*smoothstep(-.2,.7,turn(vec3(vN.xy,0.)).y)*d,bore);
  }else{
    float r=min(1.15,min(vH.x,min(vH.y,vH.z))*.8);
    vec3 q=max(abs(vL)-(vH-r),0.);ln=normalize(q*sign(vL)+vN*.0001);
    bool lx=vH.x>vH.y;float along=lx?vL.x:vL.y,across=(lx?vL.y:vL.x)+vL.z*.93,fade=1.-smoothstep(.05,.32,fwidth(across)*.8);
    if(id==2){
      float t=(vL.y+vH.y)/(2.*vH.y)*14.,g=fract(t)-.5,in1=step(abs(vL.x),vH.x-4.)*step(.5,vN.z);
      ln=normalize(ln+vec3(0.,in1*sign(g)*-.30*(1.-smoothstep(.03,.05+max(.13,fwidth(t)*1.6),.5-abs(g)))*min(1.,.16/max(fwidth(t),.01)),0.));
      float e=min(56.-abs(vW.y),96.-abs(vW.x));ao*=mix(1.,.30+.70*smoothstep(-3.,22.,e),shut0);
      float m=1e3;for(int i=-2;i<3;i++)m=min(m,abs(vW.x-33.*float(i)));ao*=mix(1.,.36+.64*smoothstep(2.,13.,m),shut1);
    }else if(abs(vN.z)<.5&&(dot(vN.xy,vW.xy)<0.||id==1))ao*=mix(1.,.34+.66*smoothstep(0.,15.,vW.z),shut0);
    grain=lx?vec3(1,0,0):vec3(0,1,0);
    streak=(noise(vec2(across*7.,along*.09))+.5*noise(vec2(across*15.,along*.2))-.75)*fade;
    vec3 side=abs(vN.z)>.5?(lx?vec3(0,1,0):vec3(1,0,0)):vec3(0,0,1);
    ln=normalize(ln+side*streak*.045*brush[id]+vec3(sin(vW.y*.05+vW.x*.021),sin(vW.x*.043),0.)*.008);
  }
  /* 材质参数 */
  vec4 M=mix(mat[id],mat[5],bore);vec3 base=M.rgb;float metal=floor(M.a)/100.,rough=clamp(fract(M.a)+streak*.05*brush[id],.06,1.),br=brush[id]*(1.-bore);
  vec3 n=normalize(turn(ln)),v=normalize(vec3(0,0,900)-vP);float nv=clamp(dot(n,v),.03,1.);
  vec3 f0=mix(vec3(.04),base,metal),albedo=base*(1.-metal);
  /* 环境反射：贴图按粗糙度取模糊级；拉丝面沿垂直拉丝的方向多取几次，让反光拉长 */
  vec3 r=reflect(-v,n),c;
  if(br>.05){vec3 g=normalize(turn(grain)),s=normalize(cross(n,g))*br*rough*1.15;
    c=look(r,rough)*.34+(look(normalize(r+s*.6),rough)+look(normalize(r-s*.6),rough))*.22+(look(normalize(r+s*1.25),rough)+look(normalize(r-s*1.25),rough))*.11;
  }else c=look(r,rough);
  vec4 k=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y;vec2 ab=vec2(-1.04,1.04)*a4+k.zw;
  vec3 fr=f0*ab.x+ab.y;fr*=1.+f0*(1./max(ab.x+ab.y,.2)-1.); /* 补回粗糙金属多次反弹的能量 */
  float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);
  c*=fr*so;if(metal<.999)c+=albedo*look(n,1.)*ao; /* 金属没有漫反射，不用多取一次 */
  /* 点光源：左上偏后，同一套 GGX，亮斑大小由粗糙度决定 */
  vec3 lp=vec3(-70.,215.,-70.)-vP;float dist=length(lp);vec3 l=lp/dist,h=normalize(l+v);
  float nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.),a=max(rough*rough,.03),a2=a*a,q=nh*nh*(a2-1.)+1.;
  float vis=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-4);
  vec3 fl=f0+(1.-f0)*pow(1.-vh,5.);
  c+=(fl*a2/(3.14159*q*q)*vis+albedo*(1.-fl)/3.14159)*nl*pow(170./dist,3.)*vec3(1.,.965,.90)*LAMP*mix(1.,ao,.7);
  c*=mix(.98,.74,day);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(.4545))+(hash(gl_FragCoord.xy)-.5)/255.;
  frag=vec4(c*cover,cover);
}
