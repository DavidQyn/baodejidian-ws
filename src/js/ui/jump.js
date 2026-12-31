/* 平滑滚动。stopTravel 给别的模块用来打断 */
import {root,pageTop,model} from './dom.js';
var halt=null;
export function stopTravel(){if(halt)halt()}
/* 滚动曲线：和苹果系统动画一样两头慢、中间匀，最快时不到平均速度的 1.8 倍，不会突然冲出去 */
function curve(t){
  var x1=.36,x2=.5,lo=0,hi=1,u=t;for(var i=0;i<18;i++){var x=3*u*(1-u)*(1-u)*x1+3*u*u*(1-u)*x2+u*u*u;x<t?lo=u:hi=u;u=(lo+hi)/2}
  return u*u*(3-2*u);
}
/* 起步和收尾更慢、中间更快，加速度也连续：回到顶部时用 */
export function soft(t){return t*t*t*(t*(t*6-15)+10)}
/* 用一条时间线滚到 to，每帧调用 each(进度, 位置)。滚轮、触摸或按键会马上停下 */
export function travel(to,time,each,done,shape){
  if(halt)halt();
  var from=scrollY,t0=0,id=0,over=false;
  function end(ok){if(over)return;over=true;halt=null;cancelAnimationFrame(id);['wheel','touchstart','keydown'].forEach(function(n){removeEventListener(n,stop)});done(ok)}
  function stop(){end(false)}
  halt=stop;['wheel','touchstart','keydown'].forEach(function(n){addEventListener(n,stop,{passive:true})});
  id=requestAnimationFrame(function move(now){
    if(over)return;t0=t0||now;var t=Math.min(1,(now-t0)/time),e=t<1?(shape||curve)(t):1,y=from+(to-from)*e;
    scrollTo({top:y,left:0,behavior:'instant'});each(e,y);
    if(t<1)id=requestAnimationFrame(move);else end(true);
  });
}
/* 跳到某一段。远的话，路上的文字先淡出、快到时再淡入：屏幕刷新慢也不会看到一格一格的跳 */
export function glide(el,middle){
  if(!bd.stage||!el.animate||matchMedia('(prefers-reduced-motion:reduce)').matches){el.scrollIntoView({block:middle?'center':'start'});return}
  if(halt)halt();
  var vh=innerHeight,to=Math.max(0,Math.min(root.scrollHeight-vh,middle?pageTop(el)-(vh-el.offsetHeight)/2:pageTop(el)-88)),far=Math.abs(to-scrollY),long=far>vh*1.2,outs=[],back=false;
  function text(){return [].slice.call(document.querySelectorAll('main>section:not(#hero)>.wrap,.facts>.wrap,.foot>.wrap,.stage .intro,.stage .pic,.stage .caps,#frame'))}
  model('hold',true);
  if(long)outs=text().map(function(x){return x.animate({opacity:[getComputedStyle(x).opacity,0]},{duration:240,easing:'cubic-bezier(.4,0,.6,1)',fill:'both'})});
  function reveal(){if(back)return;back=true;if(!long)return;var list=outs.map(function(a){return [a.effect.target,getComputedStyle(a.effect.target).opacity]});outs.forEach(function(a){a.cancel()});
    list.forEach(function(p){var full=getComputedStyle(p[0]).opacity;if(p[1]!==full)p[0].animate({opacity:[p[1],full]},{duration:420,easing:'cubic-bezier(.3,0,.2,1)'})})}
  travel(to,Math.max(560,Math.min(1150,520+far*.26)),function(e,y){
    if(!long||back)model('flowTo',y);
    if(!back&&Math.abs(to-y)<vh*.45){model('flowTo',y);reveal()}
  },function(){model('flowTo',scrollY);reveal();model('hold',false)});
}
