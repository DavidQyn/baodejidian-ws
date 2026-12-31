import {byId} from './dom.js';
import {show,wire} from './box.js';
/* “关于本站”弹窗。旧浏览器没有弹窗功能时，收起入口 */
var box=byId('about'),open=byId('about-open');
if(box&&box.showModal){open.onclick=function(){show(box,true)};wire(box,byId('about-x'))}
else if(open)open.hidden=true;
