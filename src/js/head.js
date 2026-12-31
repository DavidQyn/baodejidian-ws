import {title} from '../../.gen/ui.json';
/* 页面最前面先跑的一小段，避免闪白、闪错语言。唯一的全局对象 bd 在这里建立：
   bd.setLang(l) bd.flipTheme() 本文件提供；bd.onChange 由 ui/labels.js 填；bd.stage 由 stage/index.js 填，没有动画的页面为空 */
window.bd={onChange:null,stage:null};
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
