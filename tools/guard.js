// 防止把证件照片、身份证号、密钥放进公开仓库。推上去就已经公开了，所以要在推送之前跑；CI 里再跑一遍当保险。
// 用法：node tools/guard.js
// 查的是：git 跟踪的和将要提交的文件，加上已提交、还没推送的旧版本。提示不显示查到的内容。
// 确认可以公开的，把提示里的“登记码”加进 tools/public-ok.txt。身份证号和密钥不能登记，只能删掉。
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');process.chdir(path.join(__dirname,'..'));
const git=(a,input)=>execFileSync('git',a,{input,maxBuffer:1e9,stdio:['pipe','pipe','ignore']});
const code=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,16);
const ok=new Set(fs.readFileSync('tools/public-ok.txt','utf8').split('\n').map(l=>l.split('#')[0].trim()).filter(Boolean));
const webp=b=>b.subarray(0,4)+''==='RIFF'&&b.subarray(8,12)+''==='WEBP';
// 首页模型的静态图可以公开：只认这一个文件，要小、不带拍摄信息
const MODEL='src/static/frame.webp';if(fs.existsSync(MODEL)){const b=fs.readFileSync(MODEL);if(webp(b)&&b.length<1e5&&!b.includes('EXIF'))ok.add(code(b))}
const idOK=s=>{s=s.replace(/[ -]/g,'');const w=[7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];return '10X98765432'[[...s.slice(0,17)].reduce((a,c,i)=>a+c*w[i],0)%11]===s[17].toUpperCase()};
const uscOK=s=>{const A='0123456789ABCDEFGHJKLMNPQRTUWXY',w=[1,3,9,27,19,26,16,17,20,29,25,13,8,24,10,30,28],t=(31-[...s.slice(0,17)].reduce((a,c,i)=>a+A.indexOf(c)*w[i],0)%31)%31;return A[t]===s[17]};
const RULES=[['身份证号',/(?<![0-9A-Za-z])[1-9]\d{5}[ -]?(?:19|20)\d{2}[ -]?(?:0[1-9]|1[0-2])[ -]?(?:0[1-9]|[12]\d|3[01])[ -]?\d{3}[\dXx](?![0-9A-Za-z])/g,idOK],
 ['统一社会信用代码',/(?<![0-9A-Za-z])[0-9A-HJ-NPQRTUWXY]{2}\d{6}[0-9A-HJ-NPQRTUWXY]{10}(?![0-9A-Za-z])/g,uscOK],
 ['手机号',/(?<![\d.])(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?![\d.])/g,null,s=>s.replace(/\D/g,'').slice(-11)],
 ['密钥',/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bLTAI[0-9A-Za-z]{12,}|\bAKID[0-9A-Za-z]{13,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[0-9A-Za-z]{30,}|\bgithub_pat_\w{30,}|\bsk-[\w-]{24,}/g]];
let bad=0;const seen=new Set(),say=(f,line,what,c)=>{bad++;console.log(`${process.env.GITHUB_ACTIONS?`::error file=${f}::`:''}${f}${line?':'+line:''} ${what}${c?'，登记码 '+c:'，必须删掉，不能登记'}`)};
const PICTURE='是图片、文档或其他非文字文件，先确认不是证件、执照';
function look(f,b,name=f){
 const c=code(b);if(seen.has(c+path.extname(f)))return;seen.add(c+path.extname(f));
 let text=null;if(!b.includes(0)&&b.subarray(0,5)+''!=='%PDF-')try{text=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{}
 if(text===null){const font=/\.woff2$/i.test(f)&&b.subarray(0,4)+''==='wOF2';if(!font&&!ok.has(c))say(name,0,PICTURE,c);return}
 for(const [,type,data] of text.matchAll(/data:((?:image\/(?!svg)|application\/(?!javascript|json))[\w+.-]*)[^,"')]*;base64,([\w+/=]{100,})/g)){const d=Buffer.from(data,'base64'),k=code(d);if(!ok.has(k))say(name,0,`里面嵌了${type}，先确认不是证件、执照`,k)}
 if(path.basename(f)==='package-lock.json')return;
 text.split('\n').forEach((l,i)=>{for(const [n,re,test,norm] of RULES)for(const [m] of l.matchAll(re)){if(test&&!test(m))continue;if(n==='身份证号'||n==='密钥'){say(name,i+1,'疑似'+n);continue}const k=code(norm?norm(m):m);ok.has(k)||say(name,i+1,'疑似'+n,k)}});
}
const files=[...new Set((git(['ls-files','-z','--cached','--others','--exclude-standard'])+'').split('\0').filter(Boolean))].filter(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
for(const f of files)look(f,fs.readFileSync(f));
// 还没推送的提交：文件后来删掉也没用，推上去别人一样翻得到
let past=[];try{past=(git(['rev-list','--objects','HEAD','--not','--remotes=origin'])+'').split('\n').filter(l=>l.includes(' '))}catch{}
if(past.length){const names=past.map(l=>l.slice(l.indexOf(' ')+1)),out=git(['cat-file','--batch'],past.map(l=>l.split(' ')[0]).join('\n')+'\n');let p=0;
 for(const f of names){const e=out.indexOf(10,p),[,type,size]=(out.subarray(p,e)+'').split(' ');if(type==='blob')look(f,out.subarray(e+1,e+1+ +size),f+'（未推送的提交里）');p=e+2+ +size}}
console.log(bad?bad+' 处需要确认，先不要推送':files.length+' 个文件，没有发现证件或密钥');process.exit(bad?1:0);
