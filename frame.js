/* 电池包外框架示意图：用长方体拼成，画在 canvas 上，不是客户产品图纸 */
(function(){
  var cv=document.getElementById('frame'),btn=document.getElementById('open');
  var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function mix(a,b,t){return a+(b-a)*t}
  var L=210,W=130,H=15,parts=[];
  function add(x0,y0,z0,x1,y1,z1,dx,dy,dz,o){parts.push(Object.assign({b:[x0,y0,z0,x1,y1,z1],d:[dx,dy,dz]},o||{}))}
  add(-L/2+6,-W/2+6,0,L/2-6,W/2-6,2,0,0,-46,{ribs:1});
  add(-L/2,-W/2,0,L/2,-W/2+9,H,0,-40,0,{holes:9});add(-L/2,W/2-9,0,L/2,W/2,H,0,40,0,{holes:9});
  add(-L/2,-W/2+9,0,-L/2+9,W/2-9,H,-48,0,0,{holes:6});add(L/2-9,-W/2+9,0,L/2,W/2-9,H,48,0,0,{holes:6});
  [-66,-33,0,33,66].forEach(function(x,i){add(x-2.5,-W/2+9,2,x+2.5,W/2-9,12,0,0,24+4*Math.abs(i-2),{holes:4})});
  [-78,-39,0,39,78].forEach(function(x){[-1,1].forEach(function(s){
    add(x-7,s>0?W/2:-W/2-9,3,x+7,s>0?W/2+9:-W/2,8,0,s*58,0,{lug:1})})});
  var ctx=cv.getContext('2d'),vw,vh;
  function size(){var d=Math.min(devicePixelRatio||1,2);vw=cv.clientWidth;vh=cv.clientHeight;cv.width=vw*d;cv.height=vh*d;ctx.setTransform(d,0,0,d,0,0)}
  function render(open,turn){
    if(!vw)return;
    var yaw=mix(-.62,-.1,turn)+drag.a,tilt=Math.max(.22,Math.min(1.02,mix(.58,.8,open)+drag.b));
    var c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    var scale=Math.min(vw/284,vh/190)*mix(1,.64,open)*Math.min(1,vh/(vw/284*((Math.abs(s)*210+Math.abs(c)*150)*st*1.2+18))),cx=vw/2,cy=vh*.48,far=900;
    function P(x,y,z){var a=x*c-y*s,b=x*s+y*c,k=far/(far+b*ct-z*st);return[cx+a*scale*k,cy-(b*st+z*ct)*scale*k]}
    var eye=[-s*ct,-c*ct,st];
    var bs=parts.map(function(q){var b=q.b,d=q.d;return{q:q,b:[b[0]+d[0]*open,b[1]+d[1]*open,b[2]+d[2]*open,b[3]+d[0]*open,b[4]+d[1]*open,b[5]+d[2]*open]}});
    /* a 是否应先画：沿任一轴分开时，离眼睛远的先画 */
    function before(a,b){for(var i=2;i>=0;i--){
      if(a[i+3]<=b[i]+.01)return eye[i]>0;if(b[i+3]<=a[i]+.01)return eye[i]<0}return false}
    var left=bs.slice(),order=[];
    while(left.length){var n=left.findIndex(function(a){return left.every(function(b){return a===b||!before(b.b,a.b)})});order.push(left.splice(n<0?0:n,1)[0])}
    ctx.clearRect(0,0,vw,vh);
    function poly(pts){ctx.beginPath();pts.forEach(function(p,i){i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])});ctx.closePath()}
    function face(v,base,along){
      var g=ctx.createLinearGradient(v[0][0],v[0][1],v[along][0],v[along][1]);
      [0,.22,.45,.7,1].forEach(function(t,i){var k=base+[0,16,-10,20,-6][i]*Math.cos(yaw*2.4+i);k=Math.round(k);g.addColorStop(t,'rgb('+k+','+(k+1)+','+(k+4)+')')});
      ctx.fillStyle=g;poly(v);ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle='rgba(40,48,56,.35)';ctx.stroke();
    }
    function hole(x,y,z,r){var v=[];for(var i=0;i<14;i++){var a=i*Math.PI/7;v.push(P(x+r*Math.cos(a),y+r*Math.sin(a),z))}ctx.fillStyle='#17181a';poly(v);ctx.fill();ctx.lineWidth=.7;ctx.strokeStyle='rgba(255,255,255,.4)';ctx.stroke()}
    order.forEach(function(o){
      var b=o.b,x0=b[0],y0=b[1],z0=b[2],x1=b[3],y1=b[4],z1=b[5],q=o.q,long=x1-x0>y1-y0;
      var X=eye[0]>0?x1:x0,Y=eye[1]>0?y1:y0;
      face([P(X,y0,z0),P(X,y1,z0),P(X,y1,z1),P(X,y0,z1)],q.ribs?70:96,1);
      face([P(x0,Y,z0),P(x1,Y,z0),P(x1,Y,z1),P(x0,Y,z1)],q.ribs?82:128,1);
      face([P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)],q.ribs?112:196,long?1:3);
      if(q.ribs){ctx.lineWidth=1;for(var i=1;i<14;i++){var y=y0+(y1-y0)*i/14,a=P(x0+4,y,z1),e=P(x1-4,y,z1);ctx.strokeStyle=i%2?'rgba(0,0,0,.28)':'rgba(255,255,255,.12)';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(e[0],e[1]);ctx.stroke()}}
      if(q.lug)hole((x0+x1)/2,(y0+y1)/2,z1,2.4);
      if(q.holes)for(var j=0;j<q.holes;j++){var t=(j+.5)/q.holes;long?hole(mix(x0,x1,t),(y0+y1)/2,z1,1.3):hole((x0+x1)/2,mix(y0,y1,t),z1,1.1)}
    });
  }

  /* 鼠标拖动：a 左右转，b 上下倾斜；松手后按惯性慢慢停下 */
  var drag={a:0,b:0,va:0,vb:0,on:false};
  function coast(dt){
    if(drag.on)return false;
    var e=Math.exp(-4*dt);drag.a+=drag.va*(1-e)/4;drag.b+=drag.vb*(1-e)/4;drag.va*=e;drag.vb*=e;keep();
    if(Math.abs(drag.va)+Math.abs(drag.vb)<.01){drag.va=drag.vb=0;return false}return true;
  }
  function keep(){drag.b=Math.max(-.5,Math.min(.44,drag.b))}
  /* 临界阻尼弹簧：慢慢起步、慢慢停下、不回弹；中途再点一次会顺势折返。按时间算，高刷新率屏幕速度一样 */
  function spring(k){return{x:0,v:0,move:function(to,dt){var d=this.x-to,e=Math.exp(-k*dt),t=(this.v+k*d)*dt;this.v=(this.v-k*t)*e;this.x=to+(d+t)*e;
    if(Math.abs(this.x-to)<.0005&&Math.abs(this.v)<.005){this.x=to;this.v=0;return false}return true}}}
  var S=spring(7),R=spring(9),open=0,want=0,turn=0,running=false,last=0;
  function goal(){var r=cv.getBoundingClientRect();return still?0:Math.max(0,Math.min(1,(innerHeight*.35-r.top)/innerHeight))}
  function step(now){
    var dt=Math.min(.04,last?(now-last)/1000:.016),g=goal(),busy;last=now;
    if(still){open=want;turn=0}else{busy=S.move(want,dt);busy=R.move(g,dt)||busy;busy=coast(dt)||busy;open=S.x;turn=R.x}
    render(open,turn);
    if(busy)requestAnimationFrame(step);else{running=false;last=0}
  }
  function ask(){if(!running){running=true;requestAnimationFrame(step)}}
  function resize(){size();render(open,turn);ask()}
  addEventListener('resize',resize);addEventListener('scroll',ask,{passive:true});
  var px,py,pt;
  cv.addEventListener('pointerdown',function(e){
    if(e.button)return;
    drag.on=true;drag.va=drag.vb=0;px=e.clientX;py=e.clientY;pt=e.timeStamp;cv.setPointerCapture(e.pointerId);cv.classList.add('held');
  });
  cv.addEventListener('pointermove',function(e){
    if(!drag.on)return;
    var k=3.2/cv.clientWidth,dt=Math.max(.004,(e.timeStamp-pt)/1000),da=(e.clientX-px)*k*1.25,db=e.pointerType==='touch'?0:(e.clientY-py)*k;
    drag.a+=da;drag.b+=db;keep();
    drag.va=drag.va*.6+da/dt*.4;drag.vb=drag.vb*.6+db/dt*.4;px=e.clientX;py=e.clientY;pt=e.timeStamp;ask();
  });
  function drop(e){
    if(!drag.on)return;drag.on=false;cv.classList.remove('held');
    if(still||e.type!=='pointerup'||e.timeStamp-pt>80)drag.va=drag.vb=0; /* 停住再松手就不滑 */
    drag.va=Math.max(-7,Math.min(7,drag.va));drag.vb=Math.max(-4,Math.min(4,drag.vb));ask();
  }
  cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);
  cv.addEventListener('keydown',function(e){
    var m={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];
    if(m){e.preventDefault();drag.a+=m[0];drag.b+=m[1];keep();ask()}
  });
  btn.onclick=function(){want=want?0:1;btn.setAttribute('aria-pressed',String(!!want));ask()};
  resize();
})();
