import {dockOpen} from './dock.js';
import {topSync} from './sync.js';
var dock=document.getElementById('dock');
/* 导航：滚到哪一段，下划线就移到哪一项 */
if('IntersectionObserver' in window){
  var links=[].slice.call(document.querySelectorAll('.menu a[href^="#"],#side a[href^="#"]')),seen=new IntersectionObserver(function(list){
    list.forEach(function(x){links.forEach(function(a){if(a.hash==='#'+x.target.id){a.classList.toggle('pf-m-current',x.isIntersecting);x.isIntersecting?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}})});
  },{rootMargin:'-45% 0px -54% 0px'});
  /* 右下角药丸：首屏和联系栏里已经有按钮，看到它们时先收起 */
  var near=new Set(),watch=new IntersectionObserver(function(list){
    list.forEach(function(x){x.isIntersecting?near.add(x.target):near.delete(x.target)});
    if(near.size)dockOpen(false);dock.classList.toggle('away',near.size>0);topSync();
  },{rootMargin:'-72px 0px 0px'});
  document.querySelectorAll('.hero .acts,#contact .acts').forEach(function(x){watch.observe(x)});
  links.forEach(function(a){seen.observe(document.querySelector(a.hash))});
}
