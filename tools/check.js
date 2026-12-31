// 发布前的快速检查，几秒钟。用法：node tools/check.js dist
// 错误（会让网站坏掉、违反授权）会挡住发布；提醒只显示，不挡。
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib'),crypto=require('crypto');
const D=process.argv[2]||'dist',CI=!!process.env.GITHUB_ACTIONS;let bad=0;
const esc=s=>String(s).replace(/%/g,'%25').replace(/\r?\n/g,'%0A');
const fail=m=>{bad++;console.log(CI?'::error::'+esc(m):'错误 '+m)},warn=m=>console.log(CI?'::warning::'+esc(m):'提醒 '+m),ok=m=>console.log('通过 '+m);
const read=f=>fs.readFileSync(path.join(D,f)),text=f=>read(f).toString('utf8'),hash=(a,b)=>crypto.createHash(a).update(b).digest('hex'),KB=n=>(n/1024).toFixed(0)+' KB';
// 预算是压缩后合计的字节数：超过第一个数提醒，超过第二个数挡住。改大之前先想想手机流量
const BUDGET={'文字、样式、脚本':[62e3,95e3],'字体':[86e3,130e3],'图片':[60e3,150e3],'全部':[190e3,300e3]};
const TYPES=/\.(html|css|js|svg|webp|avif|png|ico|woff2|txt|xml|webmanifest)$|^(\.nojekyll|CNAME)$/;
const APPLE=/SF ?(Pro|Mono|Compact|UI)|San ?Francisco|PingFang|New ?York|Helvetica ?Neue/i;

// 读出 woff2 字体文件里写的名字
function fontNames(b){
 if(b.subarray(0,4)+''!=='wOF2')throw Error('不是 woff2');
 let p=48,at=0,name=null;const n=b.readUInt16BE(12),num=()=>{let v=0;for(;;){const c=b[p++];v=v*128+(c&127);if(!(c&128))return v}};
 for(let i=0;i<n;i++){const f=b[p++],t=f&63,ver=f>>6;let tag=t;if(t===63){tag=b.toString('latin1',p,p+4);p+=4}const len=num(),moved=t===10||t===11?ver!==3:ver!==0,size=moved?num():len;if(tag===5||tag==='name')name=[at,size];at+=size}
 const all=zlib.brotliDecompressSync(b.subarray(p,p+b.readUInt32BE(20)));if(!name)return '';
 const t=all.subarray(name[0],name[0]+name[1]),base=t.readUInt16BE(4),out=[];
 for(let i=0;i<t.readUInt16BE(2);i++){const r=6+i*12,pid=t.readUInt16BE(r),id=t.readUInt16BE(r+6),len=t.readUInt16BE(r+8),off=base+t.readUInt16BE(r+10),raw=Buffer.from(t.subarray(off,off+len));if([1,3,4,6,16].includes(id))out.push(pid===1?raw.toString('latin1'):raw.swap16().toString('utf16le'))}
 return [...new Set(out)].join(' / ');
}
(async()=>{
 // 1. 该有的都有，不该有的没有
 if(!fs.existsSync(path.join(D,'index.html'))){console.log('错误 没有 '+D+'/index.html');process.exit(1)}
 const all=fs.readdirSync(D,{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory()).map(e=>path.relative(D,path.join(e.parentPath,e.name)).split(path.sep).join('/')),has=f=>all.includes(f);
 const pages=all.filter(f=>f.endsWith('.html')),sheets=all.filter(f=>f.endsWith('.css')),scripts=all.filter(f=>f.endsWith('.js'));
 all.some(f=>/(^|\/)preview\.html$/.test(f))&&fail('单文件预览不能发布');
 const odd=all.filter(f=>!TYPES.test(path.basename(f)));odd.length&&fail('多出不该发布的文件：'+odd.join('、'));
 const H=Object.fromEntries(pages.map(f=>[f,text(f)])),S=Object.fromEntries(scripts.map(f=>[f,text(f)]));
 const inPage=(h,t)=>[...h.matchAll(new RegExp(`<${t}\\b([^>]*)>([\\s\\S]*?)</${t}>`,'g'))].map(x=>({attr:x[1],body:x[2]}));
 // 样式不管在单独文件里还是写进网页里，都一样查。[所在文件, 内容]
 const css=[...sheets.map(f=>[f,text(f)]),...pages.flatMap(f=>inPage(H[f],'style').map(x=>[f,x.body]))],allCss=css.map(x=>x[1]).join('\n');
 // 2. 授权
 const lic=(n,re)=>{const f=all.find(f=>path.basename(f)===n);if(!f)fail('缺授权文件 '+n);else if(!re.test(text(f)))fail(n+' 内容不对')};
 lic('PATTERNFLY-LICENSE.txt',/MIT License[\s\S]*Permission is hereby granted/i);lic('OFL.txt',/SIL OPEN FONT LICENSE[\s\S]*PERMISSION & CONDITIONS/i);
 /PatternFly[^*]*MIT/.test(allCss)||warn('样式里没有 PatternFly 的授权说明');
 // 3. 字体：不能带苹果的字体文件；改过的字体不能再叫 Red Hat（授权要求）
 const official=new Set(['Text','Display'].map(n=>path.join(__dirname,`../node_modules/@patternfly/patternfly/assets/fonts/RedHat${n}/RedHat${n}VF.woff2`)).filter(f=>fs.existsSync(f)).map(f=>hash('sha256',fs.readFileSync(f))));
 const fonts=[...all.filter(f=>f.endsWith('.woff2')).map(f=>[f,read(f)]),...[...allCss.matchAll(/data:(?:font|application)\/[\w-]*woff2?;base64,([\w+/=]+)/g)].map((x,i)=>['写进样式的第 '+(i+1)+' 个字体',Buffer.from(x[1],'base64')])];
 for(const [f,b] of fonts)try{const n=fontNames(b);if(APPLE.test(n)||APPLE.test(f))fail(`${f} 是苹果的字体，不能放到网站上：${n}`);else if(/Red ?Hat/i.test(n)&&!official.has(hash('sha256',b)))warn(`${f} 改过，但里面还叫 ${n}：按授权要换名字`)}catch(e){fail(`${f} 读不出来：${e.message}`)}
 for(const [b] of allCss.matchAll(/@font-face\s*\{[^}]*\}/g))APPLE.test(b.replace(/local\([^)]*\)/g,'').replace(/base64,[\w+/=]+/g,''))&&/url\(/i.test(b)&&fail('有苹果字体的下载声明：'+b.slice(0,120));
 // 4. 引用：本地文件都在、版本号对得上、页内跳转有目标、不从外面加载东西
 const used=new Set(['index.html']),outside=/^\s*(https?:|wss?:)?\/\//i;
 const local=(r,from,soft)=>{
  const [f0,q]=r.split('#')[0].split('?');let f=path.posix.normalize(path.posix.join(f0[0]==='/'?'':path.posix.dirname(from),decodeURIComponent(f0)));if(f==='.'||f==='./')f='index.html';if(f.endsWith('/'))f+='index.html';
  if(/^quote\//.test(f))return; // 报价计算工具单独放，另行发布
  if(!has(f)){const m=`${from} 引用的文件不存在：${r}`;soft?warn(m):fail(m);return}used.add(f);
  const v=/^v=([0-9a-f]{6,})$/.exec(q||'');v&&!['sha1','sha256','md5'].some(a=>hash(a,read(f)).startsWith(v[1]))&&fail(`${from} 里的版本号和内容对不上：${r}`)};
 for(const [f,h] of Object.entries(H)){
  const bare=h.replace(/(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/g,'$1$3').replace(/<!--[\s\S]*?-->/g,''),ids=[...bare.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);
  /@@[\w.]+@@|\{\{|\{%/.test(bare)&&fail(f+' 里有没替换掉的模板记号');
  for(const id of new Set(ids.filter((x,i)=>ids.indexOf(x)!==i)))fail(`${f} 里 id 重复：${id}`);
  for(const [,tag,attrs] of bare.matchAll(/<([a-z][\w-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>/gi)){
   const A=Object.fromEntries([...attrs.matchAll(/\s([\w:-]+)="([^"]*)"/g)].map(x=>[x[1].toLowerCase(),x[2]])),go=tag==='a'||tag==='area',note=tag==='link'&&/^(canonical|alternate|author|license|me)$/.test(A.rel||'');
   const refs=['href','src','poster','data','action','formaction','xlink:href'].flatMap(k=>A[k]!=null&&!(k==='data'&&tag!=='object')?[A[k]]:[]).concat(['srcset','imagesrcset'].flatMap(k=>A[k]&&!/^\s*data:/.test(A[k])?A[k].split(',').map(x=>x.trim().split(/\s+/)[0]):[]));
   for(const r of refs){
    if(!r||/^(tel|mailto|data):/.test(r))continue;
    if(outside.test(r)){note||(go?warn('外部链接，请人工点一次：'+r):fail(`${f} 从外部网站加载：${r}`));continue}
    if(r[0]==='#'){r.length>1&&!ids.includes(decodeURIComponent(r.slice(1)))&&fail(`${f} 页内跳转没有目标：${r}`);continue}
    local(r,f);
   }
   A.style&&css.push([f,A.style]);
  }
 }
 for(const [f,c] of css){
  for(const [,r] of c.matchAll(/url\(\s*["']?((?:data:|[^"')])[^"')]*)/g)){if(/^(data:|#)/.test(r))continue;outside.test(r)?fail(`${f} 的样式从外部网站加载：${r}`):local(r,f)}
  for(const [,r] of c.matchAll(/@import\s+["']([^"']+)/g))outside.test(r)?fail(`${f} 的样式从外部网站加载：${r}`):local(r,f);
 }
 // 5. 脚本：语法、有没有连外部网址
 const code=[...Object.entries(S).map(([f,c])=>[f,c,'']),...pages.flatMap(f=>inPage(H[f],'script').filter(x=>x.body.trim()).map((x,i)=>[`${f} 里的第 ${i+1} 段脚本`,x.body,x.attr]))];
 for(const [name,c,attr] of code){
  try{if(/type="[^"]*json"/.test(attr))JSON.parse(c);else if(!/type="(module|speculationrules|importmap)"/.test(attr))new vm.Script(c,{filename:name})}catch(e){fail(name+' 语法错误：'+e.message)}
  if(/ld\+json/.test(attr))continue;
  for(const [r] of c.matchAll(/(?:https?:|wss?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s"'`)]*/gi))/["'`]/.test(c[c.indexOf(r)-1]||'')&&!/^http:\/\/www\.w3\.org\//.test(r)&&fail(`${name} 里有外部网址：${r}`);
  for(const [,r] of c.matchAll(/["'`]((?:\.?\/)?[\w./-]+\.(?:js|css|webp|avif|png|svg|woff2)(?:\?v=[0-9a-f]+)?)["'`]/g))local(r,'index.html',true);
 }
 const idle=all.filter(f=>/\.(js|css|webp|avif|png|svg|woff2)$/.test(f)&&!used.has(f));idle.length&&warn('没有网页用到的文件：'+idle.join('、'));
 // 6. 大小：不看分成几个文件，只看压缩后合计
 const sum={'文字、样式、脚本':0,'字体':0,'图片':0,'全部':0};
 for(const f of all){if(/\.(txt|xml)$|^\./.test(f)||f==='404.html')continue;const k=/\.woff2$/.test(f)?'字体':/\.(webp|avif|png|ico|svg)$/.test(f)?'图片':'文字、样式、脚本',b=read(f),z=/\.(html|css|js|svg)$/.test(f)?zlib.gzipSync(b,{level:6}).length:b.length;sum[k]+=z;sum['全部']+=z}
 for(const [k,[a,b]] of Object.entries(BUDGET))sum[k]>b?fail(`${k}太大：压缩后 ${KB(sum[k])}，上限 ${KB(b)}`):sum[k]>a&&warn(`${k}超出预算：压缩后 ${KB(sum[k])}，预算 ${KB(a)}`);
 ok('压缩后 '+Object.entries(sum).map(([k,v])=>k+' '+KB(v)).join('，'));
 // 7. 网页写法（只提醒）
 try{const {HtmlValidate}=require('html-validate'),rep=await new HtmlValidate({extends:['html-validate:standard'],rules:{'long-title':'off','no-inline-style':'off','tel-non-breaking':'off','prefer-native-element':'off','no-redundant-role':'off'}}).validateString(H['index.html']),count={};
  for(const m of rep.results.flatMap(r=>r.messages))(count[m.ruleId]??=[]).push(m.line+' 行 '+m.message);for(const [k,v] of Object.entries(count))warn(`HTML ${k} ×${v.length}，例如第 ${v[0]}`)}catch(e){warn('网页写法没查成：'+e.message)}
 // 8. 还没补的资料（只提醒）
 const todo=[...H['index.html'].matchAll(/<mark>待填：([^<]+)<\/mark>/g)].map(x=>x[1]),list=[...new Set(todo)];todo.length&&warn(`还有 ${todo.length} 处“待填”：`+list.join('、'));
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,`### 检查\n\n- 错误：${bad}\n- 压缩后合计：${KB(sum['全部'])}\n- 待填：${list.join('、')||'无'}\n`);
 console.log(bad?bad+' 个错误，不发布':'快速检查通过');process.exit(bad?1:0)
})().catch(e=>{console.error(e);process.exit(1)});
