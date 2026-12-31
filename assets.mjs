// 打包脚本和样式。node assets.mjs js <输出目录> <dual|split> ；node assets.mjs css <输出目录>
import {build} from 'esbuild';import {PurgeCSS} from 'purgecss';import Clean from 'clean-css';import fs from 'fs';
const [,,what,out,mode]=process.argv,PF='node_modules/@patternfly/patternfly/';
// 着色器：去掉注释和缩进再打包，换行保留（#version 必须独占一行）
const glsl={name:'glsl',setup(b){b.onLoad({filter:/\.glsl$/},a=>({loader:'text',contents:fs.readFileSync(a.path,'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g,'').split('\n').map(l=>l.trim()).filter(Boolean).join('\n')}))}};
if(what==='js'){
  await build({entryPoints:{head:'src/js/head.js',ui:'src/js/ui/index.js',stage:'src/js/stage/index.js'},outdir:out,bundle:true,format:'iife',minify:!process.env.READABLE,target:['es2020','safari14'],charset:'utf8',legalComments:'none',plugins:[glsl],define:{SPLIT:String(mode==='split')},logLevel:'warning'});
}else{
  const CSS='src/css/',own=fs.readdirSync(CSS).sort().map(f=>fs.readFileSync(CSS+f,'utf8')).join('');
  const parts=['base/patternfly-variables','base/patternfly-common',...['Masthead/masthead','Nav/nav','ProgressStepper/progress-stepper','DescriptionList/description-list','Button/button','Table/table','ModalBox/modal-box','BackToTop/back-to-top','Menu/menu','Backdrop/backdrop','Page/page','InputGroup/input-group','TextInputGroup/text-input-group'].map(x=>'components/'+x),'layouts/Grid/grid'];
  const raw=parts.map(f=>fs.readFileSync(PF+f+'.css','utf8')).join('\n').replace(/@import[^;]+;/g,'')+'\n/*SPLIT*/.zz-keep{}\n'+own;
  const [r]=await new PurgeCSS().purge({content:[out+'/**/*.html','src/js/**/*.js'],css:[{raw}],variables:true,safelist:['zz-keep','pf-m-current','away','side-on','pf-m-selected','pf-m-expanded','found','pf-m-collapse','pf-v6-theme-dark']});
  fs.writeFileSync(out+'/patternfly.css','/*! PatternFly 6.7.0, MIT License, https://www.patternfly.org - 只保留本页用到的部分 */\n'+new Clean({level:1,rebase:false}).minify(r.css.split('.zz-keep')[0]).styles);
  fs.writeFileSync(out+'/site.css',own);
  fs.cpSync('src/static',out,{recursive:true});
  for(const f of ['RedHatText','RedHatDisplay'])fs.copyFileSync(`${PF}assets/fonts/${f}/${f}VF.woff2`,`${out}/fonts/${f}VF.woff2`);
}
