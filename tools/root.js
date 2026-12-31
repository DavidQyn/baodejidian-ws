// 仓库根目录的网页（Pages 还由分支发布时用）。
// node tools/root.js copy   把 dist/ 复制到根目录，删掉上次放过、这次没有的文件
// node tools/root.js check  看根目录和 dist/ 是否一致，只提醒
const fs=require('fs'),path=require('path');process.chdir(path.join(__dirname,'..'));
const LIST='tools/root-files.txt',CI=!!process.env.GITHUB_ACTIONS,D='dist';
// 源码和说明绝不覆盖、绝不删除
const SOURCE=/^(src|text|data|tests|tools|node_modules|preview|dist|dist-split|\..*|build\.py|assets\.mjs|site\.toml|package(-lock)?\.json|requirements\.txt|README\.md|LICENSE|quote|CNAME)(\/|$)/i;
const made=fs.readdirSync(D,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.relative(D,path.join(e.parentPath,e.name)).split(path.sep).join('/')).filter(f=>f!=='.nojekyll'&&f!=='preview.html'&&!f.startsWith('quote/')).sort();
const clash=made.filter(f=>SOURCE.test(f));if(clash.length||!made.includes('index.html')){console.log('错误 dist/ 不对，没有复制：'+(clash.join('、')||'缺 index.html'));process.exit(1)}
const old=(fs.existsSync(LIST)?fs.readFileSync(LIST,'utf8').split('\n'):[]).map(x=>x.trim()).filter(f=>f&&f[0]!=='#');
const gone=old.filter(f=>!made.includes(f)&&!SOURCE.test(f)&&!path.isAbsolute(f)&&!f.split('/').includes('..')&&fs.existsSync(f));
if(process.argv[2]==='copy'){
 for(const f of gone){fs.rmSync(f);const d=path.dirname(f);if(d!=='.'&&!fs.readdirSync(d).length)fs.rmdirSync(d)}
 for(const f of made){fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(path.join(D,f),f)}
 fs.writeFileSync('.nojekyll','');fs.writeFileSync(LIST,'# 根目录里由 tools/publish.sh 生成的文件，不要手改\n'+made.join('\n')+'\n');
 console.log(`根目录已更新：${made.length} 个文件${gone.length?'，删掉 '+gone.join('、'):''}`);
}else{
 const bad=[...made.filter(f=>!fs.existsSync(f)||!fs.readFileSync(f).equals(fs.readFileSync(path.join(D,f)))),...gone];if(!fs.existsSync('.nojekyll'))bad.push('.nojekyll');
 console.log(bad.length?`${CI?'::warning::':'提醒 '}根目录的网页和源码对不上，线上可能不是最新：${bad.join('、')}。运行 tools/publish.sh 可以补上`:'通过 根目录的网页和源码一致');
}
