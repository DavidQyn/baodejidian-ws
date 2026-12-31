import {root,model} from './dom.js';
import {topSync} from './sync.js';
import {dockOpen} from './dock.js';
import {sideOpen} from './side.js';
import {travel,stopTravel,soft} from './jump.js';
var rising=false;
/* 回到顶部。模型还在画面里：平滑滚回去。模型已经看不到：页面照常往上滚，
   文字边滚边淡出；快到顶时，首屏的标题、文字、按钮、模型从上往下依次渐入 */
export function goTop(){
  if(rising)return;stopTravel();
  var all=function(s){return [].slice.call(document.querySelectorAll(s))},bar=document.querySelector('.pf-v6-c-masthead'),
    seen=(model('modelBottom')||0)-bar.getBoundingClientRect().bottom; /* 模型最低的角离顶栏还有多远 */
  if(!bd.stage||!bar.animate||matchMedia('(prefers-reduced-motion:reduce)').matches){model('calmJump',true);scrollTo(0,0);return}
  if(seen>0){dockOpen(false);sideOpen(false,true);travel(0,Math.max(900,Math.min(1500,900+scrollY*.4)),function(e){model('ride',e)},function(ok){if(ok){model('snapHome');topSync()}else model('rideStop')},soft);return}
  rising=true;dockOpen(false);sideOpen(false,true);model('hold',true);
  var from=scrollY,time=Math.min(1050,700+from*.08),t0=0,shown=false,stop=false;
  var outs=all('main>section:not(#hero)>.wrap,.facts>.wrap,.foot>.wrap,.stage .intro,.stage .pic,.stage .caps').map(function(el){
    return el.animate({opacity:[getComputedStyle(el).opacity,0]},{duration:420,easing:'cubic-bezier(.4,0,.6,1)',fill:'both'})});
  /* 模型此刻看不到，但往上滚的途中可能露出一角：马上藏起来，直到首屏渐入时才出现 */
  outs.push(document.getElementById('frame').animate({opacity:[0,0]},{duration:1,fill:'both'}));
  var pills=all('#totop,#dock').map(function(el){return el.animate({opacity:[getComputedStyle(el).opacity,0]},{duration:200,fill:'both'})});
  /* 电脑上首屏早就固定在原位，可以提前出现，不留空白；手机上等顶栏快到位 */
  var near=matchMedia('(max-width:767px)').matches?400:innerHeight*1.2;
  function reveal(){
    shown=true;model('snapHome');
    ['.hero .kicker','.hero h1','.hero .lead','.hero .acts','#frame','.pic .hint','#open'].forEach(function(s,i){
      var el=document.querySelector(s);
      el.animate({opacity:[0,1]},{duration:480,delay:i*85,easing:'cubic-bezier(.4,0,.2,1)',fill:'backwards'});
      el.animate({translate:['0 -40px','0 0']},{duration:850,delay:i*85,easing:'cubic-bezier(.3,0,.1,1)',fill:'backwards'});
    });
    outs.forEach(function(a){a.cancel()});
  }
  function end(){
    stop=true;['wheel','touchstart'].forEach(function(n){removeEventListener(n,end)});
    model('hold',false);if(!shown)outs.forEach(function(a){ /* 中途被打断：从现在的深浅淡回来，不一下子跳出来 */
      var el=a.effect.target,o=getComputedStyle(el).opacity;a.cancel();el.animate({opacity:[o,getComputedStyle(el).opacity]},{duration:320,easing:'cubic-bezier(.3,0,.2,1)'})});topSync();pills.forEach(function(a){a.cancel()});rising=false;
  }
  ['wheel','touchstart'].forEach(function(n){addEventListener(n,end,{passive:true})});
  requestAnimationFrame(function move(now){
    if(stop)return;t0=t0||now;
    var t=Math.min(1,(now-t0)/time),y=from*(1-t*t*t*(t*(t*6-15)+10));
    scrollTo({top:y,left:0,behavior:'instant'});
    if(!shown&&y<near)reveal();
    if(t<1)requestAnimationFrame(move);else end();
  });
}
