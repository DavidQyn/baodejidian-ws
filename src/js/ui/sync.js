/* 顶栏高度、“回到顶部”显隐：滚动时统一量一次、写一次 */
import {root,byId} from './dom.js';
var side=byId('side'),dock=byId('dock'),toTop=byId('totop'),queued=false;
var was={};
export function topSync(){
  queued=false;
  /* 先读后写，而且只在变化时写，滚动时不逼浏览器反复排版 */
  var under=document.querySelector('.pf-v6-c-masthead').getBoundingClientRect().bottom+'px',up=scrollY<600||root.scrollHeight<innerHeight*2,
    beside=dock.offsetWidth&&!dock.classList.contains('away')?-(dock.offsetWidth+8)+'px':'0px';
  if(under!==was.under)side.style.setProperty('--under',was.under=under);
  if(up!==was.up)toTop.classList.toggle('away',was.up=up);
  if(beside!==was.beside)toTop.style.setProperty('--beside',was.beside=beside);
}
addEventListener('scroll',function(){if(!queued){queued=true;requestAnimationFrame(topSync)}},{passive:true});
addEventListener('resize',topSync);
