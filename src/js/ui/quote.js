import {byId,reduced} from './dom.js';
import {show,hide,wire} from './box.js';
/* 报价弹窗：点“报价”时才加载 quote/，首页不变慢。没有弹窗功能、按住 Ctrl 等键、嵌在预览里时，照普通链接打开。
   深浅色和语言由报价工具自己读 localStorage 的 theme、lang；它只会发一种消息：baode-quote:close */
var box=byId('quote'),frame=null,late=0,soon=0,warm=false;
function link(e){return e.target.closest&&e.target.closest('a[href$="quote/"]')}
/* 工具有点大，放进来的一瞬间会卡住画面：等弹窗滑到位再放；手指一碰到按钮就先开始下载，不多等 */
function load(href){
  var out=byId('quote-out');box.classList.add('loading');out.hidden=true;
  clearTimeout(late);late=setTimeout(function(){out.hidden=false},8000); /* 太久没打开：给一个直接打开的链接 */
  frame=document.createElement('iframe');frame.title=byId('quote-t').innerText;frame.src=href+'?embed=1';
  frame.onload=function(){clearTimeout(late);box.classList.remove('loading')};
  soon=setTimeout(function(){byId('quote-in').appendChild(frame)},reduced.matches?0:520);
}
if(box&&box.showModal){
  addEventListener('click',function(e){
    var a=link(e);
    if(!a||a.id==='quote-out'||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!/^http/.test(location.protocol))return;
    e.preventDefault();if(frame&&box.classList.contains('loading')){clearTimeout(soon);frame.remove();frame=null}
    if(!frame)load(a.getAttribute('href'));
    show(box,true);
  });
  addEventListener('pointerdown',function(e){var a=link(e);if(a&&!warm&&/^http/.test(location.protocol)){warm=true;fetch(a.getAttribute('href')+'?embed=1').catch(function(){})}},{passive:true});
  wire(box,byId('quote-x'));
  addEventListener('message',function(e){if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data&&e.data.type==='baode-quote:close')hide(box)});
}
