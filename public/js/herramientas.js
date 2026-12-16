/* ================= Herramientas de dibujo (estilo AutoCAD) ================= */
// historial · selección múltiple · portapapeles · referencias a objetos · orto · línea de comandos · muros, cotas, textos · catálogo de aparatos

/* ---------- historial: Ctrl+Z / Ctrl+Y ---------- */
const HIST={stack:[],i:-1,t:0,lock:false};
function histSnap(){const refs=[];const s=JSON.stringify(ST.P,(k,v)=>{if((k==='src'&&typeof v==='string'&&v.length>800)||(k==='walls3d'&&v&&typeof v==='object')){refs.push(v);return {__r:refs.length-1}}return v});return {s,refs,lv:ST.lv}}
function histReset(){if(!ST.P)return;HIST.stack=[histSnap()];HIST.i=0;HIST.t=0;histUI()}
function histPush(){if(HIST.lock||!ST.P)return;const now=Date.now(),e=histSnap();
 const typing=now-(HIST.inp||0)<80;
 if(typing&&HIST.lastTyping&&now-HIST.t<1200&&HIST.i===HIST.stack.length-1&&HIST.i>0)HIST.stack[HIST.i]=e;
 else{HIST.stack=HIST.stack.slice(0,HIST.i+1);HIST.stack.push(e);if(HIST.stack.length>80)HIST.stack.shift();HIST.i=HIST.stack.length-1}
 HIST.t=now;HIST.lastTyping=typing;histUI()}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#side,#side3'))HIST.inp=Date.now()},true);
function histRestore(e){HIST.lock=true;try{const P=JSON.parse(e.s,(k,v)=>v&&typeof v==='object'&&v.__r!==undefined&&Object.keys(v).length===1?e.refs[v.__r]:v);
  ST.P=P;if(!P.levels.some(l=>l.id===ST.lv))ST.lv=(P.levels.find(l=>l.id===e.lv)||P.levels[0]).id;ST.sel=null;ST.multi=[];
  ST.dirty=true;$('#saveSt').textContent='sin guardar';if(ST.R){ST.stale=true;updateStale()}
  renderLevels();renderSide();drawEd();if(ST.view==='modelo'&&typeof rebuild3DStatic==='function')rebuild3DStatic()}finally{HIST.lock=false}histUI()}
function undo(){if(HIST.i<=0){toast('No hay nada que deshacer');return}HIST.i--;histRestore(HIST.stack[HIST.i]);toast('Deshecho',1200)}
function redo(){if(HIST.i>=HIST.stack.length-1){toast('No hay nada que rehacer');return}HIST.i++;histRestore(HIST.stack[HIST.i]);toast('Rehecho',1200)}
function histUI(){const u=$('#btnUndo'),r=$('#btnRedo');if(u)u.disabled=HIST.i<=0;if(r)r.disabled=HIST.i>=HIST.stack.length-1}
{const _md=markDirty;markDirty=function(){_md();histPush()}}
{const _sp=setProject;setProject=function(P){_sp(P);ST.multi=[];ST.cmd=null;histReset()}}

/* ---------- objetos extra del plano: muros dibujados, cotas y textos ---------- */
const XT={wall:'wallsUser',dim:'dims',note:'notes'};
function hitExtra(l,mx,my,tol){
 const segD=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((mx-x1)*dx+(my-y1)*dy)/L2));return Math.hypot(x1+t*dx-mx,y1+t*dy-my)};
 for(const n of (l.notes||[]))if(Math.abs(mx-n.x)<Math.max(tol,(n.txt.length*0.09*(n.s||1))/2)&&Math.abs(my-n.y)<Math.max(tol,0.15*(n.s||1)))return {t:'note',id:n.id};
 for(const d of (l.dims||[])){const [a,b]=dimPts(d);if(segD(a[0],a[1],b[0],b[1])<tol)return {t:'dim',id:d.id}}
 for(const w of (l.wallsUser||[]))if(segD(w.x1,w.y1,w.x2,w.y2)<Math.max(tol,(w.t||0.15)/2))return {t:'wall',id:w.id};
 return null}
function itemOf2(l,h){if(!h)return null;if(XT[h.t])return (l[XT[h.t]]||[]).find(o=>o.id===h.id);return itemOf(l,h)}
function delExtra(l,h){if(XT[h.t]){l[XT[h.t]]=(l[XT[h.t]]||[]).filter(o=>o.id!==h.id);return true}return false}
function dimPts(d){const dx=d.x2-d.x1,dy=d.y2-d.y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,o=d.off||0;return [[d.x1+nx*o,d.y1+ny*o],[d.x2+nx*o,d.y2+ny*o],nx,ny]}

/* ---------- selección múltiple ---------- */
ST.multi=[];
const hkey=h=>h.t+':'+h.id;
function selection(){const m=ST.multi&&ST.multi.length?ST.multi:(ST.sel?[ST.sel]:[]);const seen=new Set();return m.filter(h=>{const k=hkey(h);if(seen.has(k))return false;seen.add(k);return true})}
function selClick(h,e){if(e&&e.shiftKey){const cur=selection();if(!h){ST.sel=cur[0]||null;return}const k=hkey(h);const has=cur.some(x=>hkey(x)===k);ST.multi=has?cur.filter(x=>hkey(x)!==k):cur.concat([h]);ST.sel=has?(ST.multi[0]||null):h;return}
 if(h&&ST.multi.length>1&&ST.multi.some(x=>hkey(x)===hkey(h))){ST.sel=h;return}ST.multi=[];ST.sel=h}
const isSel=h=>selection().some(x=>hkey(x)===hkey(h));
function inWindow(l,x0,y0,x1,y1,crossing){const ax=Math.min(x0,x1),bx=Math.max(x0,x1),ay=Math.min(y0,y1),by=Math.max(y0,y1),out=[];
 const inP=(x,y)=>x>=ax&&x<=bx&&y>=ay&&y<=by;const ovR=(a,b,c,d)=>crossing?!(c<ax||a>bx||d<ay||b>by):(a>=ax&&c<=bx&&b>=ay&&d<=by);
 const seg=(x1,y1,x2,y2)=>crossing?(inP(x1,y1)||inP(x2,y2)||ovR(Math.min(x1,x2),Math.min(y1,y2),Math.max(x1,x2),Math.max(y1,y2))):(inP(x1,y1)&&inP(x2,y2));
 l.rooms.forEach(r=>{if(ovR(r.x0,r.y0,r.x1,r.y1))out.push({t:'room',id:r.id})});
 l.fixtures.forEach(f=>{if(inP(f.x,f.y))out.push({t:'fx',id:f.id})});
 (l.openings||[]).forEach(o=>{if(seg(o.x0,o.y0,o.x1,o.y1))out.push({t:'op',id:o.id})});
 (l.stairs||[]).forEach(s=>{if(ovR(s.x0,s.y0,s.x1,s.y1))out.push({t:'stair',id:s.id})});
 (l.wallsUser||[]).forEach(w=>{if(seg(w.x1,w.y1,w.x2,w.y2))out.push({t:'wall',id:w.id})});
 (l.dims||[]).forEach(d=>{if(seg(d.x1,d.y1,d.x2,d.y2))out.push({t:'dim',id:d.id})});
 (l.notes||[]).forEach(n=>{if(inP(n.x,n.y))out.push({t:'note',id:n.id})});
 for(const [k,p] of ptList(l))if(inP(p.x,p.y))out.push({t:'pt',id:k});
 return out}

/* ---------- transformaciones genéricas ---------- */
function xfItem(it,t,fn,rotDeg,mirror){const r2=v=>+v.toFixed(3);
 if(t==='room'||t==='stair'){const a=fn(it.x0,it.y0),b=fn(it.x1,it.y1);it.x0=r2(Math.min(a[0],b[0]));it.x1=r2(Math.max(a[0],b[0]));it.y0=r2(Math.min(a[1],b[1]));it.y1=r2(Math.max(a[1],b[1]));
  if(t==='stair'&&(rotDeg||mirror)){const v={'-y':[0,-1],'y':[0,1],'x':[1,0],'-x':[-1,0]}[it.dir||'-y'];const o=fn(0,0),p=fn(v[0],v[1]);const d=[Math.round(p[0]-o[0]),Math.round(p[1]-o[1])];it.dir=d[0]>0?'x':d[0]<0?'-x':d[1]>0?'y':'-y'}}
 else if(t==='op'){const a=fn(it.x0,it.y0),b=fn(it.x1,it.y1);it.x0=r2(a[0]);it.y0=r2(a[1]);it.x1=r2(b[0]);it.y1=r2(b[1])}
 else if(t==='wall'||t==='dim'){const a=fn(it.x1,it.y1),b=fn(it.x2,it.y2);it.x1=r2(a[0]);it.y1=r2(a[1]);it.x2=r2(b[0]);it.y2=r2(b[1]);if(mirror&&t==='dim')it.off=-(it.off||0)}
 else{const a=fn(it.x,it.y);it.x=r2(a[0]);it.y=r2(a[1]);if(t==='fx'){if(rotDeg)it.rot=((it.rot||0)+rotDeg+360)%360;if(mirror)it.rot=(mirror==='h'?(180-(it.rot||0)):(360-(it.rot||0))+360)%360}}}
function selItems(l){return selection().map(h=>({h,it:itemOf2(l,h)})).filter(o=>o.it)}
function addCopy(l,h,it){const c=clone(it);c.id=uid(h.t==='room'?'r':h.t==='fx'?'f':h.t==='op'?'o':h.t==='stair'?'e':h.t==='wall'?'w':h.t==='dim'?'d':'n');
 if(h.t==='pt'){if(String(h.id)==='ducto'||String(h.id).startsWith('sh:')){(ST.P.shafts=ST.P.shafts||[]).push(c);return {t:'pt',id:'sh:'+(ST.P.shafts.length-1)}}return null}
 const arr=h.t==='room'?'rooms':h.t==='fx'?'fixtures':h.t==='op'?'openings':h.t==='stair'?'stairs':XT[h.t];(l[arr]=l[arr]||[]).push(c);return {t:h.t,id:c.id}}
function delSelection(){const l=curLv(),s=selection();if(!s.length)return;s.forEach(h=>{if(!delExtra(l,h))delItem(h)});ST.sel=null;ST.multi=[];markDirty();renderSide();drawEd();toast(`${s.length} objeto${s.length>1?'s':''} borrado${s.length>1?'s':''}`,1400)}
function moveSel(drag,dx,dy){const l=curLv();const list=drag.group||[{h:drag.h,it:drag.it,o:drag.orig}];
 for(const g of list){const o=g.o,it=g.it;if(!it)continue;const t=g.h.t;
  if(t==='room'||t==='op'||t==='stair'){it.x0=+(o.x0+dx).toFixed(3);it.x1=+(o.x1+dx).toFixed(3);it.y0=+(o.y0+dy).toFixed(3);it.y1=+(o.y1+dy).toFixed(3)}
  else if(t==='wall'||t==='dim'){it.x1=+(o.x1+dx).toFixed(3);it.x2=+(o.x2+dx).toFixed(3);it.y1=+(o.y1+dy).toFixed(3);it.y2=+(o.y2+dy).toFixed(3)}
  else{it.x=+(o.x+dx).toFixed(3);it.y=+(o.y+dy).toFixed(3)}}}
function startMoveGroup(drag){const l=curLv();const s=selection();if(s.length>1&&s.some(h=>hkey(h)===hkey(drag.h)))drag.group=s.map(h=>{const it=itemOf2(l,h);return {h,it,o:clone(it)}}).filter(g=>g.it)}

/* ---------- portapapeles: Ctrl+C / Ctrl+X / Ctrl+V ---------- */
let CLIP=null;
function copySel(cut){const l=curLv(),items=selItems(l).filter(o=>o.h.t!=='pt'||String(o.h.id)==='ducto'||String(o.h.id).startsWith('sh:'));if(!items.length){toast('Selecciona algo para copiar');return}
 // al copiar un ambiente se llevan los aparatos que tiene adentro
 const extra=[];items.filter(o=>o.h.t==='room').forEach(o=>{l.fixtures.forEach(f=>{if(f.x>=o.it.x0&&f.x<=o.it.x1&&f.y>=o.it.y0&&f.y<=o.it.y1&&!items.some(q=>q.h.t==='fx'&&q.h.id===f.id)&&!extra.some(q=>q.h.id===f.id))extra.push({h:{t:'fx',id:f.id},it:f})})});
 const all=items.concat(extra);const bb=bbItems(all);CLIP={items:all.map(o=>({h:o.h,it:clone(o.it)})),c:[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2],n:0};
 if(cut){all.forEach(o=>{if(!delExtra(l,o.h))delItem(o.h)});ST.sel=null;ST.multi=[];markDirty();renderSide();drawEd()}
 toast(`${all.length} objeto${all.length>1?'s':''} ${cut?'cortado':'copiado'}${all.length>1?'s':''}. Ctrl+V para pegar${cut?'':' (también en otro nivel)'}.`,2200)}
function bbItems(list){let a=[1e9,1e9,-1e9,-1e9];const e=(x,y)=>{a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)};
 list.forEach(({h,it})=>{if(it.x0!==undefined){e(it.x0,it.y0);e(it.x1,it.y1)}else if(it.x1!==undefined){e(it.x1,it.y1);e(it.x2,it.y2)}else e(it.x,it.y)});return a}
function pasteClip(at){if(!CLIP){toast('El portapapeles está vacío');return}const l=curLv();CLIP.n++;
 const tgt=at||(ST.cur&&ST.view==='plano'?ST.cur:[CLIP.c[0]+0.5*CLIP.n,CLIP.c[1]+0.5*CLIP.n]);const dx=snap(tgt[0]-CLIP.c[0]),dy=snap(tgt[1]-CLIP.c[1]);const out=[];
 CLIP.items.forEach(o=>{const c=clone(o.it);xfItem(c,o.h.t,(x,y)=>[x+dx,y+dy]);const h=addCopy(l,o.h,c);if(h)out.push(h)});
 ST.multi=out;ST.sel=out[0]||null;markDirty();renderSide();drawEd();toast(`${out.length} objeto${out.length>1?'s':''} pegado${out.length>1?'s':''} en ${l.name}`,1600)}

/* ---------- referencias a objetos (REFENT) y orto ---------- */
ST.osnap=true;ST.ortho=false;
function snapCands(l){const c=[];const E=(x,y,k)=>c.push([x,y,k]);
 l.rooms.forEach(r=>{E(r.x0,r.y0,'end');E(r.x1,r.y0,'end');E(r.x1,r.y1,'end');E(r.x0,r.y1,'end');E((r.x0+r.x1)/2,r.y0,'mid');E((r.x0+r.x1)/2,r.y1,'mid');E(r.x0,(r.y0+r.y1)/2,'mid');E(r.x1,(r.y0+r.y1)/2,'mid')});
 (l.wallsUser||[]).forEach(w=>{E(w.x1,w.y1,'end');E(w.x2,w.y2,'end');E((w.x1+w.x2)/2,(w.y1+w.y2)/2,'mid')});
 (l.openings||[]).forEach(o=>{E(o.x0,o.y0,'end');E(o.x1,o.y1,'end')});(l.stairs||[]).forEach(s=>{E(s.x0,s.y0,'end');E(s.x1,s.y1,'end');E(s.x1,s.y0,'end');E(s.x0,s.y1,'end')});
 l.fixtures.forEach(f=>E(f.x,f.y,'cen'));(l.dims||[]).forEach(d=>{E(d.x1,d.y1,'end');E(d.x2,d.y2,'end')});
 for(const [k,p] of ptList(l))E(p.x,p.y,'cen');return c}
function nearestEdge(l,mx,my){let best=null;const tst=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((mx-x1)*dx+(my-y1)*dy)/L2)),px=x1+t*dx,py=y1+t*dy,d=Math.hypot(px-mx,py-my);if(!best||d<best[2])best=[px,py,d,Math.abs(dy)<1e-6?'h':Math.abs(dx)<1e-6?'v':'']};
 l.rooms.forEach(r=>{tst(r.x0,r.y0,r.x1,r.y0);tst(r.x1,r.y0,r.x1,r.y1);tst(r.x1,r.y1,r.x0,r.y1);tst(r.x0,r.y1,r.x0,r.y0)});(l.wallsUser||[]).forEach(w=>tst(w.x1,w.y1,w.x2,w.y2));return best}
function snapPt(mx,my,from){const l=curLv();let x=mx,y=my,kind=null;
 if(ST.ortho&&from){if(Math.abs(mx-from[0])>=Math.abs(my-from[1]))y=from[1];else x=from[0]}
 if(ST.osnap&&l){const tol=12*DPR/ST.cam.k;let best=null,bd=tol;for(const [cx,cy,k] of snapCands(l)){const d=Math.hypot(cx-x,cy-y);if(d<bd||(d<bd*1.05&&best&&k==='end'&&best[2]!=='end')){bd=d;best=[cx,cy,k]}}
  if(best){x=best[0];y=best[1];kind=best[2];if(ST.ortho&&from){if(Math.abs(mx-from[0])>=Math.abs(my-from[1]))y=from[1];else x=from[0]}}
  else{const e=nearestEdge(l,x,y);if(e&&e[2]<tol*0.7){x=e[0];y=e[1];kind='near';
   // sobre el borde, la otra coordenada sigue la grilla de 5 cm (así las medidas quedan redondas)
   if(e[3]==='h')x=snap(x);else if(e[3]==='v')y=snap(y)}}}
 if(!kind){x=snap(x);y=snap(y)}ST.snapMark=kind?[x,y,kind]:null;return [+x.toFixed(3),+y.toFixed(3)]}

/* ---------- símbolos de aparatos a escala real ---------- */
function fxSize(f){const s=FXSYM[f.type]||[.4,.4];const r=((f.rot||0)%180+180)%180;return r===90?[s[1],s[0]]:s}
function fxHit(f,mx,my,tol){const [w,d]=fxSize(f);return Math.abs(mx-f.x)<=Math.max(tol*1.2,w/2)&&Math.abs(my-f.y)<=Math.max(tol*1.2,d/2)}
// dibuja el símbolo en coordenadas locales (metros, frente hacia +y: la espalda va contra el muro en -y)
function fxPath(c,t,w,d){const R=(x,y,a,b)=>c.rect(x,y,a,b),E=(x,y,rx,ry)=>{c.moveTo(x+rx,y);c.ellipse(x,y,rx,ry,0,0,Math.PI*2)},C=(x,y,r)=>E(x,y,r,r),L=(a,b,x,y)=>{c.moveTo(a,b);c.lineTo(x,y)};const hw=w/2,hd=d/2;
 switch(t){
  case 'wc':R(-hw,-hd,w,.2);E(0,-hd+.2+.25,.18,.25);break;
  case 'urinario':R(-hw,-hd,w,.1);E(0,-hd+.12+.1,.16,.12);break;
  case 'bidet':E(0,0,hw*.9,hd*.9);C(0,-hd*.4,.03);break;
  case 'lav':R(-hw,-hd,w,d);E(0,.03,hw*.7,hd*.6);C(0,-hd+.08,.02);break;
  case 'lav_doble':R(-hw,-hd,w,d);E(-w/4,.03,w/6,hd*.6);E(w/4,.03,w/6,hd*.6);break;
  case 'ducha':R(-hw,-hd,w,d);L(-hw,-hd,hw,hd);L(hw,-hd,-hw,hd);C(0,0,.05);break;
  case 'tina':R(-hw,-hd,w,d);c.roundRect?c.roundRect(-hw+.08,-hd+.08,w-.16,d-.16,.18):R(-hw+.08,-hd+.08,w-.16,d-.16);C(hw-.25,0,.04);break;
  case 'lavaplatos':R(-hw,-hd,w,d);R(-hw+.06,-hd+.08,w/2-.09,d-.14);R(.03,-hd+.08,w/2-.09,d-.14);break;
  case 'lavadero':case 'lavadero_doble':R(-hw,-hd,w,d);if(t==='lavadero')R(-hw+.06,-hd+.06,w-.12,d-.12);else{R(-hw+.05,-hd+.06,w/2-.08,d-.12);R(.03,-hd+.06,w/2-.08,d-.12)}break;
  case 'lavadora':case 'secadora':R(-hw,-hd,w,d);C(0,.03,Math.min(hw,hd)*.65);break;
  case 'lavavajillas':R(-hw,-hd,w,d);L(-hw,-hd+.1,hw,-hd+.1);L(-hw+.1,hd-.1,hw-.1,hd-.1);break;
  case 'cocina':R(-hw,-hd,w,d);[[-.14,-.12],[.14,-.12],[-.14,.14],[.14,.14]].forEach(([a,b])=>C(a,b,.09));break;
  case 'horno':R(-hw,-hd,w,d);R(-hw+.08,-hd+.08,w-.16,d-.16);break;
  case 'refrigerador':R(-hw,-hd,w,d);L(-hw,0,hw,0);break;
  case 'terma':C(0,0,hw*.95);C(0,0,hw*.45);break;
  case 'calefont':R(-hw,-hd,w,d);C(0,.02,.06);break;
  case 'extractor':R(-hw,-hd,w,d);L(-hw,-hd,hw,hd);L(hw,-hd,-hw,hd);break;
  case 'sumidero':R(-hw,-hd,w,d);L(-hw,0,hw,0);L(0,-hd,0,hd);break;
  case 'llave_jardin':C(0,0,hw*.6);L(0,-hd,0,hd);break;
  case 'bebedero':R(-hw,-hd,w,d);E(0,.03,hw*.6,hd*.5);break;
  case 'aire_ac':R(-hw,-hd,w,d);L(-hw+.05,hd-.06,hw-.05,hd-.06);break;
  case 'bomba':C(0,0,hw*.9);L(-hw*.5,hd*.4,0,-hd*.5);L(0,-hd*.5,hw*.5,hd*.4);break;
  case 'toma_extra':C(0,.02,.06);L(-.09,-.06,-.09,.1);L(.09,-.06,.09,.1);break;
  case 'luminaria':C(0,0,hw*.9);L(-hw*.64,-hd*.64,hw*.64,hd*.64);L(hw*.64,-hd*.64,-hw*.64,hd*.64);break;
  default:R(-hw,-hd,w,d)}}
function drawFixture(f,sel,k){const [x,y]=M2S(f.x,f.y);const s0=FXSYM[f.type]||[.4,.4];const big=s0[0]*k>18*DPR;
 const col=sel?css('--brand'):(FX_COL[f.type]||'#cfd8e1');
 if(big){ctx.save();ctx.translate(x,y);ctx.rotate((f.rot||0)*Math.PI/180);ctx.scale(k,k);ctx.beginPath();fxPath(ctx,f.type,s0[0],s0[1]);ctx.fillStyle='rgba(13,20,27,.55)';ctx.fill();
  ctx.lineWidth=(sel?2.2:1.3)*DPR/k;ctx.strokeStyle=col;ctx.stroke();ctx.restore();
  if(k*s0[0]>46*DPR){ctx.fillStyle=col;ctx.font=`600 ${9*DPR}px "IBM Plex Mono",monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=.75;ctx.fillText(FX[f.type].ab,x,y+Math.max(s0[1],s0[0])*k*0.5+8*DPR);ctx.globalAlpha=1;ctx.textBaseline='alphabetic'}}
 else{const fsz=Math.max(7,Math.min(14,k/DPR*0.22))*DPR,s=fsz*1.1;ctx.fillStyle='rgba(13,20,27,.9)';ctx.strokeStyle=col;ctx.lineWidth=(sel?2.2:1.4)*DPR;ctx.beginPath();
  if(f.type==='terma'||f.type==='extractor'||f.type==='lavadora')ctx.arc(x,y,s,0,7);else ctx.rect(x-s,y-s,2*s,2*s);ctx.fill();ctx.stroke();
  ctx.fillStyle=col;ctx.font=`600 ${fsz*0.8}px "IBM Plex Mono",monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(FX[f.type].ab,x,y+0.5);ctx.textBaseline='alphabetic'}}
// coloca el aparato con la espalda contra el muro más cercano del ambiente
function autoPlaceFx(l,f){const r=l.rooms.find(q=>f.x>=q.x0&&f.x<=q.x1&&f.y>=q.y0&&f.y<=q.y1);if(!r||ST.fxRot!=null)return;const s=FXSYM[f.type]||[.4,.4];
 const ds=[[f.y-r.y0,0],[r.x1-f.x,90],[r.y1-f.y,180],[f.x-r.x0,270]].sort((a,b)=>a[0]-b[0])[0];if(ds[0]>0.9)return;f.rot=ds[1];const m=s[1]/2+0.02;
 if(ds[1]===0)f.y=+(r.y0+m).toFixed(3);if(ds[1]===180)f.y=+(r.y1-m).toFixed(3);if(ds[1]===90)f.x=+(r.x1-m).toFixed(3);if(ds[1]===270)f.x=+(r.x0+m).toFixed(3)}

/* ---------- dibujo extra sobre el plano ---------- */
function drawEdExtra(l){const k=ST.cam.k,sel=selection();const sk=new Set(sel.map(hkey));
 // muros dibujados
 (l.wallsUser||[]).forEach(w=>{const t=w.t||0.15,dx=w.x2-w.x1,dy=w.y2-w.y1,L=Math.hypot(dx,dy)||1,nx=-dy/L*t/2,ny=dx/L*t/2;const P=[[w.x1+nx,w.y1+ny],[w.x2+nx,w.y2+ny],[w.x2-nx,w.y2-ny],[w.x1-nx,w.y1-ny]].map(p=>M2S(...p));
  ctx.beginPath();ctx.moveTo(...P[0]);P.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=sk.has('wall:'+w.id)?'rgba(105,179,255,.55)':'rgba(190,204,218,.62)';ctx.fill();ctx.strokeStyle=sk.has('wall:'+w.id)?css('--brand'):'rgba(230,238,245,.9)';ctx.lineWidth=1*DPR;ctx.stroke()});
 // cotas
 (l.dims||[]).forEach(d=>{const [a,b,nx,ny]=dimPts(d);const A=M2S(...a),B=M2S(...b),A0=M2S(d.x1,d.y1),B0=M2S(d.x2,d.y2);const on=sk.has('dim:'+d.id);ctx.strokeStyle=on?css('--brand'):'rgba(240,200,74,.9)';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1*DPR;
  ctx.beginPath();ctx.moveTo(...A0);ctx.lineTo(A[0]+nx*4*DPR,A[1]+ny*4*DPR);ctx.moveTo(...B0);ctx.lineTo(B[0]+nx*4*DPR,B[1]+ny*4*DPR);ctx.moveTo(...A);ctx.lineTo(...B);ctx.stroke();
  [A,B].forEach(p=>{ctx.beginPath();ctx.moveTo(p[0]-4*DPR,p[1]+4*DPR);ctx.lineTo(p[0]+4*DPR,p[1]-4*DPR);ctx.stroke()});
  const L=Math.hypot(d.x2-d.x1,d.y2-d.y1);let ang=Math.atan2(B[1]-A[1],B[0]-A[0]);if(ang>Math.PI/2||ang<-Math.PI/2)ang+=Math.PI;ctx.save();ctx.translate((A[0]+B[0])/2,(A[1]+B[1])/2);ctx.rotate(ang);ctx.font=`${10.5*DPR}px "IBM Plex Mono",monospace`;ctx.textAlign='center';ctx.fillText(fmt(L,2),0,-4*DPR);ctx.restore()});
 // textos
 (l.notes||[]).forEach(n=>{const [x,y]=M2S(n.x,n.y);ctx.fillStyle=sk.has('note:'+n.id)?css('--brand'):'rgba(235,242,248,.95)';ctx.font=`600 ${Math.max(9,Math.min(28,(n.s||1)*0.22*k/DPR))*DPR}px "IBM Plex Sans",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.txt,x,y);ctx.textBaseline='alphabetic'});
 // selección múltiple
 if(sel.length>1){ctx.save();ctx.strokeStyle=css('--brand');ctx.setLineDash([4*DPR,3*DPR]);ctx.lineWidth=1.4*DPR;sel.forEach(h=>{const it=itemOf2(l,h);if(!it)return;const b=bbItems([{h,it}]);const p=Math.max(4*DPR,0);const [ax,ay]=M2S(b[0],b[1]),[bx,by]=M2S(b[2],b[3]);ctx.strokeRect(ax-p,ay-p,bx-ax+2*p,by-ay+2*p)});ctx.restore()}
 // ventana de selección
 if(drag&&drag.mode==='win'){const [ax,ay]=M2S(drag.x0,drag.y0),[bx,by]=M2S(drag.x1,drag.y1);const cross=drag.x1<drag.x0;ctx.save();ctx.fillStyle=cross?'rgba(70,194,138,.10)':'rgba(105,179,255,.10)';ctx.strokeStyle=cross?'#46c28a':css('--brand');if(cross)ctx.setLineDash([6*DPR,4*DPR]);ctx.lineWidth=1.2*DPR;ctx.fillRect(ax,ay,bx-ax,by-ay);ctx.strokeRect(ax,ay,bx-ax,by-ay);ctx.restore()}
 // comando en curso
 if(ST.cmd)drawCmd(l);
 // marca de referencia a objeto
 if(ST.snapMark&&(ST.cmd||drag&&(drag.mode==='new'||drag.mode==='corner'||drag.mode==='move'))){const [x,y]=M2S(ST.snapMark[0],ST.snapMark[1]),s=6*DPR;ctx.save();ctx.strokeStyle='#46c28a';ctx.lineWidth=2*DPR;ctx.beginPath();
  if(ST.snapMark[2]==='end')ctx.rect(x-s,y-s,2*s,2*s);else if(ST.snapMark[2]==='mid'){ctx.moveTo(x,y-s);ctx.lineTo(x+s,y+s);ctx.lineTo(x-s,y+s);ctx.closePath()}else if(ST.snapMark[2]==='cen')ctx.arc(x,y,s,0,7);else{ctx.moveTo(x-s,y-s);ctx.lineTo(x+s,y+s);ctx.moveTo(x+s,y-s);ctx.lineTo(x-s,y+s)}ctx.stroke();ctx.restore()}}

/* ---------- línea de comandos ---------- */
const CMDS={
 MURO:{a:['MU','W','L','LINEA','LÍNEA'],n:'Muro',d:'Dibuja muros por tramos (clic a clic o escribiendo la longitud).'},
 RECTANGULO:{a:['REC','RECT','A','AMBIENTE'],n:'Ambiente rectangular',d:'Dos esquinas o escribe ancho,largo.'},
 POLIAMBIENTE:{a:['PL','POL','POLILINEA','POLILÍNEA'],n:'Ambiente por contorno',d:'Contorno ortogonal (en L, en U…) clic a clic; C para cerrar.'},
 MOVER:{a:['M','MOVE'],n:'Mover',d:'Punto base y destino (o escribe dx,dy).'},
 COPIAR:{a:['CO','CP','COPY'],n:'Copiar',d:'Punto base y uno o varios destinos.'},
 GIRAR:{a:['RO','ROTAR','ROTATE'],n:'Girar',d:'Punto base y ángulo (90, 180, 270).'},
 SIMETRIA:{a:['SI','MI','SIMETRÍA','MIRROR'],n:'Simetría',d:'Dos puntos del eje de simetría.'},
 MATRIZ:{a:['MA','AR','ARRAY'],n:'Matriz',d:'filas,columnas,dx,dy (ej. 1,4,3.5,0).'},
 BORRAR:{a:['E','B','SUPR','ERASE'],n:'Borrar',d:'Borra la selección.'},
 MEDIR:{a:['DI','DIST','MED'],n:'Medir distancia',d:'Dos puntos.'},
 COTA:{a:['COT','DIM','DLI','ACOTAR'],n:'Cota',d:'Dos puntos y la separación de la línea de cota.'},
 TEXTO:{a:['T','TX','TEXT'],n:'Texto',d:'Clic donde va y escribe el texto.'},
 APARATO:{a:['AP','CATALOGO','CATÁLOGO'],n:'Catálogo de aparatos',d:'Abre el catálogo.'},
 ESCALERA:{a:['ESC'],n:'Escalera',d:'Arrastra el rectángulo de la escalera.'},
 VANO:{a:['PUERTA','VENTANA','V'],n:'Puerta o ventana',d:'Arrastra sobre el muro.'},
 ZOOM:{a:['Z','ZE','ENCUADRE'],n:'Ajustar a la vista',d:''},
 DESHACER:{a:['U','H','UNDO'],n:'Deshacer',d:''},
 REHACER:{a:['REDO','RH'],n:'Rehacer',d:''},
 ORTO:{a:['OR','F8'],n:'Orto',d:'Activa o desactiva el modo ortogonal.'},
 REFENT:{a:['RF','OS','OSNAP','F3'],n:'Referencia a objetos',d:'Activa o desactiva el ajuste a extremos, puntos medios y centros.'},
 ESPESOR:{a:['ES'],n:'Espesor de muro',d:'Espesor por defecto de los muros (m).'},
 SELTODO:{a:['TODO','CTRL+A'],n:'Seleccionar todo',d:''}};
const CMD_ALIAS={};Object.entries(CMDS).forEach(([k,v])=>{CMD_ALIAS[k]=k;v.a.forEach(a=>CMD_ALIAS[a]=k)});
ST.wallT=0.15;
function cmdLog(t){ST.cmdLog=(ST.cmdLog||[]).concat([t]).slice(-3);const el=$('#cmdHist');if(el)el.innerHTML=ST.cmdLog.map(x=>`<div>${esc(x)}</div>`).join('')}
function cmdPrompt(){const el=$('#cmdPrompt');if(!el)return;const c=ST.cmd;el.textContent=c?c.prompt||CMDS[c.name].n+':':'Comando:'}
function needSel(name){const s=selection();if(s.length)return false;ST.cmd={name,step:'sel',prompt:`${CMDS[name].n}: selecciona objetos (clic, Mayús+clic o ventana) y pulsa Enter`};cmdPrompt();return true}
function runCmd(raw){const txt=String(raw||'').trim();const up=txt.toUpperCase();
 if(ST.cmd){cmdInput(txt);return}
 if(!up){if(ST.lastCmd)runCmd(ST.lastCmd);return}
 const name=CMD_ALIAS[up];if(!name){cmdLog(`Comando desconocido: ${txt}. Escribe ? para ver la lista.`);if(up==='?'||up==='AYUDA')showCmdHelp();return}
 ST.lastCmd=up;cmdLog(`Comando: ${CMDS[name].n}`);const l=curLv();
 switch(name){
  case 'ZOOM':fitView();drawEd();return;
  case 'DESHACER':undo();return;case 'REHACER':redo();return;
  case 'ORTO':ST.ortho=!ST.ortho;cmdLog(`Orto ${ST.ortho?'activado':'desactivado'}`);syncToggles();return;
  case 'REFENT':ST.osnap=!ST.osnap;cmdLog(`Referencia a objetos ${ST.osnap?'activada':'desactivada'}`);syncToggles();return;
  case 'APARATO':openCatalog();return;
  case 'ESCALERA':setTool('stair');return;case 'VANO':setTool('op');if(up==='VENTANA'||up==='PUERTA'){$('#opType').value=up.toLowerCase();}return;
  case 'SELTODO':selectAll();return;
  case 'BORRAR':if(needSel(name))return;delSelection();return;
  case 'ESPESOR':ST.cmd={name,step:'val',prompt:`Espesor de muro (m) <${ST.wallT}>:`};cmdPrompt();return;
  case 'MOVER':case 'COPIAR':case 'GIRAR':case 'SIMETRIA':if(needSel(name))return;ST.cmd={name,step:'base',prompt:name==='SIMETRIA'?'Primer punto del eje de simetría:':'Punto base:'};break;
  case 'MATRIZ':if(needSel(name))return;ST.cmd={name,step:'val',prompt:'Matriz: filas,columnas,dx,dy (ej. 1,3,4,0):'};break;
  case 'MURO':ST.cmd={name,step:'p1',pts:[],prompt:`Muro (espesor ${ST.wallT} m): primer punto (clic o x,y) · ES para cambiar el espesor`};break;
  case 'RECTANGULO':ST.cmd={name,step:'p1',prompt:'Primera esquina (clic o x,y en metros):'};break;
  case 'POLIAMBIENTE':ST.cmd={name,step:'p1',pts:[],prompt:'Contorno del ambiente: primer punto (clic o x,y · Orto activo):'};break;
  case 'MEDIR':ST.cmd={name,step:'p1',prompt:'Primer punto:'};break;
  case 'COTA':ST.cmd={name,step:'p1',prompt:'Origen de la primera línea de extensión:'};break;
  case 'TEXTO':ST.cmd={name,step:'p1',prompt:'Punto de inserción del texto:'};break}
 setTool('sel');cmdPrompt();drawEd()}
function cmdEnd(msg){if(msg)cmdLog(msg);ST.cmd=null;ST.snapMark=null;cmdPrompt();drawEd()}
function cmdInput(txt){const c=ST.cmd,l=curLv(),up=txt.toUpperCase();
 if(c.step==='sel'){if(!selection().length){cmdLog('No hay nada seleccionado');return}const n=c.name;ST.cmd=null;runCmd(n);return}
 if(c.name==='ESPESOR'){const v=parseFloat(txt.replace(',','.'));if(v>0.03&&v<1.5){ST.wallT=+v.toFixed(3);cmdEnd(`Espesor de muro: ${ST.wallT} m`)}else cmdEnd();return}
 if(c.name==='MURO'&&up==='ES'){ST.cmd={name:'ESPESOR',step:'val',prompt:`Espesor de muro (m) <${ST.wallT}>:`,back:c};cmdPrompt();return}
 if(c.name==='TEXTO'&&c.step==='txt'){if(txt){(l.notes=l.notes||[]).push({id:uid('n'),x:c.p[0],y:c.p[1],txt,s:1});markDirty()}cmdEnd();return}
 if(c.name==='MATRIZ'){const v=txt.split(/[ ,;x]+/).map(s=>parseFloat(s.replace(',','.')));if(v.length<4||v.some(isNaN)){cmdLog('Escribe filas,columnas,dx,dy');return}
  const [nr,nc,dx,dy]=v;const items=selItems(l);let n=0;for(let i=0;i<Math.max(1,nr|0);i++)for(let j=0;j<Math.max(1,nc|0);j++){if(!i&&!j)continue;items.forEach(o=>{const cp=clone(o.it);xfItem(cp,o.h.t,(x,y)=>[x+j*dx,y+i*dy]);if(addCopy(l,o.h,cp))n++})}
  markDirty();cmdEnd(`Matriz: ${n} copias`);return}
 if(!txt){// Enter: termina el comando o el paso
  if(c.name==='MURO'||c.name==='COPIAR')return cmdEnd();if(c.name==='POLIAMBIENTE')return closePoly();return cmdEnd()}
 if(c.name==='POLIAMBIENTE'&&(up==='C'||up==='CERRAR'))return closePoly();
 if(c.name==='MURO'&&(up==='C'||up==='CERRAR')&&c.pts.length>2){addWall(l,c.pts[c.pts.length-1],c.pts[0]);return cmdEnd('Muro cerrado')}
 // números: longitud en la dirección del cursor, o dx,dy relativos (@ opcional)
 const nums=txt.replace(/[@#]/g,'').split(/[ ,;x×]+/).map(s=>parseFloat(s.replace(',','.'))).filter(v=>!isNaN(v));
 const last=c.pts&&c.pts.length?c.pts[c.pts.length-1]:c.p;
 if(c.name==='GIRAR'&&c.step==='ang'&&nums.length){return doRotate(nums[0])}
 // primer punto (o con # delante): coordenadas absolutas x,y en metros
 if(nums.length>=2&&(!last||/^\s*#/.test(txt))){cmdPoint([+nums[0].toFixed(3),+nums[1].toFixed(3)],true);return}
 if(!last||!nums.length){cmdLog(last?'Entrada no válida':'Escribe la coordenada como x,y (por ejemplo 0,0) o haz clic en el plano');return}
 let p;if(nums.length>=2)p=[last[0]+nums[0],last[1]+nums[1]];else{const cur=ST.cur||[last[0]+1,last[1]];let dx=cur[0]-last[0],dy=cur[1]-last[1];if(ST.ortho||c.name==='POLIAMBIENTE'){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0}const L=Math.hypot(dx,dy)||1;p=[last[0]+dx/L*nums[0],last[1]+dy/L*nums[0]]}
 cmdPoint([+p[0].toFixed(3),+p[1].toFixed(3)],true)}
function addWall(l,a,b){if(Math.hypot(b[0]-a[0],b[1]-a[1])<0.05)return;(l.wallsUser=l.wallsUser||[]).push({id:uid('w'),x1:a[0],y1:a[1],x2:b[0],y2:b[1],t:ST.wallT});markDirty()}
function closePoly(){const c=ST.cmd,l=curLv();if(!c.pts||c.pts.length<3){cmdEnd('Contorno cancelado');return}const rects=orthoRects(c.pts);if(!rects.length){cmdEnd('El contorno no encierra área');return}
 const grp=uid('g'),name=`Ambiente ${l.rooms.length+1}`;const ids=[];rects.forEach(r=>{const o={id:uid('r'),name,type:'sala',x0:r[0],y0:r[1],x1:r[2],y1:r[3],ventana:false,grp};l.rooms.push(o);ids.push({t:'room',id:o.id})});
 ST.multi=ids;ST.sel=ids[0];markDirty();renderSide();cmdEnd(`Ambiente creado (${rects.length} parte${rects.length>1?'s':''}). Cámbiale nombre y tipo en el panel.`)}
// contorno ortogonal → rectángulos (celdas de la grilla de vértices, unidas por filas)
function orthoRects(pts){const xs=[...new Set(pts.map(p=>+p[0].toFixed(3)))].sort((a,b)=>a-b),ys=[...new Set(pts.map(p=>+p[1].toFixed(3)))].sort((a,b)=>a-b);
 const inside=(x,y)=>{let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c}return c};
 const out=[];let prev=new Map();
 for(let j=0;j<ys.length-1;j++){const runs=[];let i=0;while(i<xs.length-1){if(inside((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2)){let k=i;while(k<xs.length-1&&inside((xs[k]+xs[k+1])/2,(ys[j]+ys[j+1])/2))k++;runs.push([xs[i],xs[k]]);i=k}else i++}
  const cur=new Map();runs.forEach(([a,b])=>{const key=a+'|'+b;const p=prev.get(key);if(p){p[3]=ys[j+1];cur.set(key,p)}else{const r=[a,ys[j],b,ys[j+1]];out.push(r);cur.set(key,r)}});prev=cur}
 return out.filter(r=>r[2]-r[0]>0.05&&r[3]-r[1]>0.05)}
function doRotate(deg){const c=ST.cmd,l=curLv();const a=Math.round(deg/90)*90;if(!a){cmdEnd('Ángulo 0: sin cambios');return}const r=a*Math.PI/180,cs=Math.round(Math.cos(r)),sn=Math.round(Math.sin(r)),[bx,by]=c.base;
 selItems(l).forEach(o=>xfItem(o.it,o.h.t,(x,y)=>[bx+(x-bx)*cs-(y-by)*sn,by+(x-bx)*sn+(y-by)*cs],a));markDirty();cmdEnd(`Girado ${a}°${a!==deg?` (los ambientes giran en múltiplos de 90°)`:''}`)}
function cmdPoint(p,typed){const c=ST.cmd,l=curLv();
 switch(c.name){
  case 'MURO':if(!c.pts.length){c.pts.push(p);c.prompt='Siguiente punto (longitud, dx,dy · C cierra · Enter termina):'}else{addWall(l,c.pts[c.pts.length-1],p);c.pts.push(p)}break;
  case 'RECTANGULO':if(c.step==='p1'){c.p=p;c.step='p2';c.prompt='Otra esquina o ancho,largo:'}else{const x0=Math.min(c.p[0],p[0]),x1=Math.max(c.p[0],p[0]),y0=Math.min(c.p[1],p[1]),y1=Math.max(c.p[1],p[1]);
   if(x1-x0>=0.3&&y1-y0>=0.3){const r={id:uid('r'),name:`Ambiente ${l.rooms.length+1}`,type:'dormitorio',x0,y0,x1,y1,ventana:false};const gm=wallGap(l,r);l.rooms.push(r);if(gm)toast(gm,4500);ST.sel={t:'room',id:r.id};ST.multi=[];markDirty();renderSide();return cmdEnd(`Ambiente ${fmt(x1-x0)} × ${fmt(y1-y0)} m creado`)}return cmdEnd('Demasiado pequeño')}break;
  case 'POLIAMBIENTE':{if(c.pts.length>=3&&Math.hypot(p[0]-c.pts[0][0],p[1]-c.pts[0][1])<0.05)return closePoly();c.pts.push(p);c.prompt='Siguiente punto (longitud o dx,dy · C o clic en el inicio para cerrar):';break}
  case 'MEDIR':if(c.step==='p1'){c.p=p;c.step='p2';c.prompt='Segundo punto:'}else{const d=Math.hypot(p[0]-c.p[0],p[1]-c.p[1]),ang=Math.atan2(-(p[1]-c.p[1]),p[0]-c.p[0])*180/Math.PI;ST.measure=[c.p,p];cmdEnd(`Distancia ${fmt(d,3)} m · ΔX ${fmt(p[0]-c.p[0],2)} · ΔY ${fmt(p[1]-c.p[1],2)} · ángulo ${fmt((ang+360)%360,1)}°`);return}break;
  case 'COTA':if(c.step==='p1'){c.p=p;c.step='p2';c.prompt='Origen de la segunda línea de extensión:'}else if(c.step==='p2'){c.q=p;c.step='off';c.prompt='Ubicación de la línea de cota:'}else{const dx=c.q[0]-c.p[0],dy=c.q[1]-c.p[1],L=Math.hypot(dx,dy)||1,off=((p[0]-c.p[0])*(-dy/L)+(p[1]-c.p[1])*(dx/L));
   (l.dims=l.dims||[]).push({id:uid('d'),x1:c.p[0],y1:c.p[1],x2:c.q[0],y2:c.q[1],off:+off.toFixed(3)});markDirty();return cmdEnd(`Cota ${fmt(L,2)} m`)}break;
  case 'TEXTO':c.p=p;c.step='txt';c.prompt='Escribe el texto y pulsa Enter:';break;
  case 'MOVER':case 'COPIAR':if(c.step==='base'){c.base=p;c.step='to';c.prompt=`Segundo punto${c.name==='COPIAR'?' (Enter termina)':''}:`}else{const dx=+(p[0]-c.base[0]).toFixed(3),dy=+(p[1]-c.base[1]).toFixed(3),items=selItems(l);
   if(c.name==='MOVER'){items.forEach(o=>xfItem(o.it,o.h.t,(x,y)=>[x+dx,y+dy]));markDirty();return cmdEnd(`Movido ${fmt(dx,2)}, ${fmt(dy,2)} m`)}
   const out=[];items.forEach(o=>{const cp=clone(o.it);xfItem(cp,o.h.t,(x,y)=>[x+dx,y+dy]);const h=addCopy(l,o.h,cp);if(h)out.push(h)});markDirty();cmdLog(`Copiado a ${fmt(dx,2)}, ${fmt(dy,2)} m`)}break;
  case 'GIRAR':c.base=p;c.step='ang';c.prompt='Ángulo de giro (90, 180, 270) o clic para indicar dirección:';if(!typed){}break;
  case 'SIMETRIA':if(c.step==='base'){c.base=p;c.step='p2';c.prompt='Segundo punto del eje:'}else{const horiz=Math.abs(p[0]-c.base[0])>=Math.abs(p[1]-c.base[1]),[bx,by]=c.base;
   selItems(l).forEach(o=>xfItem(o.it,o.h.t,(x,y)=>horiz?[x,2*by-y]:[2*bx-x,y],0,horiz?'v':'h'));markDirty();return cmdEnd(`Simetría ${horiz?'horizontal':'vertical'}`)}break}
 if(c.name==='GIRAR'&&c.step==='ang'&&c.base&&p!==c.base&&!typed&&c.clicked){const a=Math.atan2(p[1]-c.base[1],p[0]-c.base[0])*180/Math.PI;return doRotate(a)}if(c.name==='GIRAR'&&c.step==='ang')c.clicked=true;
 cmdPrompt();drawEd()}
function cmdClick(mx,my){const c=ST.cmd;if(c.step==='sel')return false;const from=c.pts&&c.pts.length?c.pts[c.pts.length-1]:(c.base||c.p||c.q);let p=snapPt(mx,my,c.name==='POLIAMBIENTE'?from:(ST.ortho?from:null));
 if(c.name==='POLIAMBIENTE'&&from){if(Math.abs(p[0]-from[0])>=Math.abs(p[1]-from[1]))p=[p[0],from[1]];else p=[from[0],p[1]]}
 cmdPoint(p,false);return true}
function drawCmd(l){const c=ST.cmd,cur=ST.cur;if(!cur)return;ctx.save();ctx.strokeStyle=css('--brand');ctx.lineWidth=1.6*DPR;ctx.setLineDash([6*DPR,4*DPR]);
 const from=c.pts&&c.pts.length?c.pts[c.pts.length-1]:(c.step==='p2'||c.step==='to'||c.step==='off'||c.step==='ang'?(c.q&&c.step==='off'?c.q:c.base||c.p):null);
 let p=ST.curSnap||cur;if(from&&(ST.ortho||c.name==='POLIAMBIENTE')){if(Math.abs(p[0]-from[0])>=Math.abs(p[1]-from[1]))p=[p[0],from[1]];else p=[from[0],p[1]]}
 if(c.pts&&c.pts.length>1){ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(...M2S(...c.pts[0]));c.pts.slice(1).forEach(q=>ctx.lineTo(...M2S(...q)));ctx.stroke();ctx.setLineDash([6*DPR,4*DPR])}
 if(c.name==='RECTANGULO'&&c.step==='p2'){const [ax,ay]=M2S(...c.p),[bx,by]=M2S(...p);ctx.strokeRect(ax,ay,bx-ax,by-ay)}
 else if((c.name==='MOVER'||c.name==='COPIAR')&&c.step==='to'){const dx=p[0]-c.base[0],dy=p[1]-c.base[1];selItems(l).forEach(o=>{const b=bbItems([o]);const [ax,ay]=M2S(b[0]+dx,b[1]+dy),[bx,by]=M2S(b[2]+dx,b[3]+dy);ctx.strokeRect(ax-2,ay-2,bx-ax+4,by-ay+4)});ctx.beginPath();ctx.moveTo(...M2S(...c.base));ctx.lineTo(...M2S(...p));ctx.stroke()}
 else if(from){ctx.beginPath();ctx.moveTo(...M2S(...from));ctx.lineTo(...M2S(...p));ctx.stroke()}
 if(from&&c.name!=='RECTANGULO'){const d=Math.hypot(p[0]-from[0],p[1]-from[1]);const [x,y]=M2S(...p);ctx.setLineDash([]);ctx.fillStyle=css('--brand');ctx.font=`${11*DPR}px "IBM Plex Mono",monospace`;ctx.textAlign='left';ctx.fillText(`${fmt(d,2)} m`,x+10*DPR,y-10*DPR)}
 if(c.name==='RECTANGULO'&&c.step==='p2'){const [x,y]=M2S(...p);ctx.fillStyle=css('--brand');ctx.font=`${11*DPR}px "IBM Plex Mono",monospace`;ctx.textAlign='left';ctx.fillText(`${fmt(Math.abs(p[0]-c.p[0]))} × ${fmt(Math.abs(p[1]-c.p[1]))} m`,x+10*DPR,y-10*DPR)}
 ctx.restore()}
function drawMeasure(){if(!ST.measure)return;const [a,b]=ST.measure.map(p=>M2S(...p));ctx.save();ctx.strokeStyle='#f0c84a';ctx.lineWidth=1.5*DPR;ctx.setLineDash([3*DPR,3*DPR]);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore()}
function selectAll(){const l=curLv();ST.multi=inWindow(l,-1e6,-1e6,1e6,1e6,true);ST.sel=ST.multi[0]||null;renderSide();drawEd();toast(`${ST.multi.length} objetos seleccionados`,1400)}
function showCmdHelp(){openModal('Comandos del plano',`<p class="hint">Escribe el comando (o su alias) en la línea de comandos y pulsa Enter o Espacio. Enter sin texto repite el último comando. Esc cancela.</p>
 <div class="cmdtable">${Object.entries(CMDS).map(([k,v])=>`<div><b>${k}</b> <span class="mono">${v.a.slice(0,3).join(' · ')}</span><span class="hint">${v.n}${v.d?' — '+v.d:''}</span></div>`).join('')}</div>
 <p class="hint"><b>Teclas:</b> Ctrl+Z deshacer · Ctrl+Y rehacer · Ctrl+C / Ctrl+X / Ctrl+V copiar, cortar y pegar (también entre niveles) · Supr borrar · Ctrl+A seleccionar todo · flechas mueven 5 cm (Mayús: 50 cm) · R gira el aparato · F3 referencias · F8 orto · Mayús+clic suma a la selección · arrastrar de izquierda a derecha selecciona lo que queda dentro y de derecha a izquierda lo que toca · clic derecho o rueda presionada para desplazarse.</p>`)}
function openModal(title,html){showModal(`<h3>${esc(title)}</h3><div class="mscroll">${html}</div><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-act="mclose">Cerrar</button></div>`)}

/* ---------- catálogo de aparatos ---------- */
function fxThumb(t){const c=document.createElement('canvas'),S=56;c.width=S*2;c.height=S*2;const x=c.getContext('2d');const s=FXSYM[t]||[.4,.4];const k=(S*2-14)/Math.max(s[0],s[1],.4);x.translate(S,S);x.scale(k,k);x.beginPath();fxPath(x,t,s[0],s[1]);x.lineWidth=2.2/k;x.strokeStyle='#cfe0f0';x.stroke();return c.toDataURL()}
let FXTH=null;
function openCatalog(){if(!FXTH){FXTH={};Object.keys(FX).forEach(k=>FXTH[k]=fxThumb(k))}const G=Object.assign({base:'Básicos'},FX_GROUPS);const grp=k=>FX[k].g||'base';
 openModal('Catálogo de aparatos',`<p class="hint">Elige un aparato y haz clic en el plano. Se apoya solo contra el muro más cercano; <b>R</b> lo gira 90°. Los valores de cálculo (UD, UG, potencia) salen de la normativa activa o de valores típicos si la normativa no los trae.</p>
 ${Object.entries(G).map(([g,n])=>{const ks=Object.keys(FX).filter(k=>grp(k)===g);return ks.length?`<h3 class="cath">${esc(n)}</h3><div class="catgrid">${ks.map(k=>`<button type="button" class="catit" data-fxpick="${k}"><img src="${FXTH[k]}" alt=""><span>${esc(FX[k].n)}</span><em>${FX[k].ab}</em></button>`).join('')}</div>`:''}).join('')}`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fxpick]');if(!b)return;$('#fxType').value=b.dataset.fxpick;ST.fxRot=null;$('#modal').hidden=true;setTool('fx');toast(`${FX[b.dataset.fxpick].n}: haz clic en el plano para colocarlo`,1800)});

/* ---------- interfaz: barra CAD, línea de comandos, botones ---------- */
function mountCadUI(){const tb=$('#toolbar');if(!tb||$('#cadbar'))return;
 const bar=document.createElement('div');bar.className='toolbar cadbar';bar.id='cadbar';
 bar.innerHTML=`<button class="tool" type="button" id="btnUndo" title="Deshacer (Ctrl+Z)">↶ Deshacer</button><button class="tool" type="button" id="btnRedo" title="Rehacer (Ctrl+Y)">↷ Rehacer</button><span class="sep"></span>
  ${[['MURO','▬ Muro'],['POLIAMBIENTE','⌐ Ambiente por contorno'],['RECTANGULO','▭ Ambiente con medidas'],['COTA','↔ Cota'],['TEXTO','T Texto'],['MEDIR','📐 Medir']].map(([c,n])=>`<button class="tool" type="button" data-cmd="${c}" title="${esc(CMDS[c].d)}">${n}</button>`).join('')}
  <span class="sep"></span>${[['MOVER','✥ Mover'],['COPIAR','⧉ Copiar'],['GIRAR','⟳ Girar'],['SIMETRIA','⇋ Simetría'],['MATRIZ','⊞ Matriz']].map(([c,n])=>`<button class="tool" type="button" data-cmd="${c}">${n}</button>`).join('')}
  <span class="sep"></span><button class="tool" type="button" id="btnCat">🚿 Catálogo de aparatos</button><button class="tool" type="button" data-tg="osnap" title="F3">⌖ Refent</button><button class="tool" type="button" data-tg="ortho" title="F8">⊥ Orto</button><button class="tool" type="button" id="btnCmdHelp" title="Lista de comandos">?</button>`;
 tb.after(bar);
 const wrap=$('.canvaswrap');const cl=document.createElement('div');cl.className='cmdline';cl.innerHTML=`<div id="cmdHist" class="cmdhist"></div><label class="cmdrow"><span id="cmdPrompt">Comando:</span><input id="cmdIn" type="text" autocomplete="off" spellcheck="false" aria-label="Línea de comandos" placeholder="escribe un comando (MURO, M, CO, RO…) o ? para la lista"></label>`;wrap.appendChild(cl);
 $('#coords').style.bottom='62px';
 bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='btnUndo')return undo();if(b.id==='btnRedo')return redo();if(b.id==='btnCat')return openCatalog();if(b.id==='btnCmdHelp')return showCmdHelp();
  if(b.dataset.tg){ST[b.dataset.tg]=!ST[b.dataset.tg];syncToggles();return}if(b.dataset.cmd){ST.cmd=null;runCmd(b.dataset.cmd);$("#cmdIn").focus({preventScroll:true})}});
 const inp=$('#cmdIn');inp.addEventListener('keydown',e=>{if(e.key==='Enter'||(e.key===' '&&!(ST.cmd&&ST.cmd.name==='TEXTO'&&ST.cmd.step==='txt'))){e.preventDefault();const v=inp.value;inp.value='';runCmd(v)}
  else if(e.key==='Escape'){e.preventDefault();inp.value='';if(ST.cmd)cmdEnd('*Cancelado*');inp.blur()}
  else if((e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)&&!inp.value){e.preventDefault();(e.key.toLowerCase()==='z'&&!e.shiftKey)?undo():redo()}});
 syncToggles();histUI();cmdPrompt()}
function syncToggles(){$$('[data-tg]').forEach(b=>b.setAttribute('aria-pressed',String(!!ST[b.dataset.tg])))}

/* ---------- teclado global ---------- */
addEventListener('keydown',e=>{const inField=/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)||document.activeElement.isContentEditable;if(!ST.P)return;
 const v=ST.view;if(v!=='plano'&&v!=='modelo')return;const ctl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(inField&&document.activeElement.id!=='cmdIn')return;if(document.activeElement.id==='cmdIn'&&!ctl&&e.key!=='F3'&&e.key!=='F8')return;
 if(ctl&&k==='z'&&!e.shiftKey){e.preventDefault();undo();return}
 if(ctl&&(k==='y'||(k==='z'&&e.shiftKey))){e.preventDefault();redo();return}
 if(ctl&&k==='c'){e.preventDefault();copySel(false);return}
 if(ctl&&k==='x'){e.preventDefault();copySel(true);return}
 if(ctl&&k==='v'){e.preventDefault();pasteClip();if(v==='modelo'&&typeof rebuild3DStatic==='function')rebuild3DStatic();return}
 if(ctl&&k==='a'&&v==='plano'){e.preventDefault();selectAll();return}
 if(e.key==='Delete'||(e.key==='Backspace'&&v==='plano')){if(selection().length){e.preventDefault();delSelection();if(v==='modelo'&&typeof rebuild3DStatic==='function')rebuild3DStatic()}return}
 if(e.key==='F3'){e.preventDefault();ST.osnap=!ST.osnap;syncToggles();toast(`Referencia a objetos ${ST.osnap?'activada':'desactivada'}`,1200);return}
 if(e.key==='F8'){e.preventDefault();ST.ortho=!ST.ortho;syncToggles();toast(`Orto ${ST.ortho?'activado':'desactivado'}`,1200);return}
 if(v==='modelo'&&e.key==='Escape'&&typeof sel3Changed==='function'){ST.sel=null;ST.multi=[];V3.sel3On=false;sel3Changed();return}
 if(v!=='plano')return;
 if(e.key==='Escape'){if(ST.cmd){cmdEnd('*Cancelado*');return}ST.sel=null;ST.multi=[];ST.measure=null;setTool('sel');return}
 if(e.key==='Enter'&&ST.cmd){e.preventDefault();runCmd('');return}
 if(e.key.startsWith('Arrow')&&selection().length&&!ST.cmd){e.preventDefault();const st=e.shiftKey?0.5:0.05,dx=e.key==='ArrowLeft'?-st:e.key==='ArrowRight'?st:0,dy=e.key==='ArrowUp'?-st:e.key==='ArrowDown'?st:0;const l=curLv();selItems(l).forEach(o=>xfItem(o.it,o.h.t,(x,y)=>[x+dx,y+dy]));markDirty();renderSide();drawEd();return}
 if(k==='r'&&!ctl){const l=curLv();if(ST.tool==='fx'){ST.fxRot=((ST.fxRot??0)+90)%360;toast(`Giro del aparato: ${ST.fxRot}°`,1000);return}const fs=selItems(l).filter(o=>o.h.t==='fx');if(fs.length){fs.forEach(o=>o.it.rot=((o.it.rot||0)+90)%360);markDirty();drawEd();return}}
 // escribir directamente en la línea de comandos (como en AutoCAD)
 if(!ctl&&!e.altKey&&e.key.length===1&&/[a-zA-Z0-9@.,\-?ñÑ]/.test(e.key)){const inp=$('#cmdIn');if(inp){e.preventDefault();inp.focus({preventScroll:true});inp.value+=e.key}}});
mountCadUI();

/* ---------- panel lateral: selección múltiple, muros, cotas, textos ---------- */
function multiCard(l,sl){const cnt={};sl.forEach(h=>cnt[h.t]=(cnt[h.t]||0)+1);const N={room:'ambientes',fx:'aparatos',op:'vanos',stair:'escaleras',wall:'muros',dim:'cotas',note:'textos',pt:'puntos'};
 return `<div class="card"><h3>${sl.length} objetos seleccionados</h3><p class="hint">${Object.entries(cnt).map(([k,v])=>`${v} ${N[k]||k}`).join(' · ')}</p>
 <div class="row wrap">${[['MOVER','Mover'],['COPIAR','Copiar'],['GIRAR','Girar'],['SIMETRIA','Simetría'],['MATRIZ','Matriz']].map(([c,n])=>`<button class="btn sm" type="button" data-xcmd="${c}">${n}</button>`).join('')}</div>
 <div class="row wrap"><button class="btn sm" type="button" data-xact="copy">Copiar (Ctrl+C)</button><button class="btn sm" type="button" data-xact="cut">Cortar (Ctrl+X)</button><button class="btn sm danger" type="button" data-xact="del">Borrar (Supr)</button></div>
 <p class="hint">Arrastra cualquiera de los seleccionados para mover todo el grupo. Con Ctrl+C y Ctrl+V puedes pasar ambientes con sus aparatos a otro nivel.</p></div>`}
function extraCard(l,s){const it=itemOf2(l,s);if(!it)return '';
 if(s.t==='wall')return `<div class="card"><h3>Muro</h3><div class="g2"><label class="f">Espesor (m)<input type="number" step="0.01" min="0.05" data-xf="t" value="${it.t||0.15}"></label><label class="f">Alto (m, vacío = el del nivel)<input type="number" step="0.05" min="0.3" data-xf="h" value="${it.h??''}"></label>
  <label class="f">Largo (m)<input type="number" step="0.05" min="0.1" data-xf="len" value="${fmt(Math.hypot(it.x2-it.x1,it.y2-it.y1),2).replace(',','')}"></label></div><p class="hint">Los muros dibujados se ven en el plano y en el 3D. Para cambiar su recorrido arrastra el muro o usa MOVER / GIRAR.</p><button class="btn sm danger" type="button" data-xact="del">Borrar muro</button></div>`;
 if(s.t==='dim')return `<div class="card"><h3>Cota</h3><p class="hint mono">${fmt(Math.hypot(it.x2-it.x1,it.y2-it.y1),3)} m</p><label class="f">Separación de la línea (m)<input type="number" step="0.05" data-xf="off" value="${it.off||0}"></label><button class="btn sm danger" type="button" data-xact="del">Borrar cota</button></div>`;
 if(s.t==='note')return `<div class="card"><h3>Texto</h3><label class="f">Texto<input type="text" data-xf="txt" value="${esc(it.txt)}"></label><label class="f">Tamaño<input type="number" step="0.25" min="0.25" data-xf="s" value="${it.s||1}"></label><button class="btn sm danger" type="button" data-xact="del">Borrar texto</button></div>`;
 return ''}
$('#side').addEventListener('input',e=>{const t=e.target,f=t.dataset.xf;if(!f||!ST.sel)return;const l=curLv(),it=itemOf2(l,ST.sel);if(!it)return;
 if(f==='txt')it.txt=t.value;else if(f==='len'){const v=+t.value;if(v>0.05){const L=Math.hypot(it.x2-it.x1,it.y2-it.y1)||1;it.x2=+(it.x1+(it.x2-it.x1)/L*v).toFixed(3);it.y2=+(it.y1+(it.y2-it.y1)/L*v).toFixed(3)}}
 else if(f==='h'){if(t.value==='')delete it.h;else it.h=+t.value}else it[f]=+t.value;markDirty();drawEd()});
$('#side').addEventListener('click',e=>{const b=e.target.closest('[data-xcmd],[data-xact]');if(!b)return;if(b.dataset.xcmd){ST.cmd=null;runCmd(b.dataset.xcmd);return}
 const a=b.dataset.xact;if(a==='copy')copySel(false);if(a==='cut')copySel(true);if(a==='del')delSelection()});

// si un ambiente nuevo queda pegado a otro (el imán los junta), se separa el espesor de un muro para que el tabique exista
function wallGap(l,r){const t=ST.wallT||0.15,E=0.02,ov=(a0,a1,b0,b1)=>Math.min(a1,b1)-Math.max(a0,b0)>0.2,names=[];
 for(const q of l.rooms){if(q===r||(r.grp&&q.grp===r.grp)||q.type==='balcon')continue;
  if(Math.abs(r.x0-q.x1)<E&&ov(r.y0,r.y1,q.y0,q.y1)&&r.x1-r.x0>t+0.3){r.x0=+(q.x1+t).toFixed(3);names.push(q.name)}
  else if(Math.abs(r.x1-q.x0)<E&&ov(r.y0,r.y1,q.y0,q.y1)&&r.x1-r.x0>t+0.3){r.x1=+(q.x0-t).toFixed(3);names.push(q.name)}
  if(Math.abs(r.y0-q.y1)<E&&ov(r.x0,r.x1,q.x0,q.x1)&&r.y1-r.y0>t+0.3){r.y0=+(q.y1+t).toFixed(3);names.push(q.name)}
  else if(Math.abs(r.y1-q.y0)<E&&ov(r.x0,r.x1,q.x0,q.x1)&&r.y1-r.y0>t+0.3){r.y1=+(q.y0-t).toFixed(3);names.push(q.name)}}
 return names.length?`Se dejó un muro de ${Math.round(t*100)} cm entre el ambiente nuevo y ${[...new Set(names)].join(', ')}.`:''}
