import {root,say as word} from './dom.js';
import {copied,copy_by_hand} from '../../../.gen/ui.json';
/* 点微信号就复制，按钮短暂显示“已复制” */
document.querySelectorAll('[data-copy]').forEach(function(b){
  var say=b.querySelector('.wx-do'),old=say.innerHTML,timer;
  function done(ok){clearTimeout(timer);say.textContent=word(ok?copied:copy_by_hand);timer=setTimeout(function(){say.innerHTML=old},2000)}
  function byHand(){var i=document.createElement('textarea'),ok=false;i.value=b.dataset.copy;i.setAttribute('readonly','');i.style.cssText='position:fixed;top:0;opacity:0';document.body.append(i);i.select();try{ok=document.execCommand('copy')}catch(e){}i.remove();b.focus({preventScroll:true});done(ok)}
  b.onclick=b.previousElementSibling.onclick=function(){if(navigator.clipboard&&isSecureContext)navigator.clipboard.writeText(b.dataset.copy).then(function(){done(true)},byHand);else byHand()};
});
document.querySelectorAll('[data-press]').forEach(function(b){b.onclick=function(e){e.stopPropagation();document.getElementById(b.dataset.press).click()}});document.getElementById('year').textContent=Math.max(2026,new Date().getFullYear());
