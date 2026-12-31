// 浏览器测试的公用部分：静态服务器 + 一个 Chrome。所有测试只按页面上的按钮，不碰脚本内部变量
// 端口：PORT=9590 表示 Chrome 用 9590，网页用 9591 起（默认 9550）。同时跑几个测试时要错开
import {spawn} from 'node:child_process';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
export const PORT=+(process.env.PORT||9550);
export const wait=t=>new Promise(r=>setTimeout(r,t));
const TYPE={html:'text/html;charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',txt:'text/plain;charset=utf-8'};
export function serve(dir,port,extra={}){dir=path.resolve(dir);return new Promise(ok=>{const s=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]);if(extra[p]){r.setHeader('content-type','text/html;charset=utf-8');return r.end(extra[p])}
  let f=path.join(dir,path.normalize(p));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(path.resolve(dir))||!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',TYPE[f.split('.').pop()]||'application/octet-stream');fs.createReadStream(f).pipe(r)}).listen(port,'127.0.0.1',()=>ok(s))})}
export async function chrome(port=PORT){
  const prof='/tmp/cd'+port,b=spawn('/opt/pw-browsers/keep-sandbox-on',['/opt/pw-browsers/chromium_headless_shell','--remote-debugging-port='+port,'--hide-scrollbars','--accept-lang=zh-CN','--user-data-dir='+prof,'about:blank'],{stdio:'ignore',detached:true});
  let T;for(let i=0;i<50&&!T;i++){await wait(200);try{T=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
  const w=new WebSocket(T.webSocketDebuggerUrl);await new Promise(r=>w.onopen=r);let id=0;const m={},errors=[];
  w.onmessage=e=>{const d=JSON.parse(e.data);if(d.id)m[d.id]?.(d);else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);else if(d.method==='Network.responseReceived'&&d.params.response.status>=400)errors.push(d.params.response.status+' '+d.params.response.url)};
  const c=(method,params={})=>new Promise((ok,no)=>{m[++id]=d=>d.error?no(Error(method+': '+d.error.message)):ok(d.result);w.send(JSON.stringify({id,method,params}))});
  for(const x of['Page','Runtime','Network'])await c(x+'.enable');
  const run=async x=>{const r=await c('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(x.slice(0,90)+' -> '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
  return{c,run,errors,shot:async()=>(await c('Page.captureScreenshot')).data,
    size:(width,height)=>c('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768}),
    scheme:v=>c('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:v}]}),
    open:async url=>{await c('Page.navigate',{url});await wait(900)},
    close:()=>{try{process.kill(-b.pid)}catch{}}};
}
