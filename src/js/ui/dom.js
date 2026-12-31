/* 最底层的小工具，不依赖任何别的模块 */
export const root=document.documentElement;
export const byId=id=>document.getElementById(id);
export const reduced=matchMedia('(prefers-reduced-motion:reduce)');
export const say=pair=>pair[root.lang==='en'?1:0];
/* 调用模型的接口（见 stage/index.js 末尾）。模型坏了就换成静态页，滚动照常走完 */
export function model(name,x){if(bd.stage)try{return bd.stage[name](x)}catch(e){pageSafe();setTimeout(function(){throw e})}}
/* 元素离整页顶部多远，不受动画位移影响 */
export function pageTop(el){var y=0;while(el){y+=el.offsetTop;el=el.offsetParent}return y}
/* 改地址栏。嵌在预览窗口里时浏览器不允许，失败就跳过，不影响滚动和菜单 */
export function address(how,state,url){try{url?history[how](state,'',url):history[how](state,'');return true}catch(e){return false}}
