import {byId} from './dom.js';
import {show,hide,wire} from './box.js';
import {goTop} from './gotop.js';
/* “关于本站”弹窗。旧浏览器没有弹窗功能时，收起入口 */
var box=byId('about'),open=byId('about-open');
if(box&&box.showModal){open.onclick=function(){show(box,true)};wire(box,byId('about-x'));
  /* 点公司标志：关掉弹窗，回到首页顶部 */
  byId('about-home').onclick=function(e){
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();box.addEventListener('close',function(){goTop()},{once:true});hide(box);
  }}
else if(open)open.hidden=true;
