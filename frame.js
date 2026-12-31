/* 电池包外框架示意图：用长方体拼成，画在 canvas 上，不是客户产品图纸 */
(function(){
  var cv=document.getElementById('frame'),btn=document.getElementById('open');
  var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function mix(a,b,t){return a+(b-a)*t}
  var L=210,W=130,H=15,parts=[];
  function add(x0,y0,z0,x1,y1,z1,dx,dy,dz,o){parts.push(Object.assign({b:[x0,y0,z0,x1,y1,z1],d:[dx,dy,dz]},o||{}))}
  add(-L/2+6,-W/2+6,0,L/2-6,W/2-6,2,0,0,-46,{ribs:1,g:2});
  add(-L/2,-W/2,0,L/2,-W/2+9,H,0,-40,0,{holes:9});add(-L/2,W/2-9,0,L/2,W/2,H,0,40,0,{holes:9});
  add(-L/2,-W/2+9,0,-L/2+9,W/2-9,H,-48,0,0,{holes:6});add(L/2-9,-W/2+9,0,L/2,W/2-9,H,48,0,0,{holes:6});
  [-66,-33,0,33,66].forEach(function(x,i){add(x-2.5,-W/2+9,2,x+2.5,W/2-9,12,0,0,24+4*Math.abs(i-2),{holes:4,g:1})});
  [-78,-39,0,39,78].forEach(function(x){[-1,1].forEach(function(s){
    add(x-7,s>0?W/2:-W/2-9,3,x+7,s>0?W/2+9:-W/2,8,0,s*58,0,{lug:1})})});
  /* WebGL 2 + PBR 材质（金属度 / 粗糙度流程），反射全部来自环境贴图：
     1. 开始时在显卡里画一张高亮度的摄影棚环境贴图（立方体贴图，浅色、深色各一张）
     2. 按 GGX 分布把它预先模糊成一级一级，越粗糙的表面取越模糊的一级
     3. 每个像素按金属度、粗糙度取反射，再加一盏同样按 GGX 计算的点光源
     灯不动、模型转，所以反光会在表面上滑过。显卡不支持时返回空，改用平面画法 */
  /* 材质表：底色（线性）、金属度、粗糙度、拉丝强度（0 没有，1 最强） */
  var MATERIAL={
    rail:  {color:[.905,.913,.922],metal:1,rough:.27,brush:.75}, /* 边框：拉丝铝型材 */
    member:{color:[.925,.930,.936],metal:1,rough:.21,brush:.55}, /* 横梁：更细的拉丝铝 */
    plate: {color:[.640,.655,.685],metal:1,rough:.38,brush:.35}, /* 底板：轧制铝板 */
    lug:   {color:[.930,.932,.935],metal:1,rough:.17,brush:.15}, /* 安装耳：机加工面 */
    cut:   {color:[.940,.942,.945],metal:1,rough:.13,brush:0},   /* 沉孔的倒角 */
    bore:  {color:[.018,.019,.021],metal:0,rough:.70,brush:0}    /* 孔的内部 */
  },KINDS=['rail','member','plate','lug','cut','bore'];
  function metal(cv,parts){
    var gl=cv.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:!window.softGL});if(!gl)return null;
    /* 没有真正的显卡、靠处理器模拟时会很卡，也改用平面画法 */
    var info=gl.getExtension('WEBGL_debug_renderer_info'),name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
    if(!window.softGL&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name))return false;
    var pos=[],nor=[],cen=[],hal=[],dis=[],kin=[];
    function vert(p,n,c,h,d,k){pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);cen.push(c[0],c[1],c[2]);hal.push(h[0],h[1],h[2]);dis.push(d[0],d[1],d[2]);kin.push(k[0],k[1])}
    parts.forEach(function(q){
      var b=q.b,g=q.g||0,c=[(b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2],h=[(b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2];
      for(var x=0;x<3;x++)[-1,1].forEach(function(s){
        var u=(x+1)%3,v=(x+2)%3,n=[0,0,0];n[x]=s;
        [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].forEach(function(e){var p=c.slice();p[x]+=s*h[x];p[u]+=e[0]*h[u];p[v]+=e[1]*h[v];vert(p,n,c,h,q.d,[g,q.ribs?2:q.lug?3:g===1?1:0])});
      });
      function hole(x,y,r){[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].forEach(function(e){vert([x+e[0]*r,y+e[1]*r,b[5]+.1],[e[0],e[1],1],[x,y,b[5]],[r,r,1],q.d,[g,4])})}
      if(q.lug)hole(c[0],c[1],2.9);
      if(q.holes)for(var j=0;j<q.holes;j++){var t=(j+.5)/q.holes;h[0]>h[1]?hole(mix(b[0],b[3],t),c[1],1.8):hole(c[0],mix(b[1],b[4],t),1.5)}
    });
    var VS=`#version 300 es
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
}`;
    var HEAD='#version 300 es\nprecision highp float;\nprecision highp samplerCube;\n';
    /* 铺满一面的三角形，用来画立方体贴图的六个面 */
    var QUAD=HEAD+`out vec2 uv;void main(){uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(uv,0.,1.);}`;
    var FACE=`in vec2 uv;out vec4 frag;uniform int face;
vec3 dir(){vec2 p=uv;return normalize(face==0?vec3(1.,-p.y,-p.x):face==1?vec3(-1.,-p.y,p.x):face==2?vec3(p.x,1.,p.y):face==3?vec3(p.x,-1.,-p.y):face==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.));}
`;
    /* 摄影棚：深色背景、头顶大灯箱、两侧灯条、背后轮廓光、地面反光板。亮度可以远超过 1 */
    var STUDIO=HEAD+FACE+`uniform float day;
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
}`;
    /* 按粗糙度预先模糊：GGX 重要性采样，取样点按概率选原图的模糊级，避免噪点 */
    var BLUR=HEAD+FACE+`uniform samplerCube env;uniform float rough;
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
}`;
    var FS=HEAD+`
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
    float d=length(vN.xy),w=fwidth(d);cover=1.-smoothstep(1.-w,1.,d);if(cover<.01)discard;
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
  c=c*fr*so+albedo*look(n,1.)*ao;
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
}`;
    var prog,U,mesh,flat,maps,n=pos.length/3,SIZE=128,LEVELS=6;
    function program(vs,fs){
      var p=gl.createProgram(),ok=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].every(function(x){var o=gl.createShader(x[0]);gl.shaderSource(o,x[1]);gl.compileShader(o);gl.attachShader(p,o);if(gl.getShaderParameter(o,gl.COMPILE_STATUS))return true;if(!gl.isContextLost())console.warn(gl.getShaderInfoLog(o));return false});
      gl.linkProgram(p);return ok&&gl.getProgramParameter(p,gl.LINK_STATUS)?p:null;
    }
    function names(p,list){var o={};list.forEach(function(u){o[u]=gl.getUniformLocation(p,u)});return o}
    function setup(){
      /* 环境贴图用半精度浮点存亮度；不支持时改用 8 位加压缩 */
      var hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
      function fill(t){return t.replace(/ENC\(/g,hdr?'(':'sqrt((1./10.)*').replace(/DEC\((textureLod\([^;]*?\)\.rgb)\)/g,hdr?'$1':'(10.*$1*$1)').replace(/SIZE/g,SIZE+'.').replace(/LAMP/g,'1.15')}
      prog=program(VS,fill(FS));var studio=program(QUAD,fill(STUDIO)),blur=program(QUAD,fill(BLUR));if(!prog||!studio||!blur)return false;
      function cube(levels){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,levels,hdr?gl.RGBA16F:gl.RGBA8,SIZE,SIZE);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
      flat=gl.createVertexArray();gl.bindVertexArray(flat);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE0);
      var fb=gl.createFramebuffer(),su=names(studio,['face','day']),bu=names(blur,['face','env','rough']),good=true;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      function faces(tex,level,loc){gl.viewport(0,0,SIZE>>level,SIZE>>level);for(var f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,tex,level);if(!f&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)good=false;gl.uniform1i(loc,f);gl.drawArrays(gl.TRIANGLES,0,3)}}
      maps=[0,1].map(function(day){
        var raw=cube(8),out=cube(LEVELS);
        gl.useProgram(studio);gl.uniform1f(su.day,day);faces(raw,0,su.face);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP,raw);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        gl.useProgram(blur);gl.uniform1i(bu.env,0);for(var l=0;l<LEVELS;l++){gl.uniform1f(bu.rough,l/(LEVELS-1));faces(out,l,bu.face)}
        gl.deleteTexture(raw);return out;
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);if(!good&&!gl.isContextLost())return false;
      mesh=gl.createVertexArray();gl.bindVertexArray(mesh);gl.useProgram(prog);
      [['pos',pos,3],['nor',nor,3],['cen',cen,3],['hal',hal,3],['dis',dis,3],['kin',kin,2]].forEach(function(a){var i=gl.getAttribLocation(prog,a[0]);if(i<0)return;gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a[1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,a[2],gl.FLOAT,false,0,0)});
      U=names(prog,['rot','open','fit','view','day','env','levels','mat','brush']);
      var mat=[],brush=[];KINDS.forEach(function(k){var m=MATERIAL[k];mat.push(m.color[0],m.color[1],m.color[2],Math.round(m.metal*100)+Math.min(.99,m.rough));brush.push(m.brush)});
      gl.uniform4fv(U.mat,mat);gl.uniform1fv(U.brush,brush);gl.uniform1i(U.env,0);gl.uniform1f(U.levels,LEVELS-1);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);return true;
    }
    if(!setup())return false;
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault()});
    cv.addEventListener('webglcontextrestored',function(){if(setup())cv.dispatchEvent(new Event('redraw'))});
    return function(c,s,ct,st,cx,cy,scale,w,h,gs){
      gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(U.rot,c,s,ct,st);gl.uniform3f(U.open,gs[0],gs[1],gs[2]);gl.uniform4f(U.fit,cx,cy,scale,0);gl.uniform2f(U.view,w,h);
      var day=document.documentElement.classList.contains('pf-v6-theme-dark')?0:1;gl.uniform1f(U.day,day);gl.bindTexture(gl.TEXTURE_CUBE_MAP,maps[day]);gl.drawArrays(gl.TRIANGLES,0,n);
    };
  }

  var paint=metal(cv,parts),ctx=null;
  if(paint===false){var plain=cv.cloneNode();cv.replaceWith(plain);cv=plain;paint=null} /* 着色器没编译成功：换一块新画布 */
  if(!paint)ctx=cv.getContext('2d');
  var hero=document.getElementById('hero'),stage=document.getElementById('stage'),slot=document.getElementById('slot'),head=document.getElementById('top'),intro=stage.querySelector('.intro'),pic=stage.querySelector('.pic'),caps=[].slice.call(stage.querySelectorAll('.cap')),note=stage.querySelector('.cap-note'),narrow=matchMedia('(max-width:767px)'),tall=matchMedia('(max-width:767px),(max-aspect-ratio:5/4)');
  var VIEW={yaw:-.44,tilt:.52,zoom:1.1}; /* 首屏的观看角度 */
  var cw,ch,vw,vh,bx,by,home,full,lift=0,tuck=0,track=1;
  var sharp=2,crisp=false,pose=''; /* 金属画面按两倍精度画，细线更干净；显卡跟不上时自动降回一倍 */
  /* 量尺寸。框架有两个位置：home 是文字旁边的小图，full 是滚动展示时的大图 */
  function size(){
    var d=Math.min(devicePixelRatio||1,2),avail=stage.offsetHeight-lift;
    lift=narrow.matches?pic.offsetTop-8:Math.max(0,Math.max(intro.offsetHeight,pic.offsetHeight)+64-avail);stage.style.setProperty('--lift',lift+'px');
    cw=cv.clientWidth;ch=cv.clientHeight;if(paint)d=Math.max(.5,Math.min(sharp,Math.sqrt(6e6/(cw*ch||1))));if(cv.width!==Math.floor(cw*d)||cv.height!==Math.floor(ch*d)){cv.width=cw*d;cv.height=ch*d;pose=''}if(ctx)ctx.setTransform(d,0,0,d,0,0);
    var a=cv.getBoundingClientRect(),r=slot.getBoundingClientRect();
    home=[r.left-a.left,r.top-a.top,r.width,r.height];
    full=narrow.matches?[0,ch*.12,cw,ch*.62]:tall.matches?[cw*.06,ch*.07,cw*.88,ch*.68]:[cw*.36,ch*.06,cw*.6,ch*.88];
    tuck=-parseFloat(getComputedStyle(head).top)||0; /* 手机顶栏会先收起一行 */
    track=Math.max(1,hero.offsetHeight-stage.offsetHeight);
    place();
  }
  /* 模型在滚动进度 p 时的样子 */
  function poseAt(p){
    var shut=1-part(p,.72,.9);
    return{gs:[part(p,.1,.32),part(p,.3,.48),part(p,.48,.64)].map(function(v){return v*shut}),turn:part(p,0,.36)*.42+part(p,.3,.75)*.5+part(p,.66,1)*.34,big:part(p,0,.26)};
  }
  /* 说明文字在模型下面时，紧跟模型最低的那个角。前三句用同一高度，最后一句按合拢后的模型算 */
  function place(){
    var on=tall.matches&&cw,gap=narrow.matches?28:36,lows=on?[.27,.45,.63,.95].map(function(p){var q=poseAt(p);render(q.gs,q.turn,q.big,true);return low}):[],open=Math.max(lows[0],lows[1],lows[2]);
    caps.forEach(function(c,i){
      if(!on){c.style.top=c.style.bottom=c.style.marginTop='';return}
      c.style.bottom='auto';c.style.marginTop=0;c.style.top=Math.min((i<3?open:lows[3])+gap,ch-c.offsetHeight-(narrow.matches?84:32))+'px';
    });
  }
  /* 模型最低的角在窗口里的高度，用来判断还看不看得到模型 */
  var low=0;window.modelBottom=function(){return cv.getBoundingClientRect().top+low};
  function render(gs,turn,big,measure){
    if(!cw)return;
    var open=gs[0]*.6+gs[1]*.2+gs[2]*.2;bx=mix(home[0],full[0],big);by=mix(home[1],full[1],big);vw=mix(home[2],full[2],big);vh=mix(home[3],full[3],big);
    var yaw=VIEW.yaw+turn+drag.a,tilt=Math.max(.22,Math.min(1.02,mix(VIEW.tilt,.8,open)+drag.b));
    var c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    var scale=Math.min(vw/284,vh/190)*mix(VIEW.zoom,.64,open)*Math.min(1,vh/(vw/284*((Math.abs(s)*210+Math.abs(c)*150)*st*1.2+18))),cx=bx+vw/2,cy=by+vh*.48,far=900;
    function P(x,y,z){var a=x*c-y*s,b=x*s+y*c,k=far/(far+b*ct-z*st);return[cx+a*scale*k,cy-(b*st+z*ct)*scale*k]}
    var eye=[-s*ct,-c*ct,st];
    var bs=parts.map(function(q){var b=q.b,d=q.d,open=gs[q.g||0];return{q:q,b:[b[0]+d[0]*open,b[1]+d[1]*open,b[2]+d[2]*open,b[3]+d[0]*open,b[4]+d[1]*open,b[5]+d[2]*open]}});
    low=0;bs.forEach(function(o){var b=o.b;[b[0],b[3]].forEach(function(x){[b[1],b[4]].forEach(function(y){[b[2],b[5]].forEach(function(z){low=Math.max(low,P(x,y,z)[1])})})})});
    if(measure)return;
    if(paint){var now=[c,s,ct,st,cx,cy,scale].concat(gs).map(function(v){return Math.round(v*2e4)}).join();if(now!==pose){pose=now;paint(c,s,ct,st,cx,cy,scale,cw,ch,gs)}return}
    /* a 是否应先画：沿任一轴分开时，离眼睛远的先画 */
    function before(a,b){for(var i=2;i>=0;i--){
      if(a[i+3]<=b[i]+.01)return eye[i]>0;if(b[i+3]<=a[i]+.01)return eye[i]<0}return false}
    var left=bs.slice(),order=[];
    while(left.length){var n=left.findIndex(function(a){return left.every(function(b){return a===b||!before(b.b,a.b)})});order.push(left.splice(n<0?0:n,1)[0])}
    ctx.clearRect(0,0,cw,ch);
    function poly(pts){ctx.beginPath();pts.forEach(function(p,i){i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])});ctx.closePath()}
    function face(v,base,along){
      var g=ctx.createLinearGradient(v[0][0],v[0][1],v[along][0],v[along][1]);
      [0,.22,.45,.7,1].forEach(function(t,i){var k=base+[0,16,-10,20,-6][i]*Math.cos(yaw*2.4+i);k=Math.round(k);g.addColorStop(t,'rgb('+k+','+(k+1)+','+(k+4)+')')});
      ctx.fillStyle=g;poly(v);ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle='rgba(40,48,56,.35)';ctx.stroke();
    }
    function hole(x,y,z,r){var v=[];for(var i=0;i<14;i++){var a=i*Math.PI/7;v.push(P(x+r*Math.cos(a),y+r*Math.sin(a),z))}ctx.fillStyle='#17181a';poly(v);ctx.fill();ctx.lineWidth=.7;ctx.strokeStyle='rgba(255,255,255,.4)';ctx.stroke()}
    order.forEach(function(o){
      var b=o.b,x0=b[0],y0=b[1],z0=b[2],x1=b[3],y1=b[4],z1=b[5],q=o.q,long=x1-x0>y1-y0;
      var X=eye[0]>0?x1:x0,Y=eye[1]>0?y1:y0;
      face([P(X,y0,z0),P(X,y1,z0),P(X,y1,z1),P(X,y0,z1)],q.ribs?70:96,1);
      face([P(x0,Y,z0),P(x1,Y,z0),P(x1,Y,z1),P(x0,Y,z1)],q.ribs?82:128,1);
      face([P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)],q.ribs?112:196,long?1:3);
      if(q.ribs){ctx.lineWidth=1;for(var i=1;i<14;i++){var y=y0+(y1-y0)*i/14,a=P(x0+4,y,z1),e=P(x1-4,y,z1);ctx.strokeStyle=i%2?'rgba(0,0,0,.28)':'rgba(255,255,255,.12)';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(e[0],e[1]);ctx.stroke()}}
      if(q.lug)hole((x0+x1)/2,(y0+y1)/2,z1,2.4);
      if(q.holes)for(var j=0;j<q.holes;j++){var t=(j+.5)/q.holes;long?hole(mix(x0,x1,t),(y0+y1)/2,z1,1.3):hole((x0+x1)/2,mix(y0,y1,t),z1,1.1)}
    });
  }

  /* 鼠标拖动：a 左右转，b 上下倾斜；松手后按惯性慢慢停下 */
  var drag={a:0,b:0,va:0,vb:0,on:false};
  function coast(dt){
    if(drag.on)return false;
    var e=Math.exp(-4*dt);drag.a+=drag.va*(1-e)/4;drag.b+=drag.vb*(1-e)/4;drag.va*=e;drag.vb*=e;keep();
    if(Math.abs(drag.va)+Math.abs(drag.vb)<.01){drag.va=drag.vb=0;return false}return true;
  }
  function keep(){drag.b=Math.max(-.5,Math.min(.44,drag.b))}
  /* 临界阻尼弹簧：慢慢起步、慢慢停下、不回弹；中途再点一次会顺势折返。按时间算，高刷新率屏幕速度一样 */
  function spring(k){return{x:0,v:0,move:function(to,dt){var d=this.x-to,e=Math.exp(-k*dt),t=(this.v+k*d)*dt;this.v=(this.v-k*t)*e;this.x=to+(d+t)*e;
    if(Math.abs(this.x-to)<.0005&&Math.abs(this.v)<.005){this.x=to;this.v=0;return false}return true}}}
  /* 滚动：页面位置先经过一根弹簧，所有效果都跟着它走，所以有重量、停下时慢慢收住。
     每段进度再过一次缓动：开始慢、中间快、结尾慢 */
  function ease(t){t=t<0?0:t>1?1:t;return t*t*t*(t*(t*6-15)+10)}
  function part(p,a,b){return ease((p-a)/(b-a))}
  var S=spring(6),Y=spring(8),want=0,running=false,last=0,items=[],wasOut=null,stale=true;
  Y.x=scrollY/1000;
  function top(el){var y=0;while(el){y+=el.offsetTop;el=el.offsetParent}return y}
  /* 各段内容：进入屏幕时跟着滚动升起来；同一排的依次慢一点 */
  function collect(){
    if(still)return;
    var vhh=innerHeight,end=document.documentElement.scrollHeight-vhh;
    items=[];
    document.querySelectorAll('.facts,.row .side,.case>div,.row tr,.row ol>li,.band .duo>*').forEach(function(el){
      var k=el.matches('tr')?0:[].indexOf.call(el.parentNode.children,el),t=top(el)-vhh*(1-.04*k),far=Math.min(vhh*.38,420);
      if(t+far>end)t=end-far; /* 页面最底部也要能走完 */
      items.push({el:el,from:t,far:far,plan:el.querySelector('.plan'),was:-1,strip:el.matches('.facts'),bottom:top(el)+el.offsetHeight-head.offsetHeight+tuck});
    });
  }
  function flow(y){
    items.forEach(function(q){
      var raw=Math.max(0,Math.min(1,(y-q.from)/q.far));
      if(q.strip){ /* 概况栏：线条、底色、文字当成一整块，进来渐入，滚到顶栏下面时渐出 */
        var gone=Math.max(0,Math.min(1,(q.bottom-y)/(q.el.offsetHeight*1.1))),o=ease(raw)*ease(gone);
        if(o!==q.was){q.was=o;q.el.style.opacity=o===1?'':o;q.el.style.transform=raw===1?'':'translate3d(0,'+(1-ease(raw))*40+'px,0)'}return;
      }
      if(raw===q.was)return;q.was=raw;
      var e=ease(.18+raw*.82),row=q.el.tagName==='TR'; /* 表格行只淡入，不动位置，免得压到横线 */
      q.el.style.opacity=raw===1?'':e;q.el.style.transform=raw===1||row?'':'translate3d(0,'+(1-e)*72+'px,0)';
      q.el.style.willChange=raw>0&&raw<1?'opacity,transform':''; /* 只在动的时候单独成层 */
      if(q.plan){var d=Math.round((1-ease(raw))*60)/60;if(d!==q.draw)q.plan.style.setProperty('--draw',q.draw=d)}
    });
  }
  /* 点按钮或菜单跳转时，不重放一遍拆开合上：先把动画停在当前画面，
     回顶部就直接平稳地收回到首屏的样子；中途自己滚动则接回正常进度 */
  var calm=null,held=0,slip=0,H=spring(4.5),calmEnd=0,seen=0;
  window.calmJump=function(home){if(still)return;held=nowP();calm=home?'home':'away';seen=scrollY;slip=0;calmEnd=performance.now()+4000;ask()};
  /* 回顶部时模型还看得见：页面位置和模型用同一条时间线（e 从 0 到 1），不再各走各的 */
  var ride=null,led=false,from=null;
  window.rideHome=function(e){
    if(ride===null){held=nowP();from={a:Math.atan2(Math.sin(drag.a),Math.cos(drag.a)),b:drag.b};drag.va=drag.vb=0;centering=false;calm=null;H.v=0;from.h=ease(H.x);led=true}
    ride=from.h+(1-from.h)*e;drag.a=from.a*(1-e);drag.b=from.b*(1-e);
    cancelAnimationFrame(tick);running=true;step(performance.now());
  };
  /* 中途被打断：从当前样子平滑接回滚动进度 */
  window.rideStop=function(){
    if(ride===null)return;var lo=0,hi=1;for(var i=0;i<20;i++){var m=(lo+hi)/2;ease(m)<ride?lo=m:hi=m}
    H.x=lo;H.v=0;ride=null;led=false;slip=held-rawP();ask();
  };
  /* 跳到别的段落时，模型不画，只让那一段的内容跟上位置 */
  window.flowTo=function(y){Y.x=y/1000;Y.v=0;if(!still)flow(y)};
  window.placeOf=top;
  /* 直接换到首屏：所有状态归零，当场画好合拢、正对的模型，不经过中间过程 */
  window.snapHome=function(){
    S.x=S.v=want=0;btn.setAttribute('aria-pressed','false');Y.x=Y.v=0;H.x=H.v=0;calm=ride=null;led=false;slip=0;away=centering=false;seen=scrollY;
    drag.a=drag.b=drag.va=drag.vb=0;cancelAnimationFrame(tick);running=true;last=0;step(performance.now());
  };
  function rawP(){return Math.max(0,Math.min(1,(Y.x*1000-lift-tuck)/track))}
  function nowP(){return calm?held:Math.max(0,Math.min(1,rawP()+slip))}
  function release(){if(!calm)return;slip=held-rawP();calm=null}
  ['wheel','touchstart'].forEach(function(n){addEventListener(n,release,{passive:true})});
  /* 回到顶部时模型自动转回首屏角度 */
  var A=spring(6),B=spring(6),centering=false,away=false;
  function center(){if(!drag.a&&!drag.b)return;drag.va=drag.vb=0;A.x=Math.atan2(Math.sin(drag.a),Math.cos(drag.a));B.x=drag.b;A.v=B.v=0;centering=true}
  function show(el,o,dy){o=Math.round(o*500)/500;dy=Math.round(dy*4)/4;var key=o+'/'+dy;if(el.shown===key)return;el.shown=key;el.style.opacity=o;el.style.transform=dy?'translate3d(0,'+dy+'px,0)':'';el.style.visibility=o<.01?'hidden':'visible'}
  /* 屏幕本来的刷新间隔（手机省电模式只有 30 帧，不能当成“画不动”）。空闲时量一次，回到页面时再量 */
  var beat=16.7,trial=null,gaps=[];
  function listen(){var g=[],t=0;requestAnimationFrame(function f(now){if(running){g=[];t=0}else{if(t)g.push(now-t);t=now}if(g.length<16&&document.visibilityState==='visible')requestAnimationFrame(f);else if(g.length>=16){g.sort(function(a,b){return a-b});beat=g[8]}})}
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')listen()});
  /* 真的比屏幕慢才降精度；降了也没变快，就恢复原来的精度，不再折腾 */
  function pace(gap){
    if(gap>400||sharp<=.6&&!trial)return;
    gaps.push(gap);if(gaps.length<14)return;
    var mid=gaps.slice().sort(function(a,b){return a-b})[7];gaps=[];
    if(trial){if(mid>trial.mid*.85){sharp=trial.sharp;pace=function(){};size()}trial=null;return}
    if(mid>beat*1.7){trial={mid:mid,sharp:sharp};sharp=sharp>1?1:.6;size()}
  }
  function step(now){
    var dt=Math.min(.07,last?(now-last)/1000:.016),busy;
    if(paint&&last)pace(now-last);
    last=now;
    if(crisp){crisp=false;size()}
    if(stale){stale=false;size();size();collect()}
    if(still){S.x=want;Y.x=scrollY/1000}else{busy=S.move(want,dt);busy=Y.move(scrollY/1000,dt)||busy;busy=coast(dt)||busy}
    if(ride!==null){Y.x=scrollY/1000;Y.v=0}
    var y=Y.x*1000;
    if(ride!==null)away=false;else if(scrollY>120&&calm!=='home')away=true;else if(away&&(scrollY<40||calm==='home')){away=false;if(!drag.on)center();if(want){want=0;btn.setAttribute('aria-pressed','false')}}
    if(centering){if(drag.on)centering=false;else{var ca=A.move(0,dt),cb=B.move(0,dt);drag.a=A.x;drag.b=B.x;centering=ca||cb;busy=true}}
    if(slip){slip*=Math.exp(-5*dt);if(Math.abs(slip)<.0005)slip=0;busy=true}
    if(calm==='home'){busy=true;H.move(1,dt);if(scrollY>seen+4)release();else if(H.x>.97&&y<2){calm=null;H.x=H.v=0}}
    else{busy=H.move(0,dt)||busy;if(calm){busy=true;if(y>hero.offsetHeight||now>calmEnd)release();if(y>hero.offsetHeight)slip=0}}
    if(calm&&now>calmEnd)release();
    seen=scrollY;
    var p=still?0:ride!==null?held:nowP(),h=ride!==null?ride:ease(H.x);
    if(y<hero.offsetHeight){
      if(p>.6&&want){want=0;btn.setAttribute('aria-pressed','false')}
      var q=poseAt(p),gs=q.gs.map(function(v){return Math.max(v,S.x)});
      gs=gs.map(function(v){return v*(1-h)});
      render(gs,q.turn*(1-h),q.big*(1-h));
      if(!still){
        var out=part(p,0,.13)*(1-part(h,.35,1)),cut=1-part(h,0,.4);
        if(!narrow.matches)show(intro,1-out,-out*70);else if(wasOut!==true)show(intro,1,0);
        show(pic,1-out,0);wasOut=narrow.matches;
        [[.16,.23,.31,.36],[.36,.42,.48,.53],[.53,.59,.67,.72],[.78,.87,2,3]].forEach(function(c,i){
          var a=part(p,c[0],c[1]),b=part(p,c[2],c[3]);show(caps[i],a*(1-b)*cut,(1-a)*56-b*56);
        });
        show(note,part(p,.14,.22)*cut,0);
      }
    }
    if(!still)flow(y);
    if(led){running=false;return}
    if(busy&&!hold)next();else{running=false;last=0;
      /* 动的时候降了精度，停下来就按最高精度补画一张 */
      if(sharp<2&&y<hero.offsetHeight&&!hold){var k=sharp;sharp=2;size();render(gs,q.turn*(1-h),q.big*(1-h));sharp=k;crisp=true}}
  }
  var tick=0;
  function next(){tick=requestAnimationFrame(step)}
  /* 快速滚回顶部的途中模型看不见，先不画，省下时间让滚动顺滑 */
  var hold=false;window.holdFrame=function(on){hold=on;if(!on)ask()};
  function ask(){if(!hold&&!led&&!running){running=true;next()}}
  /* 切换深浅色时，灯光环境也跟着换，当场重画 */
  function redraw(){if(!hold&&!led){pose='';cancelAnimationFrame(tick);running=true;last=0;step(performance.now())}}
  if(paint)new MutationObserver(redraw).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  cv.addEventListener('redraw',redraw);
  function resize(){stale=true;ask()}
  /* 手机滚动时地址栏会伸缩，窗口高度跟着变一点；宽度没变就不用重新量 */
  var ww=innerWidth,wh=innerHeight;
  addEventListener('resize',function(){if(innerWidth===ww&&Math.abs(innerHeight-wh)<140&&matchMedia('(pointer:coarse)').matches)return;ww=innerWidth;wh=innerHeight;resize()});addEventListener('scroll',ask,{passive:true});
  /* 切换语言、字体加载完，高度会变，重新量一次 */
  if(window.ResizeObserver)new ResizeObserver(resize).observe(document.querySelector('main'));
  var px,py,pt;
  cv.addEventListener('pointerdown',function(e){
    if(e.button)return;
    drag.on=true;drag.va=drag.vb=0;px=e.clientX;py=e.clientY;pt=e.timeStamp;cv.setPointerCapture(e.pointerId);cv.classList.add('held');
  });
  cv.addEventListener('pointermove',function(e){
    if(!drag.on)return;
    var k=3.2/slot.offsetWidth,dt=Math.max(.004,(e.timeStamp-pt)/1000),da=(e.clientX-px)*k*1.25,db=e.pointerType==='touch'?0:(e.clientY-py)*k;
    drag.a+=da;drag.b+=db;keep();
    drag.va=drag.va*.6+da/dt*.4;drag.vb=drag.vb*.6+db/dt*.4;px=e.clientX;py=e.clientY;pt=e.timeStamp;ask();
  });
  function drop(e){
    if(!drag.on)return;drag.on=false;cv.classList.remove('held');
    if(still||e.type!=='pointerup'||e.timeStamp-pt>80)drag.va=drag.vb=0; /* 停住再松手就不滑 */
    drag.va=Math.max(-7,Math.min(7,drag.va));drag.vb=Math.max(-4,Math.min(4,drag.vb));ask();
  }
  cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);
  cv.addEventListener('keydown',function(e){
    var m={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];
    if(m){e.preventDefault();drag.a+=m[0];drag.b+=m[1];keep();ask()}
  });
  btn.onclick=function(){want=want?0:1;btn.setAttribute('aria-pressed',String(!!want));ask()};
  resize();listen();
})();
