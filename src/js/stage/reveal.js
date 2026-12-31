/* 各段内容跟着滚动升起。collect 在尺寸变化后重新量，flow 每帧调用 */
import {root,pageTop} from '../ui/dom.js';
import {ease} from './motion.js';
var items=[],touch=matchMedia('(hover:none) and (pointer:coarse)'),line=null;
function clamp(t){return t<0?0:t>1?1:t}
/* 滚到 y 时的样子：[不透明度, 往下偏多少] */
function look(q,y){
  var raw=clamp((y-q.from)/q.far);
  /* 概况栏：线条、底色、文字当成一整块，进来渐入，滚到顶栏下面时渐出 */
  if(q.strip)return [ease(raw)*ease((q.gone-y)/q.fade),(1-ease(raw))*40];
  var e=raw===1?1:ease(.18+raw*.82);return [e,q.row?0:(1-e)*72]; /* 表格行只淡入，不动位置，免得压到横线 */
}
/* 手机：把整条曲线交给浏览器，直接绑在页面滚动上，和手指同步，脚本忙时也不抖。
   旧浏览器没有这个功能就返回空，照旧由 flow 每帧算 */
function bind(q,end){
  try{
    line=line||new ScrollTimeline({source:root,axis:'block'});
    var from=Math.max(0,q.from),to=q.strip?q.gone:q.from+q.far,n=q.strip?48:16,steps=[],at=function(y){return Math.max(0,Math.min(1,y/end))};if(to<=from)return null;
    for(var i=0;i<=n;i++){var y=i<n?from+(to-from)*i/n:to,v=look(q,y);steps.push({offset:at(y),opacity:v[0],transform:'translate3d(0,'+v[1]+'px,0)'})}
    /* 前后各补一个点，停在起点和终点的样子 */
    if(steps[0].offset>0)steps.unshift(Object.assign({},steps[0],{offset:0}));
    if(steps[steps.length-1].offset<1)steps.push(Object.assign({},steps[steps.length-1],{offset:1}));
    var a=q.el.animate(steps,{timeline:line,fill:'both'});
    if(a.timeline===line)return a;
    a.cancel();
  }catch(e){}
  return null;
}
/* 各段内容：进入屏幕时跟着滚动升起来；同一排的依次慢一点 */
export function collect(offset){
  var vh=innerHeight,end=root.scrollHeight-vh,native=touch.matches&&!!window.ScrollTimeline;
  items.forEach(function(q){if(q.anim)q.anim.cancel()});items=[];
  document.querySelectorAll('.facts,.row .side,.case>div,.row tr,.row ol>li,.band .duo>*').forEach(function(el){
    var row=el.matches('tr'),k=row?0:[].indexOf.call(el.parentNode.children,el),top=pageTop(el),t=top-vh*(1-.04*k),far=Math.min(vh*.38,420);
    if(t+far>end)t=end-far; /* 页面最底部也要能走完 */
    var q={el:el,from:t,far:far,plan:el.querySelector('.plan'),was:'',row:row,strip:el.matches('.facts'),gone:top+el.offsetHeight+offset,fade:el.offsetHeight*1.1};
    q.anim=native?bind(q,end):null;if(q.anim)el.style.opacity=el.style.transform=el.style.willChange='';
    items.push(q);
  });
}
export function flow(y){
  items.forEach(function(q){
    if(!q.anim){
      var v=look(q,y),key=v.join();
      if(key!==q.was){q.was=key;var s=q.el.style;
        s.opacity=v[0]===1?'':v[0];s.transform=v[1]?'translate3d(0,'+v[1]+'px,0)':'';
        s.willChange=v[0]>0&&v[0]<1?'opacity,transform':''} /* 只在动的时候单独成层 */
    }
    if(q.plan){var d=Math.round((1-ease((y-q.from)/q.far))*60)/60;if(d!==q.draw)q.plan.style.setProperty('--draw',q.draw=d)}
  });
}
