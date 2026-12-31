/* 纯数学：缓动和弹簧，不碰页面 */
export function mix(a,b,t){return a+(b-a)*t}
/* 临界阻尼弹簧：慢慢起步、慢慢停下、不回弹；中途再点一次会顺势折返。按时间算，高刷新率屏幕速度一样 */
export function spring(k){return{x:0,v:0,move:function(to,dt){var d=this.x-to,e=Math.exp(-k*dt),t=(this.v+k*d)*dt;this.v=(this.v-k*t)*e;this.x=to+(d+t)*e;
  if(Math.abs(this.x-to)<.0005&&Math.abs(this.v)<.005){this.x=to;this.v=0;return false}return true}}}
export function ease(t){t=t<0?0:t>1?1:t;return t*t*t*(t*(t*6-15)+10)}
export function part(p,a,b){return ease((p-a)/(b-a))}
