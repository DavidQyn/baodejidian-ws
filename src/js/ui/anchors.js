/* 页内链接：改地址栏并平滑滚过去 */
import {address} from './dom.js';
import {side} from './side.js';
import {glide} from './jump.js';
import {goTop} from './gotop.js';
document.querySelectorAll('a[href="#top"]').forEach(function(a){a.onclick=function(e){e.preventDefault();address('replaceState',history.state,location.pathname+location.search);goTop()}});
document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a||a.hash.length<2||a.hash==='#top')return;if(!side.contains(a)){e.preventDefault();address('replaceState',history.state,a.hash);glide(document.querySelector(a.hash))}},true);
