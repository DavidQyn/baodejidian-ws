/* 没有 WebGL 时的平面画法。bs：移动后的长方体；P：投影；eye：视线方向 */
import {mix} from './motion.js';
export function draw2d(ctx,bs,P,eye,yaw,cw,ch){
  /* a 是否应先画：沿任一轴分开时，离眼睛远的先画 */
  function before(a,b){for(var i=2;i>=0;i--){
    if(a[i+3]<=b[i]+.01)return eye[i]>0;if(b[i+3]<=a[i]+.01)return eye[i]<0}return false}
  var left=bs.slice(),order=[];
  while(left.length){var n=left.findIndex(function(a){return left.every(function(b){return a===b||!before(b.b,a.b)})});order.push(left.splice(n<0?0:n,1)[0])}
  ctx.clearRect(0,0,cw,ch);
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
