// 分网址版本、子页面、单文件预览。先运行 tools/build.sh 和 tools/build.sh --split
import {chrome,serve,wait,PORT} from './browser.mjs';import fs from 'node:fs';
const doc=fs.readFileSync(process.argv[2]||['preview/preview.html','dist/preview.html'].find(f=>fs.existsSync(f)),'utf8');
const frame=`<meta name=viewport content="width=device-width"><iframe id=f sandbox="allow-scripts allow-same-origin" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe><script>f.srcdoc=${JSON.stringify(doc).replace(/</g,'\\u003c')}</script>`;
const s=await serve('dist-split',PORT+3,{'/frame':frame}),b=await chrome();let bad=0;const U='http://127.0.0.1:'+(PORT+3);
const is=(n,got,want)=>{const ok=JSON.stringify(got)===JSON.stringify(want);if(!ok)bad++;console.log(ok?'  ok  ':'  FAIL',n,JSON.stringify(got),ok?'':'want '+JSON.stringify(want))};
try{
 await b.size(1280,760);await b.scheme('light');
 await b.open(U+'/');is('zh page',await b.run(`[document.documentElement.lang,document.title,document.querySelector('h1').textContent]`),['zh-CN','宝德机电','图纸到，外框成']);
 await b.run(`document.querySelector('#lang').click();document.querySelector('#ask [data-lang=en]').click()`);await wait(1500);
 is('switch to /en/',await b.run(`[location.pathname,document.documentElement.lang,document.title,document.querySelector('h1').textContent]`),['/en/','en','Baode Electromechanical','Your drawing. Our frame.']);
 is('no Chinese text left in body',await b.run(`(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,#ask').forEach(x=>x.remove());return /[\\u4e00-\\u9fff]/.test(c.textContent)})()`),false);
 is('stage running',await b.run(`!!bd.stage`),true);
 await b.run(`document.querySelector('#theme').click();document.querySelector('#find-open').click();document.querySelector('#find-in').value='size';document.querySelector('#find-in').oninput()`);is('sub page search',await b.run(`document.querySelectorAll('#find-list button').length`),1);
 await b.run(`document.querySelector('#find-x').click();document.querySelector('.menu a').click()`);await wait(2200);is('menu goes to home section',await b.run(`location.pathname+location.hash+' '+(scrollY>500)`),'/en/#work true');
 await b.run('localStorage.clear()');
 for(const w of[1280,390]){await b.size(w,760);await b.open(U+'/frame');await wait(900);
  const X=x=>b.run(`f.contentWindow.eval(${JSON.stringify(x)})`);
  await X(`scrollTo({top:1500,behavior:'instant'})`);await wait(700);await X(`document.querySelector('#totop a').click()`);await wait(2300);is(w+' preview: back to top',await X('scrollY'),0);
  if(w<900){await X(`document.querySelector('#side-btn').click()`);await wait(700);await X(`document.querySelector('#side a[href="#scope"]').click()`)}else await X(`document.querySelector('.menu a[href="#scope"]').click()`);
  await wait(2400);is(w+' preview: menu jump',await X(`Math.round(document.querySelector('#scope').getBoundingClientRect().top)`),88);is(w+' preview: fonts inlined, stage on',await X(`typeof frame==='object'&&!document.querySelector('link')`),true)}
 is('script errors / 404',b.errors,[]);
}catch(e){bad++;console.log('FAILED',e.message)}finally{b.close();s.close();console.log(bad?bad+' failed':'ALL OK');process.exit(bad?1:0)}
