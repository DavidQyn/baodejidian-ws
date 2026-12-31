/* 语言和深浅色：按钮、提示文字、语言弹窗 */
import {root,reduced,say} from './dom.js';
import {show,hide,wire} from './box.js';
import {pick_language,to_light,to_dark,menu,search,search_close} from '../../../.gen/ui.json';
var langBtn=document.getElementById('lang'),themeBtn=document.getElementById('theme');
/* 按钮的说明文字，跟着语言和深浅色变。语言按钮上本来就有字，读屏直接读那个字，不另设 aria-label */
function label(){
  var dark=root.classList.contains('pf-v6-theme-dark');
  langBtn.title=say(pick_language);
  themeBtn.title=say(dark?to_light:to_dark);
  themeBtn.setAttribute('aria-label',themeBtn.title);
  document.getElementById('side-btn').setAttribute('aria-label',say(menu));
  var tip=say(search),box=document.getElementById('find-in');box.placeholder=tip;box.setAttribute('aria-label',tip);document.getElementById('find-open').setAttribute('aria-label',tip);document.getElementById('find-x').setAttribute('aria-label',say(search_close));
};
bd.onChange=label;label();
/* 换语言、换深浅色时，整页从旧画面淡到新画面；不支持的浏览器或要求减少动画的访客直接切换 */
function smooth(change){
  if(!document.startViewTransition||reduced.matches)return change();
  root.classList.add('swapping');
  var v=document.startViewTransition(change),end=function(){root.classList.remove('swapping')};
  v.ready.catch(function(){});v.finished.then(end,end);
}
/* 语言弹窗：点地球仪打开；浏览器既不是中文也不是英文时，第一次来会自动弹出询问 */
var ask=document.getElementById('ask');
function openAsk(){
  if(!ask.showModal){smooth(function(){remember(root.lang==='en'?'zh-CN':'en')});return} /* 没有弹窗功能的旧浏览器：直接换成另一种语言 */
  ask.querySelectorAll('[data-lang]').forEach(function(b){var on=b.dataset.lang===root.lang;b.setAttribute('aria-checked',String(on));b.classList.toggle('pf-m-selected',on)});
  show(ask);ask.querySelector('[aria-checked=true]').focus();
}
/* 中英文分开网址时：记住选择，再去另一种语言的同一页 */
function goLang(l){try{localStorage.setItem('lang',l)}catch(e){}location.href=langBtn.dataset.other+location.hash}
function remember(l){if(SPLIT&&l!==root.lang)return goLang(l);bd.setLang(l);try{localStorage.setItem('lang',l)}catch(e){}}
langBtn.onclick=openAsk;
wire(ask,document.getElementById('ask-x'));
ask.addEventListener('click',function(e){var b=e.target.closest('[data-lang]');if(b)smooth(function(){remember(b.dataset.lang);ask.close()})});
ask.addEventListener('close',function(){if(!SPLIT)remember(root.lang)});
(function(){var had=null;try{had=localStorage.getItem('lang')}catch(e){}if(ask.showModal&&!SPLIT&&!had&&!/^(zh|en)/i.test(navigator.language||'zh'))openAsk()})();
themeBtn.onclick=function(){smooth(bd.flipTheme)};
