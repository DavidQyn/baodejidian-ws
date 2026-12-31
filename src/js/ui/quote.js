import {byId,root} from './dom.js';
/* 报价弹窗：点“报价”时才加载 quote/，首页不变慢。没有弹窗功能、按住 Ctrl 等键、嵌在预览里时，照普通链接打开。
   深浅色和语言由报价工具自己读 localStorage 的 theme、lang；它只会发一种消息：baode-quote:close */
var box=byId('quote'),frame=null,late=0;
function load(href){
  var out=byId('quote-out');box.classList.add('loading');out.hidden=true;
  clearTimeout(late);late=setTimeout(function(){out.hidden=false},8000); /* 太久没打开：给一个直接打开的链接 */
  frame=document.createElement('iframe');frame.title=byId('quote-t').innerText;frame.src=href+'?embed=1';
  frame.onload=function(){clearTimeout(late);box.classList.remove('loading')};
  byId('quote-in').appendChild(frame);
}
function shut(){box.close()}
if(box&&box.showModal){
  addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href$="quote/"]');
    if(!a||a.id==='quote-out'||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!/^http/.test(location.protocol))return;
    e.preventDefault();if(frame&&box.classList.contains('loading')){frame.remove();frame=null}
    if(!frame)load(a.getAttribute('href'));
    root.style.setProperty('--quote-gap',innerWidth-root.clientWidth+'px');root.classList.add('quote-on');box.showModal();
  });
  byId('quote-x').onclick=shut;
  box.onclick=function(e){if(e.target===box)shut()};
  box.addEventListener('close',function(){root.classList.remove('quote-on')});
  addEventListener('message',function(e){if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data&&e.data.type==='baode-quote:close')shut()});
}
