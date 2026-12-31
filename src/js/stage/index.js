/* 电池包外框架示意图：用长方体拼成，画在 canvas 上，不是客户产品图纸 */
import {mix,spring,ease,part} from './motion.js';
import {parts} from './geometry.js';
import {collect,flow} from './reveal.js';
import {draw2d} from './draw2d.js';
import {metal} from './metal/renderer.js';
import {pacer} from './pace.js';
/* 交给 ui 用的接口，字段见最后一行注释。别的内部状态都不外露 */
var api={};
var cv=document.getElementById('frame'),btn=document.getElementById('open');
var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
var paint=null,ctx=null;
try{paint=metal(cv,parts)}catch(e){paint=false}
if(paint===false){var plain=cv.cloneNode();cv.replaceWith(plain);cv=plain;paint=null} /* 着色器没编译成功：换一块新画布 */
if(!paint)ctx=cv.getContext('2d');
/* 出错就整个停下，页面退回没有动画的样子；接口照样能叫，只是什么都不做 */
var dead=false;
function die(e){
  if(dead)return;dead=true;running=false;cancelAnimationFrame(tick);clearTimeout(rest);
  window.pageSafe&&pageSafe();if(e)setTimeout(function(){throw e});
}
function safe(f){return function(a){if(dead)return 0;try{return f(a)}catch(e){die(e);return 0}}}
if(!paint&&!ctx)die();
var hero=document.getElementById('hero'),stage=document.getElementById('stage'),slot=document.getElementById('slot'),head=document.getElementById('top'),intro=stage.querySelector('.intro'),pic=stage.querySelector('.pic'),caps=[].slice.call(stage.querySelectorAll('.cap')),note=stage.querySelector('.cap-note'),narrow=matchMedia('(max-width:767px)'),tall=matchMedia('(max-width:767px),(max-aspect-ratio:5/4)');
var VIEW={yaw:-.44,tilt:.52,zoom:1.1}; /* 首屏的观看角度 */
var cw,ch,vw,vh,bx,by,home,full,lift=0,tuck=0,track=1;
/* 金属画面按两倍精度画，细线更干净；显卡跟不上时自动降低。fine：现在是停住时的最高精度 */
var fine=true,pose='',drew=false,rest=0,shot=null;
var pace=pacer({density:function(){return density(false)},busy:function(){return running},giveUp:flat2d});
function density(top){
  var a=cw*ch||1,d=Math.min(top?2:pace.sharp,Math.sqrt(6e6/a));
  if(!top&&(devicePixelRatio||1)<1.5)d=Math.min(d,Math.sqrt(3.5e6/a)); /* 普通屏幕动的时候少画一些，看不出差别 */
  return Math.max(.5,d);
}
/* 画布大小对上现在该用的精度 */
function fit(){
  var d=paint?density(fine):Math.min(devicePixelRatio||1,2);
  if(cv.width!==Math.floor(cw*d)||cv.height!==Math.floor(ch*d)){cv.width=cw*d;cv.height=ch*d;pose=''}
  if(ctx)ctx.setTransform(d,0,0,d,0,0);
}
/* 停稳 0.9 秒后，按最高精度补画一张 */
var polish=safe(function(){if(!paint||running||hold||led)return;fine=true;fit();render.apply(null,shot)});
/* 量尺寸。框架有两个位置：home 是文字旁边的小图，full 是滚动展示时的大图 */
function size(){
  var avail=stage.offsetHeight-lift;
  lift=narrow.matches?pic.offsetTop-8:Math.max(0,Math.max(intro.offsetHeight,pic.offsetHeight)+64-avail);stage.style.setProperty('--lift',lift+'px');
  cw=cv.clientWidth;ch=cv.clientHeight;fit();
  var a=cv.getBoundingClientRect(),r=slot.getBoundingClientRect();
  home=[r.left-a.left,r.top-a.top,r.width,r.height];
  full=narrow.matches?[0,ch*.12,cw,ch*.62]:tall.matches?[cw*.06,ch*.07,cw*.88,ch*.68]:[cw*.36,ch*.06,cw*.6,ch*.88];
  tuck=-parseFloat(getComputedStyle(head).top)||0; /* 手机顶栏会先收起一行 */
  track=Math.max(1,hero.offsetHeight-stage.offsetHeight);
  aside();place();
}
/* 模型在滚动进度 p 时的样子。end：换到最后一句文字时的位置 */
function poseAt(p){
  var shut=1-part(p,.72,.9);
  return{gs:[part(p,.1,.32),part(p,.3,.48),part(p,.48,.64)].map(function(v){return v*shut}),turn:part(p,0,.36)*.42+part(p,.3,.75)*.5+part(p,.66,1)*.34,big:part(p,0,.26),end:part(p,.66,.8)};
}
/* 宽屏时文字在左、模型在右：模型转起来会变宽，量出最左最右的角，缩小一点再右移，让开文字。
   room[0] 给前三句用，room[1] 给最后一句用，都是 [缩小到几倍, 右移多少] */
var room=[[1,0],[1,0]],sides=[0,0];
function textEnd(c){var r=document.createRange(),a=cv.getBoundingClientRect().left;r.selectNodeContents(c);return Math.max.apply(null,[0].concat([].map.call(r.getClientRects(),function(b){return b.width&&b.height?b.right-a:0})))}
function aside(){
  room=[[1,0],[1,0]];if(tall.matches||!cw)return;
  room=[[caps.slice(0,3),[.2,.27,.36,.45,.53,.63,.7]],[caps.slice(3),[.8,.85,.9,.95,1]]].map(function(g){
    var from=Math.max.apply(null,g[0].map(function(c){return paras(c)}))+40,to=cw-16,k=1,dx=0,mid=full[0]+full[2]/2;
    var spans=g[1].map(function(p){var q=poseAt(p);render(q.gs,q.turn,q.big,0,true);return sides});
    spans.forEach(function(s){k=Math.min(k,(to-from)/(s[1]-s[0]))});
    spans.forEach(function(s){dx=Math.max(dx,from-(mid+(s[0]-mid)*k))});
    spans.forEach(function(s){dx=Math.min(dx,Math.max(0,to-(mid+(s[1]-mid)*k)))});
    return [k,dx];
  });
}
function paras(c){return Math.max.apply(null,[].map.call(c.children,textEnd))}
/* 说明文字在模型下面时，紧跟模型最低的那个角。前三句用同一高度，最后一句按合拢后的模型算 */
function place(){
  var on=tall.matches&&cw,gap=narrow.matches?28:36,lows=on?[.27,.45,.63,.95].map(function(p){var q=poseAt(p);render(q.gs,q.turn,q.big,0,true);return low}):[],open=Math.max(lows[0],lows[1],lows[2]);
  caps.forEach(function(c,i){
    if(!on){c.style.top=c.style.bottom=c.style.marginTop='';return}
    c.style.bottom='auto';c.style.marginTop=0;c.style.top=Math.min((i<3?open:lows[3])+gap,ch-c.offsetHeight-(narrow.matches?84:32))+'px';
  });
}
/* 模型最低的角在窗口里的高度，用来判断还看不看得到模型 */
var low=0;api.modelBottom=function(){return cv.getBoundingClientRect().top+low};
api.modelSides=function(){var a=cv.getBoundingClientRect().left;return [a+sides[0],a+sides[1]]};
function render(gs,turn,big,end,measure){
  if(!cw)return;
  var open=gs[0]*.6+gs[1]*.2+gs[2]*.2;bx=mix(home[0],full[0],big);by=mix(home[1],full[1],big);vw=mix(home[2],full[2],big);vh=mix(home[3],full[3],big);
  var yaw=VIEW.yaw+turn+drag.a,tilt=Math.max(.22,Math.min(1.02,mix(VIEW.tilt,.8,open)+drag.b));
  var c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  var scale=Math.min(vw/284,vh/190)*mix(VIEW.zoom,.64,open)*Math.min(1,vh/(vw/284*((Math.abs(s)*210+Math.abs(c)*150)*st*1.2+18))),cx=bx+vw/2,cy=by+vh*.48,far=900;
  scale*=mix(1,mix(room[0][0],room[1][0],end),big);cx+=mix(room[0][1],room[1][1],end)*big;
  function P(x,y,z){var a=x*c-y*s,b=x*s+y*c,k=far/(far+b*ct-z*st);return[cx+a*scale*k,cy-(b*st+z*ct)*scale*k]}
  var eye=[-s*ct,-c*ct,st];
  var bs=parts.map(function(q){var b=q.b,d=q.d,open=gs[q.g||0];return{q:q,b:[b[0]+d[0]*open,b[1]+d[1]*open,b[2]+d[2]*open,b[3]+d[0]*open,b[4]+d[1]*open,b[5]+d[2]*open]}});
  low=0;sides=[1e9,-1e9];bs.forEach(function(o){var b=o.b;[b[0],b[3]].forEach(function(x){[b[1],b[4]].forEach(function(y){[b[2],b[5]].forEach(function(z){var v=P(x,y,z);low=Math.max(low,v[1]);sides[0]=Math.min(sides[0],v[0]);sides[1]=Math.max(sides[1],v[0])})})})});
  if(measure)return;
  if(paint){var now=[c,s,ct,st,cx,cy,scale].concat(gs).map(function(v){return Math.round(v*2e4)}).join();if(now!==pose){pose=now;drew=true;paint(c,s,ct,st,cx,cy,scale,cw,ch,gs)}return}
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
var S=spring(6),Y=spring(8),want=0,running=false,last=0,stale=true;
Y.x=scrollY/1000;
/* 点按钮或菜单跳转时，不重放一遍拆开合上：先把动画停在当前画面，
   回顶部就直接平稳地收回到首屏的样子；中途自己滚动则接回正常进度 */
var calm=null,held=0,slip=0,H=spring(4.5),calmEnd=0,seen=0;
api.calmJump=function(home){if(still)return;held=nowP();calm=home?'home':'away';seen=scrollY;slip=0;calmEnd=performance.now()+4000;ask()};
/* 回顶部时模型还看得见：页面位置、模型、首屏文字用同一条时间线（e 从 0 到 1），是一个动作。
   首屏固定住时，文字藏在屏幕上面，照页面滚动要到最后才露出来；所以把整个首屏（文字和模型）
   提前往下移，全程匀着走完。shift：比页面本来的位置多移了多少；veil：文字的不透明度 */
var shift=0,veil=1,moved=0;
function natural(y){var t=lift+tuck;return -Math.min(y,t)-Math.max(0,y-t-track)}
function push(v){v=Math.abs(v)<.3?0:Math.round(v*4)/4;if(v!==moved)stage.style.transform=(moved=v)?'translate3d(0,'+v+'px,0)':''}
var ride=null,led=false,from=null;
api.ride=function(e){
  if(ride===null){held=nowP();from={a:Math.atan2(Math.sin(drag.a),Math.cos(drag.a)),b:drag.b};drag.va=drag.vb=0;centering=false;calm=null;H.v=0;from.h=ease(H.x);from.y=natural(scrollY)+shift;from.o=scrollY<lift+tuck?1:shift?veil:0;led=true}
  shift=from.y*(1-e)-natural(scrollY);veil=from.o+(1-from.o)*part(e,.12,.8);
  ride=from.h+(1-from.h)*e;drag.a=from.a*(1-e);drag.b=from.b*(1-e);
  cancelAnimationFrame(tick);running=true;frame(performance.now());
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
  S.x=S.v=want=0;btn.setAttribute('aria-pressed','false');Y.x=Y.v=0;H.x=H.v=0;calm=ride=null;led=false;slip=0;shift=0;veil=1;away=centering=false;seen=scrollY;
  drag.a=drag.b=drag.va=drag.vb=0;cancelAnimationFrame(tick);running=true;last=0;frame(performance.now());
};
function rawP(){return Math.max(0,Math.min(1,(Y.x*1000-lift-tuck)/track))}
function nowP(){return calm?held:Math.max(0,Math.min(1,rawP()+slip))}
function release(){if(!calm)return;slip=held-rawP();calm=null}
['wheel','touchstart'].forEach(function(n){addEventListener(n,release,{passive:true})});
/* 回到顶部时模型自动转回首屏角度 */
var A=spring(6),B=spring(6),centering=false,away=false;
function center(){if(!drag.a&&!drag.b)return;drag.va=drag.vb=0;A.x=Math.atan2(Math.sin(drag.a),Math.cos(drag.a));B.x=drag.b;A.v=B.v=0;centering=true}
function show(el,o,dy){o=Math.round(o*500)/500;dy=Math.round(dy*4)/4;var key=o+'/'+dy;if(el.shown===key)return;el.shown=key;el.style.opacity=o;el.style.transform=dy?'translate3d(0,'+dy+'px,0)':'';el.style.visibility=o<.01?'hidden':'visible'}
function step(now){
  var dt=Math.min(.07,last?(now-last)/1000:.016),busy;
  clearTimeout(rest);
  if(paint&&last&&drew)pace.feed(now-last); /* 只算真的画了模型的帧 */
  drew=false;last=now;
  if(stale){stale=false;size();size();if(!still)collect(tuck-head.offsetHeight)}
  if(still){S.x=want;Y.x=scrollY/1000}else{busy=S.move(want,dt);busy=Y.move(scrollY/1000,dt)||busy;busy=coast(dt)||busy}
  if(ride!==null){Y.x=scrollY/1000;Y.v=0}
  var y=Y.x*1000;
  if(ride!==null)away=false;else if(scrollY>120&&calm!=='home')away=true;else if(away&&(scrollY<40||calm==='home')){away=false;if(!drag.on)center();if(want){want=0;btn.setAttribute('aria-pressed','false')}}
  if(centering){if(drag.on)centering=false;else{var ca=A.move(0,dt),cb=B.move(0,dt);drag.a=A.x;drag.b=B.x;centering=ca||cb;busy=true}}
  if(slip){slip*=Math.exp(-5*dt);if(Math.abs(slip)<.0005)slip=0;busy=true}
  if(ride===null&&(shift||veil<1)){shift*=Math.exp(-7*dt);veil=1-(1-veil)*Math.exp(-7*dt);if(Math.abs(shift)<.3)shift=0;if(veil>.995)veil=1;busy=true} /* 中途被打断：慢慢接回页面本来的位置 */
  if(!still)push(shift);
  if(calm==='home'){busy=true;H.move(1,dt);if(scrollY>seen+4)release();else if(H.x>.97&&y<2){calm=null;H.x=H.v=0}}
  else{busy=H.move(0,dt)||busy;if(calm){busy=true;if(y>hero.offsetHeight||now>calmEnd)release();if(y>hero.offsetHeight)slip=0}}
  if(calm&&now>calmEnd)release();
  seen=scrollY;
  var p=still?0:ride!==null?held:nowP(),h=ride!==null?ride:ease(H.x);
  if(y<hero.offsetHeight){
    if(p>.6&&want){want=0;btn.setAttribute('aria-pressed','false')}
    var q=poseAt(p),gs=q.gs.map(function(v){return Math.max(v,S.x)});
    gs=gs.map(function(v){return v*(1-h)});
    if(busy||drag.on||ride!==null)fine=false;
    shot=[gs,q.turn*(1-h),q.big*(1-h),q.end];fit();render.apply(null,shot);
    if(!still){
      var out=part(p,0,.13)*(ride!==null?1-part(h,.12,.8):1-part(h,.35,1)),cut=1-part(h,0,.4);
      if(!narrow.matches)show(intro,1-out,-out*70);else show(intro,veil,0);
      show(pic,narrow.matches&&ride!==null?Math.max(1-part(p,0,.13),part(h,.62,1)):1-out,0);
      [[.16,.23,.31,.36],[.36,.42,.48,.53],[.53,.59,.67,.72],[.78,.87,2,3]].forEach(function(c,i){
        var a=part(p,c[0],c[1]),b=part(p,c[2],c[3]);show(caps[i],a*(1-b)*cut,(1-a)*56-b*56);
      });
      show(note,part(p,.14,.22)*cut,0);
    }
  }
  if(!still)flow(y);
  if(led){running=false;return}
  if(busy&&!hold)next();else{running=false;last=0;if(paint&&!fine&&y<hero.offsetHeight&&!hold)rest=setTimeout(polish,900)}
}
/* 所有要画的地方都从 frame 进，出错只在这里处理 */
var frame=safe(step);
var tick=0;
function next(){tick=requestAnimationFrame(frame)}
/* 快速滚回顶部的途中模型看不见，先不画，省下时间让滚动顺滑 */
var hold=false;api.hold=function(on){hold=on;if(!on){if(giving)flat2d();ask()}};
function ask(){if(!dead&&!hold&&!led&&!running){running=true;next()}}
/* 切换深浅色时，灯光环境也跟着换，当场重画 */
function redraw(){pose='';if(paint&&!dead&&!hold&&!led){cancelAnimationFrame(tick);running=true;last=0;frame(performance.now())}}
if(paint)new MutationObserver(redraw).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
/* 显卡画面丢了找不回来，或怎么都太慢：换一块新画布，余下时间用平面画法。
   跳转途中旧画布正在淡入淡出，等它结束再换 */
var giving=false;
function flat2d(){
  giving=true;if(hold||!paint||dead)return;
  var old=cv,quit=paint.quit;paint=null;clearTimeout(rest);cv=old.cloneNode();cv.classList.remove('held');drag.on=false;
  var focus=document.activeElement===old;old.replaceWith(cv);if(focus)cv.focus({preventScroll:true});quit();
  ctx=cv.getContext('2d');if(!ctx)return die();
  wire();stale=true;ask();
}
/* 另一种颜色用的环境贴图：空闲时一小步一小步做好，在动就让开 */
function spare(){if(paint&&!dead&&(running||hold||led||paint.spare()))setTimeout(idle,running||hold||led?600:60)}
function idle(){window.requestIdleCallback?requestIdleCallback(spare,{timeout:2000}):spare()}
if(paint)setTimeout(idle,1500);
function resize(){stale=true;ask()}
/* 手机滚动时地址栏会伸缩，窗口高度跟着变一点；宽度没变就不用重新量 */
var ww=innerWidth,wh=innerHeight;
addEventListener('resize',function(){if(innerWidth===ww&&Math.abs(innerHeight-wh)<140&&matchMedia('(pointer:coarse)').matches)return;ww=innerWidth;wh=innerHeight;resize()});addEventListener('scroll',ask,{passive:true});
/* 切换语言、字体加载完，高度会变，重新量一次 */
if(window.ResizeObserver)new ResizeObserver(resize).observe(document.querySelector('main'));
var px,py,pt;
function drop(e){
  if(!drag.on)return;drag.on=false;cv.classList.remove('held');
  if(still||e.type!=='pointerup'||e.timeStamp-pt>80)drag.va=drag.vb=0; /* 停住再松手就不滑 */
  drag.va=Math.max(-7,Math.min(7,drag.va));drag.vb=Math.max(-4,Math.min(4,drag.vb));ask();
}
function wire(){
  cv.addEventListener('redraw',redraw);cv.addEventListener('gaveup',safe(flat2d));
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
  cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);
  cv.addEventListener('keydown',function(e){
    var m={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];
    if(m){e.preventDefault();drag.a+=m[0];drag.b+=m[1];keep();ask()}
  });
}
wire();
btn.onclick=function(){if(dead)return;want=want?0:1;btn.setAttribute('aria-pressed',String(!!want));ask()};
resize();pace.listen();
/* hold(on) 暂停画模型；flowTo(y) 内容跟上位置；ride(e)/rideStop() 模型随回顶收拢；snapHome() 直接回首屏；modelBottom() 模型最低点；calmJump(home) 旧浏览器用 */
Object.keys(api).forEach(function(k){api[k]=safe(api[k])});
bd.stage=dead?null:api;
