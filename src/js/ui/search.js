import {root,say} from './dom.js';
import {no_match} from '../../../.gen/ui.json';
import {sideOpen} from './side.js';
import {dockOpen} from './dock.js';
import {glide} from './jump.js';
/* 搜索：只在本页里找，中英文都能搜，输入的内容不会发到别处 */
var find=document.getElementById('find'),findBox=document.getElementById('find-box'),findIn=document.getElementById('find-in'),findOpen=document.getElementById('find-open'),findOut=document.getElementById('find-out'),findList=document.getElementById('find-list'),index=null,hits=[],active=-1;
function words(el,l){
  if(!el)return '';
  var c=el.cloneNode(true);c.querySelectorAll('mark,svg,[lang]:not([lang="'+l+'"])').forEach(function(x){x.remove()});
  return c.textContent.replace(/\s+/g,' ').trim();
}
function buildIndex(){
  index=[];
  document.querySelectorAll('main section[id]').forEach(function(s){
    function add(at,title,text){
      var one={at:at};['zh-CN','en'].forEach(function(l){one[l]={title:words(title,l),text:words(text,l),page:words(s.querySelector('h2'),l)}});
      one.all=['zh-CN','en'].map(function(l){return one[l].title+' '+one[l].text}).join(' ').toLowerCase();one.all+=' '+one.all.replace(/\s/g,'');
      index.push(one);
    }
    add(s,s.querySelector('h2'),s.querySelector('h2+p'));
    s.querySelectorAll('.case').forEach(function(x){add(x,x.querySelector('h3'),x.querySelector('h3+p'))});
    s.querySelectorAll('tr').forEach(function(x){add(x,x.cells[0],x.cells[1])});
    s.querySelectorAll('ol>li').forEach(function(x){add(x,x.querySelector('[class$=step-title]'),x.querySelector('[class$=step-description]'))});
    s.querySelectorAll('dl>div').forEach(function(x){add(x,x.querySelector('dt'),x.querySelector('dd'))});
  });
}
function marked(cls,text,keys){
  var el=document.createElement('span'),low=text.toLowerCase(),i=0;el.className=cls;
  while(i<text.length){
    var at=-1,len=0;keys.forEach(function(k){var p=low.indexOf(k,i);if(p>=0&&(at<0||p<at)){at=p;len=k.length}});
    if(at<0)break;
    el.append(text.slice(i,at));var k=document.createElement('b');k.textContent=text.slice(at,at+len);el.append(k);i=at+len;
  }
  el.append(text.slice(i));return el;
}
function pick(n){
  active=n;hits.forEach(function(h,i){h.row.classList.toggle('on',i===n);h.row.setAttribute('aria-selected',String(i===n))});
  if(n>=0){findIn.setAttribute('aria-activedescendant','hit-'+n);hits[n].row.scrollIntoView({block:'nearest'})}else findIn.removeAttribute('aria-activedescendant');
}
function search(){
  var q=findIn.value.trim().toLowerCase(),keys=q.split(/\s+/).filter(Boolean),l=root.lang==='en'?'en':'zh-CN';
  if(q)findList.textContent='';hits=[];active=-1;findIn.removeAttribute('aria-activedescendant');
  if(q){
    if(!index)buildIndex();
    var tight=q.replace(/\s/g,'');
    var got=index.filter(function(x){return keys.every(function(k){return x.all.indexOf(k)>=0})||x.all.indexOf(tight)>=0});
    var none=!got.length;if(none)got=index.filter(function(x){return x.at.id==='contact'});
    if(none){var no=document.createElement('li');no.className='pf-v6-c-menu__item-description no-hit';no.setAttribute('role','presentation');no.textContent=say(no_match);findList.append(no)}
    got.slice(0,8).forEach(function(x,i){
      var li=document.createElement('li'),a=document.createElement('button'),main=document.createElement('span'),d=x[l];
      li.className='pf-v6-c-menu__list-item';li.setAttribute('role','none');a.type='button';a.className='pf-v6-c-menu__item';a.id='hit-'+i;a.tabIndex=-1;a.setAttribute('role','option');main.className='pf-v6-c-menu__item-main';
      var box=document.createElement('span');box.className='pf-v6-c-menu__item-text';box.append(marked('hit-t',d.title,keys));
      var sub=[d.page!==d.title?d.page:'',d.text].filter(Boolean).join(' · ');main.append(box);if(sub)main=[main,marked('pf-v6-c-menu__item-description',sub,keys)];else main=[main];
      a.append.apply(a,main);li.append(a);findList.append(li);a.onclick=function(){go(x.at)};hits.push({row:a,at:x.at});
    });
  }
  findOut.hidden=!q;findIn.setAttribute('aria-expanded',String(!!q));
}
function findShow(on,back){
  findBox.classList.toggle('pf-m-expanded',on);findOpen.setAttribute('aria-expanded',String(on));
  if(on){sideOpen(false);dockOpen(false);findIn.focus({preventScroll:true})}else{findIn.value='';search();findIn.blur();if(back)setTimeout(function(){findOpen.focus({preventScroll:true})},260)}
}
function go(el){
  findShow(false);glide(el,!el.matches('section'));
  el.classList.remove('found');void el.offsetWidth;el.classList.add('found');
}
findOpen.onclick=function(){findShow(true)};
document.getElementById('find-x').onclick=function(){findShow(false,true)};
findIn.oninput=search;
findIn.onkeydown=function(e){
  if(e.isComposing)return;
  if(e.key==='Escape'){e.stopPropagation();findShow(false,true)}
  else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&hits.length){e.preventDefault();pick((active+(e.key==='ArrowDown'?1:active<0?0:-1)+hits.length)%hits.length)}
  else if(e.key==='Enter'&&hits.length)go(hits[Math.max(active,0)].at);
};
document.addEventListener('click',function(e){if(!find.contains(e.target)&&findBox.classList.contains('pf-m-expanded'))findShow(false)});
