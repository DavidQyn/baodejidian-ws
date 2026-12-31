/* 材质表：底色（线性）、金属度、粗糙度、拉丝强度（0 没有，1 最强） */
export const MATERIAL={
  rail:  {color:[.905,.913,.922],metal:1,rough:.27,brush:.75}, /* 边框：拉丝铝型材 */
  member:{color:[.925,.930,.936],metal:1,rough:.21,brush:.55}, /* 横梁：更细的拉丝铝 */
  plate: {color:[.640,.655,.685],metal:1,rough:.38,brush:.35}, /* 底板：轧制铝板 */
  lug:   {color:[.930,.932,.935],metal:1,rough:.17,brush:.15}, /* 安装耳：机加工面 */
  cut:   {color:[.940,.942,.945],metal:1,rough:.13,brush:0},   /* 沉孔的倒角 */
  bore:  {color:[.018,.019,.021],metal:0,rough:.70,brush:0}    /* 孔的内部 */
};
export const KINDS=['rail','member','plate','lug','cut','bore'];
