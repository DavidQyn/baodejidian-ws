// 新旧两份网站逐项对比。node tests/compare.mjs 旧目录 新目录 [gl]
import {chrome,serve,wait,PORT} from './browser.mjs';import fs from 'node:fs';
const [,,A,B,gl]=process.argv,sa=await serve(A,PORT+1),sb=await serve(B,PORT+2),b=await chrome();let bad=0;
const both=async f=>{const o=[];for(const p of[PORT+1,PORT+2])o.push(await f(`http://127.0.0.1:${p}/`));return o};
const ok=(n,x,y)=>{const same=JSON.stringify(x)===JSON.stringify(y);if(!same)bad++;console.log(same?'  same':'  DIFF',n,same?JSON.stringify(x).slice(0,110):JSON.stringify([x,y]).slice(0,400))};
const diff=(x,y)=>b.run(`(async()=>{const px=async s=>{const i=new Image;i.src='data:image/png;base64,'+s;await i.decode();const c=new OffscreenCanvas(i.width,i.height).getContext('2d');c.drawImage(i,0,0);return c.getImageData(0,0,i.width,i.height).data};const[a,b]=[await px(${JSON.stringify(x)}),await px(${JSON.stringify(y)})];let n=0,m=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d){n++;m=Math.max(m,d)}}return [n,m]})()`);
/* 等画面不再变化才截图：软件模拟的显卡很慢 */
const still=async()=>{let p=await b.shot(),n=0;for(let i=0;i<10&&n<2;i++){await wait(400);const q=await b.shot();n=q===p?n+1:0;p=q}return p};
try{
 if(gl)await b.c('Page.addScriptToEvaluateOnNewDocument',{source:'window.softGL=true'});
 const spots=gl?[0,.35,.7]:[0,.2,.45,.7,1.02,1.4,9];
 for(const [w,h,scheme] of gl?[[640,480,'light'],[640,480,'dark']]:[[1280,760,'light'],[390,760,'dark']]){
  await b.size(w,h);await b.scheme(scheme);const got=[];
  await both(async u=>{await b.open(u);const l=[];for(const s of spots){await b.run(`scrollTo({top:document.getElementById('hero').offsetHeight*${s},behavior:'instant'})`);await wait(gl?2500:1700);l.push(await still())}if(gl)console.log('  webgl2 in use',await b.run(`!!document.getElementById('frame').getContext('webgl2')`));got.push(l)});
  for(let i=0;i<spots.length;i++){const same=got[0][i]===got[1][i],d=same?[0,0]:await diff(got[0][i],got[1][i]);if(d[0])bad++;console.log(d[0]?'  DIFF':'  same',`${w} ${scheme} scroll ${spots[i]}`,'pixels',d[0],'max',d[1]);if(d[0])for(const k of[0,1])fs.writeFileSync(`/tmp/diff_${w}_${i}_${k}.png`,Buffer.from(got[k][i],'base64'))}
 }
 if(!gl){
 const q=s=>`document.querySelector(${JSON.stringify(s)})`,click=s=>b.run(q(s)+'.click()');
 for(const [w,h] of[[1280,760],[390,760]]){await b.size(w,h);await b.scheme('light');console.log(w);
  const r=await both(async u=>{const o={};await b.open(u);
   o.tips=await b.run(`[...document.querySelectorAll('[title],[aria-label]')].map(e=>e.title+'/'+e.getAttribute('aria-label')).join('|')`);
   await click('#theme');await wait(500);o.dark=await b.run(`document.documentElement.className+' '+localStorage.theme+' '+${q('#theme')}.title`);await click('#theme');await wait(400);o.light=await b.run(`document.documentElement.className+' '+localStorage.theme`);
   await click('#lang');await wait(200);await click('#ask [data-lang=en]');await wait(700);o.en=await b.run(`document.documentElement.lang+document.title+localStorage.lang+${q('#ask')}.open+${q('#theme')}.title`);
   await click('#find-open');await b.run(`${q('#find-in')}.value='lead time';${q('#find-in')}.oninput()`);o.search=await b.run(q('#find-list')+'.innerText');await click('#find-list button');await wait(1900);o.found=await b.run(`[...document.querySelectorAll('.found')].map(e=>e.innerText+Math.round(e.getBoundingClientRect().top))+'@'+scrollY`);
   await click('#find-open');await b.run(`${q('#find-in')}.value='zzz';${q('#find-in')}.oninput()`);o.none=await b.run(q('#find-list')+'.innerText');await click('#find-x');await wait(400);
   if(w<900){await click('#side-btn');await wait(700);o.side=await b.run(`document.documentElement.classList.contains('side-on')`);await click('#side a[href="#scope"]')}else await click('.menu a[href="#scope"]');
   await wait(2200);o.jump=await b.run(`Math.round(${q('#scope')}.getBoundingClientRect().top)+location.hash+scrollY+document.documentElement.classList.contains('side-on')+document.querySelectorAll('.pf-m-current').length`);
   await click('.foot [data-copy]');await wait(200);o.copy=await b.run(`${q('.foot .wx-do')}.textContent`);
   await click('#totop a');await wait(2400);o.top=await b.run(`scrollY+location.hash+${q('#totop')}.className`);
   await b.run(`scrollTo({top:300,behavior:'instant'})`);await wait(1200);await click('#totop a');await wait(400);const mid=await b.run('scrollY');await b.run(`dispatchEvent(new Event('touchstart'))`);await wait(900);const y=await b.run('scrollY');o.interrupt=mid>0&&mid<300&&Math.abs(y-mid)<60;
   await click('#open');await wait(900);o.open=await b.run(`${q('#open')}.getAttribute('aria-pressed')`);
   await click('#dock-btn');o.dock=await b.run(`${q('#dock-menu')}.hidden`);await b.run('localStorage.clear()');return o});
  for(const k in r[0])ok(k,r[0][k],r[1][k]);
 }}
 ok('script errors / 404',[],b.errors);
}catch(e){bad++;console.log('FAILED',e.message)}finally{b.close();sa.close();sb.close();console.log(bad?`${bad} difference(s)`:'ALL SAME');process.exit(bad?1:0)}
