/* 电池包外框架示意图：用长方体拼成，画在 canvas 上，不是客户产品图纸 */
import {mix,spring,ease,part} from './motion.js';
import {parts} from './geometry.js';
import {collect,flow} from './reveal.js';
import {draw2d} from './draw2d.js';
import {metal} from './metal/renderer.js';
/* 交给 ui 用的接口，字段见最后一行注释。别的内部状态都不外露 */
var api={};
var cv=document.getElementById('frame'),btn=document.getElementById('open');
var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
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
var low=0;api.modelBottom=function(){return cv.getBoundingClientRect().top+low};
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
  draw2d(ctx,bs,P,eye,yaw,cw,ch);
}

/* 鼠标拖动：a 左右转，b 上下倾斜；松手后按惯性慢慢停下 */
var drag={a:0,b:0,va:0,vb:0,on:false};
function coast(dt){
  if(drag.on)return false;
  var e=Math.exp(-4*dt);drag.a+=drag.va*(1-e)/4;drag.b+=drag.vb*(1-e)/4;drag.va*=e;drag.vb*=e;keep();
  if(Math.abs(drag.va)+Math.abs(drag.vb)<.01){drag.va=drag.vb=0;return false}return true;
}
function keep(){drag.b=Math.max(-.5,Math.min(.44,drag.b))}
/* 滚动：页面位置先经过一根弹簧，所有效果都跟着它走，所以有重量、停下时慢慢收住。
   每段进度再过一次缓动：开始慢、中间快、结尾慢 */
var S=spring(6),Y=spring(8),want=0,running=false,last=0,wasOut=null,stale=true;
Y.x=scrollY/1000;
/* 点按钮或菜单跳转时，不重放一遍拆开合上：先把动画停在当前画面，
   回顶部就直接平稳地收回到首屏的样子；中途自己滚动则接回正常进度 */
var calm=null,held=0,slip=0,H=spring(4.5),calmEnd=0,seen=0;
api.calmJump=function(home){if(still)return;held=nowP();calm=home?'home':'away';seen=scrollY;slip=0;calmEnd=performance.now()+4000;ask()};
/* 回顶部时模型还看得见：页面位置和模型用同一条时间线（e 从 0 到 1），不再各走各的 */
var ride=null,led=false,from=null;
api.ride=function(e){
  if(ride===null){held=nowP();from={a:Math.atan2(Math.sin(drag.a),Math.cos(drag.a)),b:drag.b};drag.va=drag.vb=0;centering=false;calm=null;H.v=0;from.h=ease(H.x);led=true}
  ride=from.h+(1-from.h)*e;drag.a=from.a*(1-e);drag.b=from.b*(1-e);
  cancelAnimationFrame(tick);running=true;step(performance.now());
};
/* 中途被打断：从当前样子平滑接回滚动进度 */
api.rideStop=function(){
  if(ride===null)return;var lo=0,hi=1;for(var i=0;i<20;i++){var m=(lo+hi)/2;ease(m)<ride?lo=m:hi=m}
  H.x=lo;H.v=0;ride=null;led=false;slip=held-rawP();ask();
};
/* 跳到别的段落时，模型不画，只让那一段的内容跟上位置 */
api.flowTo=function(y){Y.x=y/1000;Y.v=0;if(!still)flow(y)};
/* 直接换到首屏：所有状态归零，当场画好合拢、正对的模型，不经过中间过程 */
api.snapHome=function(){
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
  if(stale){stale=false;size();size();if(!still)collect(tuck-head.offsetHeight)}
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
var hold=false;api.hold=function(on){hold=on;if(!on)ask()};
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
/* hold(on) 暂停画模型；flowTo(y) 内容跟上位置；ride(e)/rideStop() 模型随回顶收拢；snapHome() 直接回首屏；modelBottom() 模型最低点；calmJump(home) 旧浏览器用 */
bd.stage=api;
