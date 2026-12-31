import {root,reduced} from './dom.js';
/* 弹窗的打开和关闭。关闭时先播完离开的动画再真的关上：
   苹果的浏览器一关上就把弹窗放回页面底下，离开的动画会看不到 */
export function show(box,lock){
  box.classList.remove('out');
  if(lock){var gap=innerWidth-root.clientWidth;if(gap)root.style.paddingRight=gap+'px';root.classList.add('quote-on')} /* 补上滚动条的宽度，页面不左右跳 */
  box.showModal();
}
export function hide(box){
  if(!box.open||box.classList.contains('out'))return;
  if(reduced.matches)return box.close();
  box.classList.add('out');
  setTimeout(function(){box.close()},Math.max.apply(null,getComputedStyle(box).transitionDuration.split(',').map(parseFloat))*1000+20);
}
/* 点旁边、按 Esc 也走同一条路 */
export function wire(box,x){
  x.onclick=function(){hide(box)};
  box.addEventListener('click',function(e){if(e.target===box)hide(box)});
  box.addEventListener('cancel',function(e){if(e.target===box){e.preventDefault();hide(box)}});
  box.addEventListener('close',function(){box.classList.remove('out');root.classList.remove('quote-on');root.style.paddingRight=''});
}
