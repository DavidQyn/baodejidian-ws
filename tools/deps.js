// 看 node_modules 里的工具是不是 package-lock.json 写的版本；不是就返回 1
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const lock=read('package-lock.json').packages;
const good=n=>{try{return read(`node_modules/${n}/package.json`).version===lock['node_modules/'+n].version}catch{return false}};
process.exit(Object.keys(read('package.json').devDependencies).every(good)?0:1);
