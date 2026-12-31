// 真浏览器检查。用法：node tests/site.mjs [chromium|webkit] [look,act,scroll,calm,embed,axe] [--gaps]
//   look 八种组合截图  act 操作  scroll 滚动曲线  calm 减少动画、关脚本  embed 嵌入预览  axe 无障碍（只提醒）
//   --gaps 再量每帧间隔：只在自己电脑空闲时用，CI 的共享机器上时间不准
// 端口自动选空的；要固定就写 WEB_PORT=9595。换浏览器用 BROWSER_PATH=...。截图在 _shots/，供人看
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {serve,wait} from './browser.mjs';
const pw=createRequire(import.meta.url)('playwright'),CI=!!process.env.GITHUB_ACTIONS,args=process.argv.slice(2).filter(a=>a!=='--gaps'),GAPS=process.argv.includes('--gaps')&&!CI;
const engine=args[0]||'chromium',only=args[1]?args[1].split(','):['look','act','scroll','calm','embed','axe'],D=process.env.SITE_DIR||'dist',OUT='_shots';
const PRE=['preview/preview.html','dist/preview.html'].find(f=>fs.existsSync(f)),own=path.resolve('tests/chrome.sh');
const exe=process.env.BROWSER_PATH||(engine==='chromium'&&!CI&&fs.existsSync('/opt/pw-browsers/keep-sandbox-on')?own:undefined);
let bad=0;const test=(name,good,got)=>{good||bad++;console.log(`${good?'通过':CI?'::error::'+engine+' 没通过':'没通过'} ${name}${good?'':'：'+JSON.stringify(got)}`)},note=m=>console.log((CI?'::warning::':'提醒 ')+m);
const frame=PRE&&'<!DOCTYPE html><meta name="viewport" content="width=device-width"><iframe id="f" sandbox="allow-scripts allow-same-origin" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe><script>f.srcdoc='+JSON.stringify(fs.readFileSync(PRE,'utf8')).replace(/</g,'\\u003c')+'</script>';
const server=await serve(D,+(process.env.WEB_PORT||0),{'/embed':frame}),URL0=`http://127.0.0.1:${server.address().port}/`;
const b=await pw[engine].launch({executablePath:exe,...(engine==='chromium'?{chromiumSandbox:!CI}:{})});
const PHONE=pw.devices['iPhone 15'],SIZES={phone:engine==='webkit'?PHONE:{viewport:PHONE.viewport,userAgent:PHONE.userAgent,hasTouch:true,isMobile:true,deviceScaleFactor:1},desktop:{viewport:{width:1280,height:800}}};
// 模拟省电模式的每秒 30 帧：每两帧只放行一次
const HALF=()=>{const r=requestAnimationFrame.bind(window),gone=new Set();let q=[],odd=0,id=0;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>gone.add(i);r(function l(t){odd^=1;if(odd){const a=q;q=[];a.forEach(x=>gone.delete(x[0])||x[1](t))}r(l)})};
const open=async(size,theme,lang,extra={},url=URL0,first)=>{
 const x=await b.newContext({...SIZES[size],colorScheme:theme,locale:lang,...extra}),p=await x.newPage(),errs=[];if(first)await p.addInitScript(first);
 p.on('pageerror',e=>errs.push(e.message));p.on('response',r=>r.status()>=400&&errs.push(r.status()+' '+r.url()));p.on('request',r=>/^https?:/.test(r.url())&&!r.url().startsWith(URL0)&&errs.push('连了外部网站 '+r.url()));
 await p.goto(url,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready.then(()=>0));await wait(500);return{x,p,errs}};
const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:8000}).then(()=>true,()=>false);
const still=async p=>{let a=-1;for(let i=0;i<40;i++){const n=await p.evaluate(()=>scrollY);if(n===a)return n;a=n;await wait(250)}return a};
const jump=(p,y)=>p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
const topOf=(p,q)=>p.evaluate(q=>Math.round(document.querySelector(q).getBoundingClientRect().top),q);
const press=(p,q)=>p.evaluate(q=>document.querySelector(q).click(),q);
// 看不见的正文有几块（连同上层的透明度一起算）。平时只看停在画面中间的：下面的内容滚到才渐入，首屏文字往下滚会淡出，都是设计好的；all=true 时全部都要看得见
const hidden=(p,all=false)=>p.evaluate(all=>[...document.querySelectorAll('.hero h1,.hero .lead,main>section>.wrap,.facts>.wrap,.foot>.wrap,.row .side,.case>div,.row tr,.row ol>li,.band .duo>*')].filter(e=>{const c=e.getBoundingClientRect();if(!all&&(e.closest('.hero')?scrollY>1:c.bottom<innerHeight*.3||c.top>innerHeight*.5))return false;let o=1;for(let n=e;n;n=n.parentElement)o*=+getComputedStyle(n).opacity;return o<.99||getComputedStyle(e).visibility==='hidden'||(!e.getClientRects().length&&getComputedStyle(e).display!=='contents')}).map(e=>e.className+' '+e.textContent.trim().slice(0,12)),all);
const sheet=[];

const parts={
 // 手机/电脑 × 浅/深 × 中/英
 async look(){fs.mkdirSync(OUT,{recursive:true});
  const one=async(size,theme,lang)=>{const tag=[size,theme,lang].join('-'),{x,p,errs}=await open(size,theme,lang);
   const s=await p.evaluate(()=>({lang:document.documentElement.lang,dark:document.documentElement.classList.contains('pf-v6-theme-dark'),wide:document.documentElement.scrollWidth-document.documentElement.clientWidth,h1:document.querySelector('h1').getClientRects().length}));
   test(tag+' 语言、深浅色、不横向溢出',s.lang===lang&&s.dark===(theme==='dark')&&s.wide<=0&&s.h1>0,s);
   const shot=async n=>{const f=`${OUT}/${engine}-${tag}-${n}.jpg`;await p.screenshot({path:f,type:'jpeg',quality:75,scale:'css'});sheet.push(f)};
   await shot(0);for(const [i,q] of ['#scope','#contact'].entries()){await jump(p,await p.evaluate(q=>document.querySelector(q).getBoundingClientRect().top+scrollY-100,q));await wait(900);await shot(i+1)}
   test(tag+' 没有脚本错误、没有连外部网站',!errs.length,errs);await x.close()};
  for(const size of ['phone','desktop'])await Promise.all(['light','dark'].flatMap(t=>['zh-CN','en'].map(l=>one(size,t,l))));
  const p=await b.newPage({viewport:{width:1660,height:900}});await p.setContent('<style>body{margin:8px;display:flex;flex-wrap:wrap;gap:8px;font:12px sans-serif;background:#888}figure{margin:0}img{height:380px;display:block}</style>'+sheet.sort().map(f=>`<figure><img src="data:image/jpeg;base64,${fs.readFileSync(f,'base64')}">${path.basename(f,'.jpg')}</figure>`).join(''));await p.screenshot({path:`${OUT}/${engine}-all.jpg`,type:'jpeg',quality:80,fullPage:true});await p.close();
 },
 async act(){const one=async size=>{
  const {x,p,errs}=await open(size,'light','zh-CN'),phone=size==='phone';
  await p.locator('#find-open').click();await p.locator('#find-in').fill('图纸');test(size+' 搜索“图纸”有结果',await until(p,()=>document.querySelectorAll('#find-list button').length>0));
  await p.keyboard.press('Escape');test(size+' Esc 关闭搜索',await until(p,()=>document.getElementById('find-open').getAttribute('aria-expanded')==='false'));await wait(400);
  if(phone){const on=v=>until(p,v=>document.documentElement.classList.contains('side-on')===v,v);
   await p.locator('#side-btn').click();test('手机 菜单打开',await on(true));await wait(500);await p.goBack().catch(()=>{});test('手机 返回手势收起菜单',await on(false));await wait(500);
   await p.locator('#side-btn').click();await on(true);await wait(500);await p.locator('#side a[href="#scope"]').click();
  }else await p.locator('.menu a[href="#scope"]').click();
  await wait(600);await still(p);const t=await topOf(p,'#scope');test(size+' 菜单跳到“接单范围”，离顶 88 像素',Math.abs(t-88)<=2,t);
  await wait(500);let h=await hidden(p);test(size+' 跳转后文字都在',!h.length,h);
  // 回到顶部，中途用手指按住要停下；远和近是两种动画
  const hero=await p.evaluate(()=>document.getElementById('hero').offsetHeight);
  for(const [name,y] of [['近处',hero*.45],['远处',99999]]){
   await jump(p,y);await wait(900);const from=await p.evaluate(()=>scrollY);await press(p,'#totop a');
   const moving=await p.waitForFunction(f=>scrollY<f*.9,from,{timeout:3000,polling:'raf'}).then(()=>true,()=>false);
   const a=await p.evaluate(()=>{dispatchEvent(new Event('touchstart'));return scrollY});await wait(700);const c=await p.evaluate(()=>scrollY);
   test(`${size} ${name}回顶时手指一碰就停`,moving&&a>0&&Math.abs(a-c)<=2,[from,a,c]);h=await hidden(p);test(`${size} ${name}停下后文字都在`,!h.length,h);
   await jump(p,y);await wait(900);await p.locator('#totop a').click();const home=await until(p,()=>scrollY<=1);await wait(1600);h=await hidden(p);
   test(`${size} ${name}回到顶部，文字都在`,home&&!h.length,[await still(p),h]);
  }
  await p.locator('#theme').click();test(size+' 切换深浅色',await until(p,()=>document.documentElement.classList.contains('pf-v6-theme-dark')));await wait(600);
  await p.locator('#lang').click();await until(p,()=>document.getElementById('ask').open);await p.locator('#ask [data-lang=en]').click();test(size+' 换成英文并关闭弹窗',await until(p,()=>document.documentElement.lang==='en'&&!document.getElementById('ask').open));
  test(size+' 操作中没有脚本错误',!errs.length,errs);await x.close()};
  await Promise.all(['phone','desktop'].map(one));
 },
 // 滚动曲线：最快时不到平均速度的 2 倍，不往回跳。按每帧自己的时间算，机器慢一点不影响
 async scroll(){const one=async(fps,size)=>{
  const {x,p,errs}=await open(size,'light','zh-CN',{},URL0,fps===30?HALF:undefined);
  if(!await until(p,()=>window.bd&&bd.stage)){note(`${size} 没有启动动画，滚动曲线没量`);await x.close();return}
  await p.evaluate(()=>{window.__run=q=>new Promise(done=>{const ys=[scrollY],ts=[performance.now()];let same=0;document.querySelector(q).click();requestAnimationFrame(function f(t){if(scrollY===ys.at(-1))same++;else same=0;ys.push(scrollY);ts.push(t);same<12&&ys.length<900?requestAnimationFrame(f):done({ys,ts})})})});
  const measure=async q=>{const {ys,ts}=await p.evaluate(q=>__run(q),q);let i0=1,i1=ys.length-1;while(i0<i1&&ys[i0]===ys[i0-1])i0++;while(i1>i0&&ys[i1]===ys[i1-1])i1--;i0=Math.max(1,i0-1);
   const dist=ys[i1]-ys[i0],avg=Math.abs(dist)/(ts[i1]-ts[i0]);let peak=0,back=0,gap=0;for(let i=i0+1;i<=i1;i++){const d=ys[i]-ys[i-1],dt=ts[i]-ts[i-1];gap=Math.max(gap,dt);if(d*dist<-0)back++;if(dt>4)peak=Math.max(peak,Math.abs(d)/dt)}
   return{dist:Math.round(dist),ms:Math.round(ts[i1]-ts[i0]),ratio:+(peak/avg).toFixed(2),back,gap:Math.round(gap)}};
  const side=size==='phone'?'#side':'.menu',hero=await p.evaluate(()=>document.getElementById('hero').offsetHeight);
  for(const [name,y,q] of [['近处回顶',hero*.45,'#totop a'],['远处回顶',99999,'#totop a'],['菜单跳转',0,side+' a[href="#scope"]']]){
   let r;for(let i=0;i<3;i++){await jump(p,y);await wait(700);r=await measure(q);if(r.ratio<2&&!r.back&&Math.abs(r.dist)>200)break}
   /* GitHub 的公用机器会掉帧，掉了帧峰值就量不准：只提醒。倒退和没跳到位照样算错 */
   const lost=CI&&r.gap>1600/fps;if(lost&&r.ratio>=2)note(`${size} ${fps} 帧 ${name}：机器掉帧（${r.gap} 毫秒），峰值 ${r.ratio} 不算数`);
   test(`${size} ${fps} 帧 ${name}：峰值/平均 ${r.ratio}，倒退 ${r.back} 次`,(r.ratio<2||lost)&&!r.back&&Math.abs(r.dist)>200,r);
   if(GAPS)test(`${size} ${fps} 帧 ${name}：最长一帧 ${r.gap} 毫秒`,r.gap<=(fps===30?70:40),r);await wait(700)}
  test(`${size} ${fps} 帧 没有脚本错误`,!errs.length,errs);await x.close()};
  // 量帧间隔时一个一个来，平时手机和电脑一起跑
  for(const fps of [60,30])if(GAPS)for(const size of ['phone','desktop'])await one(fps,size);else await Promise.all(['phone','desktop'].map(s=>one(fps,s)));
 },
 async calm(){await Promise.all(['phone','desktop'].map(async size=>{
   const {x,p,errs}=await open(size,'light','zh-CN',{reducedMotion:'reduce'});let h=await hidden(p,true);test(size+' 减少动画时文字都看得见',!h.length&&!errs.length,[h,errs]);
   await jump(p,99999);await wait(300);await press(p,'#totop a');await wait(400);h=await hidden(p,true);test(size+' 减少动画时直接回到顶部',await p.evaluate(()=>scrollY)<=1&&!h.length,h);await x.close()}));
  const x=await b.newContext({...SIZES.phone,javaScriptEnabled:false}),p=await x.newPage();await p.goto(URL0);const v=[];for(const q of ['.hero h1','#scope h2','#contact a[href^="tel:"]'])v.push(await p.locator(q).first().isVisible());test('没有脚本时正文和电话看得见',v.every(Boolean),v);await x.close();
 },
 async embed(){if(!PRE)return note('没有单文件预览，跳过');await Promise.all(['phone','desktop'].map(async size=>{
  const {x,p,errs}=await open(size,'light','zh-CN',{},URL0+'embed'),f=p.frames()[1];await f.waitForSelector('#totop a',{state:'attached'});await jump(f,99999);await wait(900);await press(f,'#totop a');
  const home=await until(f,()=>scrollY<=1);await wait(1200);const h=await hidden(f);test(size+' 嵌入预览里能回到顶部',home&&!h.length,h);
  await press(f,(size==='phone'?'#side':'.menu')+' a[href="#scope"]');await wait(600);await still(f);const t=await topOf(f,'#scope');test(size+' 嵌入预览里菜单跳转',Math.abs(t-88)<=2&&!errs.length,[t,errs]);await x.close()}));
 },
 // 用“减少动画”模式，免得把正在渐入的文字算成对比度不够
 async axe(){if(engine!=='chromium')return;const {AxeBuilder}=createRequire(import.meta.url)('@axe-core/playwright');
  for(const [size,theme,lang] of [['phone','light','zh-CN'],['phone','dark','en'],['desktop','light','en'],['desktop','dark','zh-CN']]){
   const {x,p}=await open(size,theme,lang,{reducedMotion:'reduce'}),r=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze(),v=r.violations.map(v=>`${v.id}（${v.impact}）×${v.nodes.length} ${v.nodes[0].target}`);
   v.length?note(`${size}-${theme}-${lang} 无障碍：${v.join('；')}`):console.log(`通过 ${size}-${theme}-${lang} 无障碍`);await x.close()}
 }};
try{for(const k of only){if(!parts[k])throw Error('没有这一组：'+k);const t=Date.now();try{await parts[k]()}catch(e){test(k+' 没跑完',false,e.message.split('\n')[0])}console.log(`— ${k} ${((Date.now()-t)/1000).toFixed(0)} 秒`)}}finally{await b.close();server.close()}
console.log(bad?bad+' 项没通过':'全部通过');process.exit(bad?1:0);
