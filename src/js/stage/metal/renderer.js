import modelVert from './model.vert.glsl';
import modelFrag from './model.frag.glsl';
import quad from './quad.vert.glsl';
import face from './face.glsl';
import studioSrc from './studio.frag.glsl';
import blurSrc from './blur.frag.glsl';
import {MATERIAL,KINDS} from './material.js';
import {mix} from '../motion.js';
/* WebGL 2 + PBR 材质（金属度 / 粗糙度流程），反射全部来自环境贴图：
   1. 开始时在显卡里画一张高亮度的摄影棚环境贴图（立方体贴图，浅色、深色各一张，先做当前颜色那张）
   2. 按 GGX 分布把它预先模糊成一级一级，越粗糙的表面取越模糊的一级
   3. 每个像素按金属度、粗糙度取反射，再加一盏同样按 GGX 计算的点光源
   灯不动、模型转，所以反光会在表面上滑过。显卡不支持时返回空，改用平面画法。
   先画实体（不混合、不画背面、底板最后，被挡住的地方就不用算），再画孔（混合、不写深度） */
export function metal(cv,parts){
  var gl=cv.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:!window.softGL});if(!gl)return null;
  /* 没有真正的显卡、靠处理器模拟时会很卡，也改用平面画法 */
  var info=gl.getExtension('WEBGL_debug_renderer_info'),name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  if(!window.softGL&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name))return false;
  var pos=[],nor=[],cen=[],hal=[],dis=[],kin=[];
  function vert(p,n,c,h,d,k){pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);cen.push(c[0],c[1],c[2]);hal.push(h[0],h[1],h[2]);dis.push(d[0],d[1],d[2]);kin.push(k[0],k[1])}
  var holes=[],solid=0;
  parts.slice().sort(function(a,b){return(a.ribs||0)-(b.ribs||0)}).forEach(function(q){
    var b=q.b,g=q.g||0,c=[(b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2],h=[(b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2];
    for(var x=0;x<3;x++)[-1,1].forEach(function(s){
      var u=(x+1)%3,v=(x+2)%3,n=[0,0,0];n[x]=s;
      (s>0?[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]:[[-1,-1],[1,1],[1,-1],[-1,-1],[-1,1],[1,1]]).forEach(function(e){var p=c.slice();p[x]+=s*h[x];p[u]+=e[0]*h[u];p[v]+=e[1]*h[v];vert(p,n,c,h,q.d,[g,q.ribs?2:q.lug?3:g===1?1:0])});
    });
    function hole(x,y,r){[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].forEach(function(e){vert([x+e[0]*r,y+e[1]*r,b[5]+.1],[e[0],e[1],1],[x,y,b[5]],[r,r,1],q.d,[g,4])})}
    holes.push(function(){
      if(q.lug)hole(c[0],c[1],2.9);
      if(q.holes)for(var j=0;j<q.holes;j++){var t=(j+.5)/q.holes;h[0]>h[1]?hole(mix(b[0],b[3],t),c[1],1.8):hole(c[0],mix(b[1],b[4],t),1.5)}
    });
  });
  solid=pos.length/3;holes.forEach(function(f){f()});
  var HEAD='#version 300 es\nprecision highp float;\nprecision highp samplerCube;\n';
  var QUAD=HEAD+quad,STUDIO=HEAD+face+'\n'+studioSrc,BLUR=HEAD+face+'\n'+blurSrc,FS=HEAD+modelFrag;
  /* 铺满一面的三角形，用来画立方体贴图的六个面 */
  /* 摄影棚：深色背景、头顶大灯箱、两侧灯条、背后轮廓光、地面反光板。亮度可以远超过 1 */
  /* 按粗糙度预先模糊：GGX 重要性采样，取样点按概率选原图的模糊级，避免噪点 */
  var prog,studio,blur,su,bu,U,mesh,flat,maps,making,cube,good,n=pos.length/3,SIZE=128,LEVELS=6;
  /* 先全部交给显卡编译，再一起问结果；连接失败才去查是哪一段写错 */
  function program(vs,fs){
    var p=gl.createProgram();p.parts=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(function(x){var o=gl.createShader(x[0]);gl.shaderSource(o,x[1]);gl.compileShader(o);gl.attachShader(p,o);return o});
    gl.linkProgram(p);return p;
  }
  function linked(p){
    if(gl.getProgramParameter(p,gl.LINK_STATUS))return true;
    if(!gl.isContextLost())p.parts.forEach(function(o){if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o))});return false;
  }
  function names(p,list){var o={};list.forEach(function(u){o[u]=gl.getUniformLocation(p,u)});return o}
  function theme(){return document.documentElement.classList.contains('pf-v6-theme-dark')?0:1}
  /* 做一张环境贴图，每次只做一步：第一步画摄影棚，之后每步一个模糊级。全部做完返回 false */
  function make(day){
    if(maps[day])return false;
    if(making&&making.day!==day){gl.deleteTexture(making.raw);gl.deleteTexture(making.out);making=null}
    var fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindVertexArray(flat);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    function faces(tex,level,loc){gl.viewport(0,0,SIZE>>level,SIZE>>level);for(var f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,tex,level);if(!f&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)good=false;gl.uniform1i(loc,f);gl.drawArrays(gl.TRIANGLES,0,3)}}
    if(!making){
      making={day:day,raw:cube(8),out:cube(LEVELS),level:0};
      gl.useProgram(studio);gl.uniform1f(su.day,day);faces(making.raw,0,su.face);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP,making.raw);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    }else{
      gl.bindTexture(gl.TEXTURE_CUBE_MAP,making.raw);
      gl.useProgram(blur);gl.uniform1i(bu.env,0);gl.uniform1f(bu.rough,making.level/(LEVELS-1));faces(making.out,making.level,bu.face);
      if(++making.level===LEVELS){gl.deleteTexture(making.raw);maps[day]=making.out;making=null}
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);ready();return !maps[day];
  }
  /* 换回画模型用的状态 */
  function ready(){if(mesh){gl.useProgram(prog);gl.bindVertexArray(mesh)}gl.enable(gl.DEPTH_TEST)}
  function setup(){
    mesh=null;
    /* 环境贴图用半精度浮点存亮度；不支持时改用 8 位加压缩 */
    var hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
    function fill(t){return t.replace(/ENC\(/g,hdr?'(':'sqrt((1./10.)*').replace(/DEC\((textureLod\([^;]*?\)\.rgb)\)/g,hdr?'$1':'(10.*$1*$1)').replace(/SIZE/g,SIZE+'.').replace(/LAMP/g,'1.15')}
    studio=program(QUAD,fill(STUDIO));blur=program(QUAD,fill(BLUR));prog=program(modelVert,fill(FS));if(![studio,blur,prog].every(linked))return false;
    cube=function(levels){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,levels,hdr?gl.RGBA16F:gl.RGBA8,SIZE,SIZE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
    flat=gl.createVertexArray();su=names(studio,['face','day']);bu=names(blur,['face','env','rough']);maps=[];making=null;good=true;gl.activeTexture(gl.TEXTURE0);
    while(make(theme()));if(!good&&!gl.isContextLost())return false;
    mesh=gl.createVertexArray();gl.bindVertexArray(mesh);gl.useProgram(prog);
    [['pos',pos,3],['nor',nor,3],['cen',cen,3],['hal',hal,3],['dis',dis,3],['kin',kin,2]].forEach(function(a){var i=gl.getAttribLocation(prog,a[0]);if(i<0)return;gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a[1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,a[2],gl.FLOAT,false,0,0)});
    U=names(prog,['rot','open','fit','view','day','env','levels','mat','brush']);
    var mat=[],brush=[];KINDS.forEach(function(k){var m=MATERIAL[k];mat.push(m.color[0],m.color[1],m.color[2],Math.round(m.metal*100)+Math.min(.99,m.rough));brush.push(m.brush)});
    gl.uniform4fv(U.mat,mat);gl.uniform1fv(U.brush,brush);gl.uniform1i(U.env,0);gl.uniform1f(U.levels,LEVELS-1);
    gl.depthFunc(gl.LEQUAL);gl.cullFace(gl.BACK);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);return true;
  }
  if(!setup())return false;
  /* 画面丢了：看得见页面时等 1.5 秒，还没恢复或恢复失败，就通知外面改用平面画法 */
  var lost=false,over=false,timer=0;
  function giveUp(){if(!over)cv.dispatchEvent(new Event('gaveup'))}
  function wait(){clearTimeout(timer);if(lost&&!over&&!document.hidden)timer=setTimeout(giveUp,1500)}
  document.addEventListener('visibilitychange',wait);
  cv.addEventListener('webglcontextlost',function(e){e.preventDefault();lost=true;wait()});
  cv.addEventListener('webglcontextrestored',function(){
    if(over)return;lost=false;clearTimeout(timer);var ok=false;try{ok=setup()}catch(e){}
    if(ok)cv.dispatchEvent(new Event('redraw'));else giveUp();
  });
  function paint(c,s,ct,st,cx,cy,scale,w,h,gs){
    if(lost)return;var day=theme();while(make(day)&&!gl.isContextLost());
    gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.rot,c,s,ct,st);gl.uniform3f(U.open,gs[0],gs[1],gs[2]);gl.uniform4f(U.fit,cx,cy,scale,0);gl.uniform2f(U.view,w,h);
    gl.uniform1f(U.day,day);gl.bindTexture(gl.TEXTURE_CUBE_MAP,maps[day]);
    gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,solid);
    gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,solid,n-solid);gl.depthMask(true);
  }
  /* 空闲时叫一次做一步，返回还有没有剩 */
  paint.spare=function(){return !lost&&make(1-theme())};
  /* 不再用了：放掉显卡内存 */
  paint.quit=function(){over=true;clearTimeout(timer);var x=gl.getExtension('WEBGL_lose_context');if(x&&!lost)x.loseContext()};
  return paint;
}
