import {byId,root} from './dom.js';
/* “关于本站”弹窗。旧浏览器没有弹窗功能时，收起入口 */
var box=byId('about'),open=byId('about-open');
if(box&&box.showModal){
  open.onclick=function(){root.style.setProperty('--quote-gap',innerWidth-root.clientWidth+'px');root.classList.add('quote-on');box.showModal()};
  byId('about-x').onclick=function(){box.close()};
  box.onclick=function(e){if(e.target===box)box.close()};
  box.addEventListener('close',function(){root.classList.remove('quote-on')});
}else if(open)open.hidden=true;
