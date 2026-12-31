/* 各段内容跟着滚动升起。collect 在尺寸变化后重新量，flow 每帧调用 */
import {pageTop} from '../ui/dom.js';
import {ease} from './motion.js';
var items=[];
/* 各段内容：进入屏幕时跟着滚动升起来；同一排的依次慢一点 */
export function collect(offset){
  var vhh=innerHeight,end=document.documentElement.scrollHeight-vhh;
  items=[];
  document.querySelectorAll('.facts,.row .side,.case>div,.row tr,.row ol>li,.band .duo>*').forEach(function(el){
    var k=el.matches('tr')?0:[].indexOf.call(el.parentNode.children,el),t=pageTop(el)-vhh*(1-.04*k),far=Math.min(vhh*.38,420);
    if(t+far>end)t=end-far; /* 页面最底部也要能走完 */
    items.push({el:el,from:t,far:far,plan:el.querySelector('.plan'),was:-1,strip:el.matches('.facts'),bottom:pageTop(el)+el.offsetHeight+offset});
  });
}
export function flow(y){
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
