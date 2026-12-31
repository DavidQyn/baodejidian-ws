import {title} from '../../.gen/ui.json';
/* 页面最前面先跑的一小段，避免闪白、闪错语言。唯一的全局对象 bd 在这里建立：
   bd.setLang(l) bd.flipTheme() 本文件提供；bd.onChange 由 ui/labels.js 填；bd.stage 由 stage/index.js 填，没有动画的页面为空 */
window.bd={onChange:null,stage:null,safe:false,later:false};
/* html 上的 js 类表示脚本在工作。pageSafe() 去掉它，页面变成不带动画的静态版，可以重复调用。
   三种情况会调用：stage 自己出错、stage.js 下载失败、下载了但没跑完（bd.check 发现 bd.stage 还是空的）。
   安全策略不允许在标签里写 onerror，所以下载失败在这里统一监听。stage.js 如果要等 load 事件之后才加载，先设 bd.later=true，加载完自己调用 bd.check() */
document.documentElement.classList.add('js');
window.pageSafe=function(){
  if(bd.safe)return;bd.safe=true;bd.stage=null;document.documentElement.classList.remove('js');
  document.querySelectorAll('main *').forEach(function(x){var s=x.style;if(s)['opacity','transform','visibility','will-change','--draw','--lift'].forEach(function(k){s.removeProperty(k)})});
};
bd.check=function(){if(!bd.stage&&document.getElementById('stage'))pageSafe()};
addEventListener('load',function(){if(!bd.later)bd.check()});
addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='SCRIPT'&&/stage\.js/.test(t.src))pageSafe()},true);
/* 语言：先看访客手动选过的，再看浏览器语言。中文浏览器显示中文，其他显示英文 */
/* 深浅色：访客手动选过就用选的，否则跟随系统，系统切换时网页也跟着变 */
/* 识别苹果设备（iPhone、iPad、Mac），用来换成苹果系统字体 */
if(/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent))document.documentElement.classList.add('apple');
(function(){
  var root=document.documentElement,sys=matchMedia('(prefers-color-scheme:dark)'),saved=null;
  try{saved=localStorage.getItem('theme')}catch(e){}
  function show(){root.classList.toggle('pf-v6-theme-dark',saved?saved==='dark':sys.matches);window.bd.onChange&&bd.onChange()}
  bd.flipTheme=function(){
    var next=root.classList.contains('pf-v6-theme-dark')?'light':'dark';
    saved=next===(sys.matches?'dark':'light')?null:next; /* 选回和系统一样时，恢复自动跟随 */
    try{saved?localStorage.setItem('theme',saved):localStorage.removeItem('theme')}catch(e){}
    show();
  };
  if(sys.addEventListener)sys.addEventListener('change',show);
  show();
  /* 打印时用浅色：浏览器默认不印背景，深色模式的白字会印不出来 */
  addEventListener('beforeprint',function(){root.classList.remove('pf-v6-theme-dark')});addEventListener('afterprint',show);
})();
(function(){
  var saved=null;try{saved=localStorage.getItem('lang')}catch(e){}
  var first=(navigator.languages&&navigator.languages[0])||navigator.language||'zh-CN';
  bd.setLang=function(l){
    document.documentElement.lang=l;
    window.bd.onChange&&bd.onChange();
    if(!SPLIT)document.title=title[l==='en'?1:0];
  };
  if(!SPLIT)bd.setLang(saved==='en'||saved==='zh-CN'?saved:(/^zh/i.test(first)?'zh-CN':'en'));
})();
