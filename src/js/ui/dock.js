
/* 右下角药丸：点开菜单，选电话或邮件；点别处或按 Esc 收起 */
var dock=document.getElementById('dock'),dockBtn=document.getElementById('dock-btn'),dockMenu=document.getElementById('dock-menu');
export function dockOpen(on){dockMenu.hidden=!on;dockBtn.setAttribute('aria-expanded',String(on))}
dockBtn.onclick=function(){dockOpen(dockMenu.hidden)};
dockMenu.onclick=function(e){if(e.target.closest('a'))dockOpen(false)};
document.addEventListener('click',function(e){if(!dock.contains(e.target))dockOpen(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!dockMenu.hidden){dockOpen(false);dockBtn.focus({preventScroll:true})}});
