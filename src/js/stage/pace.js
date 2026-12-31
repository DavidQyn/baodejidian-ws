/* 画面跟不跟得上屏幕：真的比屏幕慢才降精度；最低一档还是很慢，就叫 giveUp 改用平面画法。
   o.density() 现在动起来时的精度；o.busy() 是否正在动；o.giveUp() 放弃 WebGL */
var LOW=.6;
function middle(a){return a.slice().sort(function(x,y){return x-y})[a.length>>1]}
export function pacer(o){
  var me={sharp:2,feed:feed,listen:listen},beat=16.7,trial=null,gaps=[],spent=0,stuck=0,quiet=0,pause=1e4,ears=false;
  /* 屏幕本来的刷新间隔（手机省电模式只有 30 帧，不能当成“画不动”）。空闲时量一次，回到页面时再量 */
  function listen(){
    if(ears)return;ears=true;var g=[],t=0;
    requestAnimationFrame(function f(now){
      if(o.busy()){g=[];t=0}else{if(t)g.push(now-t);t=now}
      if(g.length>=16){beat=middle(g);ears=false}else if(document.visibilityState==='visible')requestAnimationFrame(f);else ears=false;
    });
  }
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')listen()});
  /* 每画完一帧报一次间隔，攒够一组看中间值 */
  function feed(gap){
    if(gap>1500)return;
    gaps.push(gap);spent+=gap;if(gaps.length<14&&(gaps.length<5||spent<1000))return;
    var mid=middle(gaps);gaps=[];spent=0;
    if(mid<beat)beat=Math.max(4,mid); /* 省电模式关掉了，屏幕变快 */
    var slow=mid>beat*1.7,awful=slow&&mid>50&&!window.softGL,low=o.density()<=LOW;
    if(awful&&low){if(++stuck>1)o.giveUp();return}
    stuck=0;
    if(trial){
      if(mid>trial.mid*.85){
        if(awful){me.sharp=LOW;return}
        /* 降了也没变快：恢复原来的精度，重新量屏幕，过一阵才再试，一次比一次久 */
        me.sharp=trial.sharp;quiet=performance.now()+pause;pause=Math.min(8e4,pause*2);listen();
      }
      trial=null;return;
    }
    if(slow&&!low&&performance.now()>quiet){trial={mid:mid,sharp:me.sharp};me.sharp=o.density()>1?1:LOW}
  }
  return me;
}
