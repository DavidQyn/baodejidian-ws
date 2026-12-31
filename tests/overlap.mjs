// 滚动展示时，模型不能压到左边的说明文字。node tests/overlap.mjs [网站目录]
import {chrome,serve,wait} from './browser.mjs';import fs from 'node:fs';
const port=+(process.env.PORT||9550),web=+(process.env.WEB_PORT||port+1),s=await serve(process.argv[2]||'dist',web),b=await chrome(port);let bad=0;
try{for(const lang of ['zh-CN','en'])for(const [w,h] of [[800,600],[1000,700],[1180,700],[1280,760],[1440,900],[1707,860],[1920,950],[2560,1300]]){
  await b.size(w,h);await b.open(`http://127.0.0.1:${web}/`);await b.run(`bd.setLang('${lang}')`);await wait(300);const out=[];
  for(const p of [.27,.33,.45,.63,.69,.8,.9,.99]){
    await b.run(`scrollTo({top:(document.getElementById('hero').offsetHeight-document.getElementById('stage').offsetHeight)*${p},behavior:'instant'})`);await wait(900);
    out.push(await b.run(`(()=>{const m=bd.stage.modelSides(),r=document.createRange();let end=0;document.querySelectorAll('.cap').forEach(c=>{if(+c.style.opacity>.05)for(const x of c.children){r.selectNodeContents(x);for(const q of r.getClientRects())end=Math.max(end,q.right)}});return end?[Math.round(m[0]-end),Math.round(innerWidth-m[1])]:null})()`))}
  const ok=out.every(x=>!x||x[0]>=8&&x[1]>=0);if(!ok)bad++;console.log(ok?'通过':'错误',lang,w+'x'+h,'离文字/离右边',JSON.stringify(out));
  if(process.env.SHOT&&w===1280)fs.writeFileSync(process.env.SHOT+lang+'.png',Buffer.from(await b.shot(),'base64'));
}}finally{b.close();s.close()}
process.exit(bad?1:0);
