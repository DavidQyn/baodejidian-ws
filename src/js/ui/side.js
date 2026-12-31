import {root,address} from './dom.js';
import {topSync} from './sync.js';
import {dockOpen} from './dock.js';
import {glide} from './jump.js';
/* 侧边菜单（手机和平板）：点左上角按钮滑出；点旁边、按 Esc 或用手机的返回手势收起 */
export var side=document.getElementById('side'),sideBtn=document.getElementById('side-btn'),shade=document.getElementById('side-shade'),narrow=matchMedia('(max-width:991px)'),inHistory=false;
export function sideOpen(on,keep){
  if(on===root.classList.contains('side-on'))return;
  root.classList.toggle('side-on',on);side.classList.toggle('pf-m-expanded',on);sideBtn.classList.toggle('pf-m-collapse',on);sideBtn.setAttribute('aria-expanded',String(on));
  if(on){topSync();dockOpen(false);inHistory=address('pushState',{side:1},'')}
  else if(inHistory){inHistory=false;if(!keep)history.back()}
}
sideBtn.onclick=function(){sideOpen(!root.classList.contains('side-on'))};
shade.onclick=function(){sideOpen(false)};
addEventListener('popstate',function(){sideOpen(false,true)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.classList.contains('side-on')){sideOpen(false);sideBtn.focus({preventScroll:true})}});
narrow.addEventListener&&narrow.addEventListener('change',function(e){if(!e.matches)sideOpen(false)});
side.onclick=function(e){
  var a=e.target.closest('a');if(!a)return;
  if(a.getAttribute('href')[0]==='#'){e.preventDefault();sideOpen(false,true);address('replaceState',null,a.hash);var goal=document.querySelector(a.hash);setTimeout(function(){glide(goal)},140)}else sideOpen(false);
};
