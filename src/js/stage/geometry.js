/* 模型由哪些长方体组成：b 是两个对角，d 是拆开时往哪边移，g 是第几组。单位是毫米示意 */
var L=210,W=130,H=15;
export const parts=[];
function add(x0,y0,z0,x1,y1,z1,dx,dy,dz,o){parts.push(Object.assign({b:[x0,y0,z0,x1,y1,z1],d:[dx,dy,dz]},o||{}))}
add(-L/2+6,-W/2+6,0,L/2-6,W/2-6,2,0,0,-46,{ribs:1,g:2});
add(-L/2,-W/2,0,L/2,-W/2+9,H,0,-40,0,{holes:9});add(-L/2,W/2-9,0,L/2,W/2,H,0,40,0,{holes:9});
add(-L/2,-W/2+9,0,-L/2+9,W/2-9,H,-48,0,0,{holes:6});add(L/2-9,-W/2+9,0,L/2,W/2-9,H,48,0,0,{holes:6});
[-66,-33,0,33,66].forEach(function(x,i){add(x-2.5,-W/2+9,2,x+2.5,W/2-9,12,0,0,24+4*Math.abs(i-2),{holes:4,g:1})});
[-78,-39,0,39,78].forEach(function(x){[-1,1].forEach(function(s){
  add(x-7,s>0?W/2:-W/2-9,3,x+7,s>0?W/2+9:-W/2,8,0,s*58,0,{lug:1})})});
