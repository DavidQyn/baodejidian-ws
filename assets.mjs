// 打包脚本和样式。node assets.mjs js <输出目录> <dual|split> ；node assets.mjs css <输出目录>（样式直接写进每个网页）
import {build,transform} from 'esbuild';import {PurgeCSS} from 'purgecss';import fs from 'fs';import {createRequire} from 'module';
const need=createRequire(createRequire(import.meta.url).resolve('purgecss')),postcss=need('postcss'),selectors=need('postcss-selector-parser'); // purgecss 自带的，不另外装
const [,,what,out,mode]=process.argv,PF='node_modules/@patternfly/patternfly/';
// 着色器：去掉注释和缩进再打包，换行保留（#version 必须独占一行）
const glsl={name:'glsl',setup(b){b.onLoad({filter:/\.glsl$/},a=>({loader:'text',contents:fs.readFileSync(a.path,'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g,'').split('\n').map(l=>l.trim()).filter(Boolean).join('\n')}))}};
// 样式分两段写进网页：首屏用到的放 <head>，其余放在 CUT 前面，内容到之前样式已经到。没有 CUT 的页面整份放 <head>
const CUT='<div class="facts"';
/* 会互相覆盖的属性归为一族，例如 margin 和 margin-top */
const FAMILY={line:'font',top:'pos',right:'pos',bottom:'pos',left:'pos',inset:'pos',row:'gap',column:'gap',align:'place',justify:'place',width:'size',height:'size',min:'size',max:'size',inline:'size',block:'size',white:'text',word:'overflow'};
const family=p=>{if(p.startsWith('--'))return p;const w=p.replace(/^-\w+-/,'').split('-')[0];if(w==='all')throw Error('不支持 all 属性');return FAMILY[w]||w};
/* 选择器的优先级 [id 数, 类数, 标签数]。优先级不同的规则谁先谁后都一样，相同的才看顺序 */
const rank=s=>s.nodes.reduce((a,n)=>{let v=[0,0,0];const max=()=>n.nodes.map(rank).sort((x,y)=>y[0]-x[0]||y[1]-x[1]||y[2]-x[2])[0]||v;
  if(n.type==='id')v=[1,0,0];else if(n.type==='class'||n.type==='attribute')v=[0,1,0];else if(n.type==='tag')v=[0,0,1];
  else if(n.type==='pseudo'&&n.value!==':where'){if(/^:(is|not|has)$/.test(n.value))v=max();else if(/^::|^:(before|after)$/.test(n.value))v=[0,0,1];else if(/ of /.test(n)||n.value===':host')throw Error('没处理过 '+n);else v=[0,1,0]}
  return a.map((x,i)=>x+v[i])},[0,0,0]);
/* 结果和整份样式完全一样：后一段按原顺序写；首屏的规则如果排在后一段某条规则之后、又可能互相覆盖，就在后一段再写一遍 */
function halves(root,top){
  const seen=new Set(['pf-v6-theme-dark','apple','js']),html=top.replace(/<(script|style)\b[\s\S]*?<\/\1>/g,'');
  for(const m of html.matchAll(/<([a-z][\w-]*)|\sclass="([^"]*)"|\sid="([^"]*)"/g))for(const x of(m[1]?['<'+m[1].toLowerCase()]:m[2]?m[2].split(/\s+/):['#'+m[3]]))seen.add(x);
  const inTop=s=>{let ok=true;s.walk(n=>{for(let p=n.parent;p&&p!==s;p=p.parent)if(p.type==='pseudo')return;
    if(n.type==='class'&&!seen.has(n.value)||n.type==='id'&&!seen.has('#'+n.value)||n.type==='tag'&&!seen.has('<'+n.value)||n.type==='pseudo'&&/^:(hover|active)|backdrop|view-transition/.test(n.value))ok=false});return ok};
  const path=n=>{for(let p=n.parent;p;p=p.parent)if(p.type==='atrule'){if(/keyframes|starting-style/.test(p.name)||p.params==='print')return 'late';if(p.name==='font-face')return 'font';if(p.name==='layer')throw Error('不支持 @layer')}return ''};
  const decls=[],memo=new Map(),ranks=new Map();
  root.walkDecls(d=>{const r=d.parent,k=path(d);if(k==='font')return decls.push({d,first:true,rest:false});
    if(!memo.has(r)){const a=selectors().astSync(r.selector).nodes,frame=/keyframes/.test(r.parent.name);memo.set(r,k!=='late'&&a.some(inTop));ranks.set(r,frame?[]:a.map(x=>rank(x).join()))}
    decls.push({d,first:memo.get(r)})});
  /* 首屏没有用到的变量不放 <head> */
  const vars=v=>[...v.matchAll(/var\(\s*(--[\w-]+)/g)].map(m=>m[1]),refs=new Map(),used=new Set();
  for(const {d,first} of decls)if(first){if(d.prop.startsWith('--'))refs.set(d.prop,[...(refs.get(d.prop)||[]),...vars(d.value)]);else vars(d.value).forEach(x=>used.add(x))}
  for(const x of used)(refs.get(x)||[]).forEach(y=>used.add(y));
  const late=new Set();
  for(const x of decls){if(x.rest===false)continue;const f=ranks.get(x.d.parent).map(r=>family(x.d.prop)+' '+r);if(x.d.prop.startsWith('--')&&!used.has(x.d.prop))x.first=false;x.rest=!x.first||f.some(y=>late.has(y));if(x.rest)f.forEach(y=>late.add(y))}
  return ['first','rest'].map(k=>{const t=root.clone();let i=0;const drop=[];t.walkDecls(d=>{if(!decls[i++][k])drop.push(d)});
    for(let n of drop)while(n.parent&&(n.type==='decl'||!n.nodes.length)){const p=n.parent;n.remove();n=p}
    return t});
}
if(what==='js'){
  await build({entryPoints:{head:'src/js/head.js',ui:'src/js/ui/index.js',stage:'src/js/stage/index.js'},outdir:out,bundle:true,format:'iife',minify:!process.env.READABLE,target:['es2020','safari14'],charset:'utf8',legalComments:'none',plugins:[glsl],define:{SPLIT:String(mode==='split')},logLevel:'warning'});
}else{
  const CSS='src/css/',own=fs.readdirSync(CSS).sort().map(f=>fs.readFileSync(CSS+f,'utf8')).join('');
  const parts=['base/patternfly-variables','base/patternfly-common',...['Masthead/masthead','Nav/nav','ProgressStepper/progress-stepper','DescriptionList/description-list','Button/button','Table/table','ModalBox/modal-box','BackToTop/back-to-top','Menu/menu','Backdrop/backdrop','Page/page','InputGroup/input-group','TextInputGroup/text-input-group','Spinner/spinner','AboutModalBox/about-modal-box','Title/title'].map(x=>'components/'+x),'layouts/Grid/grid'];
  const raw=parts.map(f=>fs.readFileSync(PF+f+'.css','utf8')).join('\n').replace(/@import[^;]+;/g,'')+'\n/*SPLIT*/.zz-keep{}\n'+own;
  const [r]=await new PurgeCSS().purge({content:[out+'/**/*.html','src/js/**/*.js'],css:[{raw}],variables:true,safelist:['zz-keep','pf-m-current','away','side-on','pf-m-selected','pf-m-expanded','found','pf-m-collapse','pf-v6-theme-dark']});
  fs.cpSync('src/static',out,{recursive:true});
  const root=postcss.parse(r.css.replace('.zz-keep{}','')),mini=async t=>(await transform(t.toString(),{loader:'css',minifyWhitespace:true,charset:'utf8',legalComments:'none'})).code.trim();
  for(const f of fs.readdirSync(out,{recursive:true}).filter(f=>f.endsWith('.html'))){
    const h=fs.readFileSync(out+'/'+f,'utf8'),at=h.indexOf(CUT),[first,rest]=at<0?[root,null]:halves(root,h.slice(0,at));
    const note='/*! PatternFly 6.7.0, MIT License, https://www.patternfly.org - 只保留本站用到的部分 */';
    let page=rest?h.slice(0,at)+'<style>'+await mini(rest)+'</style>\n'+h.slice(at):h;
    if(!page.includes('<!--CSS-->'))throw Error(f+' 没有 <!--CSS-->');
    const head='<style>'+note+await mini(first)+'</style>';fs.writeFileSync(out+'/'+f,page.replace('<!--CSS-->',()=>head));
  }
}
