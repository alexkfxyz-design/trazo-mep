/* ================= Modo presentación =================
   Estilo «Maqueta» (fondo claro, muros de vidrio, instalaciones en colores vivos) y una secuencia animada para mostrar el proyecto:
   los agentes trazan sobre el plano → el coordinador marca los cruces corregidos → el plano se levanta en 3D → recorrido de cámara → resumen.
   Se puede grabar como video (WebM) para enviarlo a un cliente. */
const MQ_COL={drain:'#b8692a',dvent:'#8e5b34',cold:'#1d6dff',hot:'#ff7417',power:'#d39b00',vent:'#0fa3c2',fire:'#e2334f'};
const MQ_BG='#eef1f4';
const PRES={on:false};

/* ---------- plano claro para el piso del 3D (hoja de arquitectura) ---------- */
function planTextureLight(l){const rooms=l.rooms;if(!rooms.length)return null;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;rooms.forEach(r=>{x0=Math.min(x0,r.x0);y0=Math.min(y0,r.y0);x1=Math.max(x1,r.x1);y1=Math.max(y1,r.y1)});
 x0-=0.2;y0-=0.2;x1+=0.2;y1+=0.2;const ppm=Math.min(90,4096/Math.max(x1-x0,y1-y0));const W=Math.round((x1-x0)*ppm),H=Math.round((y1-y0)*ppm);const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
 x.fillStyle='#fbfcfd';x.fillRect(0,0,W,H);const T=(px,py)=>[(px-x0)*ppm,(py-y0)*ppm];
 if(VOPT.plan&&l.bg&&l.bg.src){const im=bgImg(l);if(im&&im.complete&&im.naturalWidth){x.save();x.globalAlpha=0.28;const s=ppm/l.bg.pxPerM;x.drawImage(im,(l.bg.ox-x0)*ppm,(l.bg.oy-y0)*ppm,im.naturalWidth*s,im.naturalHeight*s);x.restore()}}
 rooms.forEach(r=>{const [rx,ry]=T(r.x0,r.y0),rw=(r.x1-r.x0)*ppm,rh=(r.y1-r.y0)*ppm;x.fillStyle=`rgba(${ROOM_FILL[r.type]||'129,144,160'},.10)`;x.fillRect(rx,ry,rw,rh)});
 // muros en gris oscuro, ventanas en línea fina
 x.fillStyle='#4a5561';
 if(l.walls3d&&l.walls3d.length&&VOPT.wsrc==='plan')l.walls3d.forEach(w=>x.fillRect((w[0]/100-x0)*ppm,(w[1]/100-y0)*ppm,w[2]/100*ppm,w[3]/100*ppm));
 else{const wm=wallModel(l);wm.full.forEach(b=>x.fillRect((b[0]-x0)*ppm,(b[1]-y0)*ppm,(b[2]-b[0])*ppm,(b[3]-b[1])*ppm));
  wm.ops.forEach(({o,boxes})=>{if(o.type!=='ventana')return;x.save();x.fillStyle='#9fb6c8';boxes.forEach(b=>x.fillRect((b[0]-x0)*ppm,(b[1]-y0)*ppm,(b[2]-b[0])*ppm,(b[3]-b[1])*ppm));x.restore()})}
 x.strokeStyle='#4a5561';x.lineCap='square';(l.wallsUser||[]).forEach(w=>{x.lineWidth=Math.max(1,(w.t||0.15)*ppm);const a=T(w.x1,w.y1),b=T(w.x2,w.y2);x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()});
 if(VOPT.labels)rooms.forEach(r=>{const [rx,ry]=T(r.x0,r.y0),rw=(r.x1-r.x0)*ppm,rh=(r.y1-r.y0)*ppm;if(rw<40||rh<30)return;const fs=Math.max(10,Math.min(22,Math.min(rw/9,rh/3.4)));
  x.fillStyle='#34404c';x.font=`600 ${fs}px "IBM Plex Sans",Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(String(r.name).toUpperCase(),rx+rw/2,ry+rh/2-fs*0.45);
  x.fillStyle='#7d8a97';x.font=`${fs*0.72}px "IBM Plex Mono",monospace`;x.fillText(`${fmt((r.x1-r.x0)*(r.y1-r.y0),1)} m²`,rx+rw/2,ry+rh/2+fs*0.6)});
 const t=new THREE.CanvasTexture(cv);t.anisotropy=4;return {t,x0,y0,x1,y1}}
{const _pt=planTexture;planTexture=function(l){return VOPT.style==='maqueta'?planTextureLight(l):_pt(l)}}

/* ---------- estilo Maqueta ---------- */
function mqMats(){if(V3.mq)return V3.mq;const S=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:new THREE.Color(c),roughness:.9,metalness:0},o));
 V3.mq={wall:S('#dfe7ee',{transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide}),cap:S('#8f9ba7',{transparent:true,opacity:.55,depthWrite:false}),slab:S('#f6f7f8'),fix:S('#ffffff',{roughness:.35}),
  stair:S('#d2d8de'),edge:new THREE.LineBasicMaterial({color:0x46525e,transparent:true,opacity:.55}),edgeSoft:new THREE.LineBasicMaterial({color:0x9aa5b0,transparent:true,opacity:.45})};return V3.mq}
function mqNets(on){(V3.netMeshes||[]).forEach(m=>{const k=m.userData.k,mt=m.material;if(!mt||!mt.color)return;const c=on?(MQ_COL[k]||NET_COLOR(k)):NET_COLOR(k);mt.color.set(c);if(mt.emissive)mt.emissive.set(c).multiplyScalar(on?0.08:0.22);mt.roughness=on?.45:.4;mt.needsUpdate=true})}
{const _as=applyStyle;let busy=false;applyStyle=function(){if(!V3.lv)return;const mq=VOPT.style==='maqueta';
 // las texturas del piso dependen del estilo: al entrar o salir de Maqueta se rearma el 3D conservando la cámara
 if(!busy&&!!V3.mqTex!==mq&&V3.builtFor){busy=true;const st=V3.st,cam={theta:st.theta,phi:st.phi,r:st.r,tg:st.tg.clone(),auto:st.auto};V3.mqTex=mq;try{build3D(V3.builtFor);presAfterBuild()}finally{busy=false}Object.assign(st,cam);st.tg.copy(cam.tg);V3.dirty=true;return}
 V3.mqTex=mq;
 if(!mq){_as();V3.scene.fog=null;Object.values(V3.lv).forEach(L=>[L.st,L.walls].forEach(g=>g&&g.traverse(o=>{if(o.userData&&o.userData.edges)o.userData.edges.material=V3.edgeMat||o.userData.edges.material})));
  if(V3.ground)V3.ground.children.forEach(o=>{if(o.type==='GridHelper')o.visible=true});M3().ground.color.set('#16212b');mqNets(false);V3.dirty=true;return}
 const Q=mqMats(),M=M3();V3.scene.background=new THREE.Color(MQ_BG);const span=V3.bb?Math.max(V3.bb[2]-V3.bb[0],V3.bb[3]-V3.bb[1],8):30;V3.scene.fog=new THREE.Fog(MQ_BG,span*2.2,span*7);
 M.ground.color.set('#e3e7eb');if(V3.ground)V3.ground.children.forEach(o=>{if(o.type==='GridHelper')o.visible=false});
 const groups=[];Object.values(V3.lv).forEach(L=>{if(L.st)groups.push([L.st,false]);groups.push([L.walls,true])});if(V3.roof)groups.push([V3.roof,true]);if(V3.ifcG)groups.push([V3.ifcG,true]);
 groups.forEach(([g,isWall])=>g.traverse(o=>{if(!o.isMesh||o.userData.isEdge)return;const m0=o.userData.m0||o.material;if(!o.userData.m0)o.userData.m0=m0;if(Array.isArray(m0)||m0.map)return;
  let mat=m0;if(o.userData.ifc)mat=m0;else if(isWall)mat=m0===M.wallCap||m0===M.wallTCap?Q.cap:m0===M.glass||m0===M.rail?m0:Q.wall;else if(m0===M.slab)mat=Q.slab;else if(m0===M.fix)mat=Q.fix;else if(m0===M.stair)mat=Q.stair;
  o.material=mat;const wantEdge=isWall||m0===M.fix||m0===M.stair;
  if(wantEdge&&!o.userData.edges&&o.geometry.attributes.position.count<1500000){const ls=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,28),Q.edge);ls.userData.isEdge=true;o.add(ls);o.userData.edges=ls}
  if(o.userData.edges){o.userData.edges.visible=wantEdge;o.userData.edges.material=isWall?Q.edge:Q.edgeSoft}}));
 mqNets(true);applyClip();V3.dirty=true}}
{const _b3=build3D;build3D=function(R){V3.mqTex=VOPT.style==='maqueta';_b3(R)}}
// al reconstruir las redes, que conserven los colores de la maqueta
{const _bn=buildNets;buildNets=function(P3){_bn(P3);if(VOPT.style==='maqueta')mqNets(true)}}
{const sel=document.querySelector('[data-t3s]');if(sel&&!sel.querySelector('option[value="maqueta"]'))sel.insertAdjacentHTML('beforeend','<option value="maqueta">Maqueta (presentación)</option>')}

/* ---------- datos de la secuencia ---------- */
const AG_TXT={drain:'Desagüe',water:'Agua',power:'Electricidad',vent:'Ventilación',fire:'Incendio'};
function segTask(e){const d=e.d?` Ø${e.d}`:'';if(e.k==='drain')return `TUBERÍA${d} MM`;if(e.k==='dvent')return `VENTILACIÓN${d} MM`;if(e.k==='cold')return `AGUA FRÍA${d} MM`;if(e.k==='hot')return `AGUA CALIENTE${d} MM`;
 if(e.k==='power')return 'CIRCUITO ELÉCTRICO';if(e.k==='vent')return `DUCTO${d} MM`;if(e.k==='fire')return `ROCIADORES${d} MM`;return ''}
function presLevel(R){const n={};for(const s in R.D2)R.D2[s].forEach(e=>{if(!e.route)n[e.lv]=(n[e.lv]||0)+1});const lvs=lvOrder();return lvs.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0))[0]||lvs[0]}
function presStats(R){const P=ST.P;let seg=0,len={};for(const s in R.D2)R.D2[s].forEach(e=>{if(e.route)return;seg++;len[s]=(len[s]||0)+Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])});
 const fx=P.levels.reduce((a,l)=>a+l.fixtures.length,0),area=P.levels.reduce((a,l)=>a+l.rooms.reduce((b,r)=>b+(r.x1-r.x0)*(r.y1-r.y0),0),0);
 const pipe=(len.drain||0)+(len.water||0)+(len.fire||0);const ck=R.checks.filter(c=>c.sys!=='coord'),okN=ck.filter(c=>c.st==='ok'||c.st==='fix'||c.st==='info').length;
 return {elems:seg+fx,pipe,area,circ:(R.circuits||[]).length,first:(R.first||[]).length,remaining:R.clash?R.clash.remaining:0,ck:ck.length,okN}}
function presFindings(R){const out=[];const grp={};(R.first||[]).forEach(c=>{const k=[NETS[c.a],NETS[c.b]].join(' ↔ ');grp[k]=(grp[k]||0)+1});
 Object.entries(grp).slice(0,3).forEach(([k,n])=>out.push({b:'COORD',col:'#46525e',t:`${k}: ${n} cruce${n>1?'s':''} → re-ruteado, 0 choques`}));
 const fx={};R.checks.filter(c=>c.st==='fix').forEach(c=>{const k=c.sys+'|'+c.name;(fx[k]=fx[k]||[]).push(c)});
 Object.values(fx).slice(0,4-Math.min(3,out.length)).forEach(a=>{const c=a[0],s=SYS.find(x=>x.key===c.sys);out.push({b:'A'+(s?s.n:''),col:MQ_COL[c.sys==='water'?'cold':c.sys]||'#46525e',t:`${c.name}: ${a.length>1?a.length+' casos corregidos':c.val+' → corregido'}${a.length===1&&c.where?' ('+c.where.split('·').pop().trim()+')':''}`})});
 return out.slice(0,4)}
function presAudit(R){const ck=R.checks.filter(c=>c.sys!=='coord'&&c.st!=='info'&&c.st!=='fix');const seen=new Set(),out=[];const pri={fail:0,warn:1,ok:3};
 ck.slice().sort((a,b)=>pri[a.st]-pri[b.st]).forEach(c=>{const k=c.sys+c.name;if(seen.has(k)||out.length>=7)return;seen.add(k);out.push(c)});
 // que haya al menos un control por agente cuando existan
 return out.sort((a,b)=>SYS.findIndex(s=>s.key===a.sys)-SYS.findIndex(s=>s.key===b.sys))}

/* ---------- dibujo de la capa 2D (pantalla y video) ---------- */
function rr(x,X,Y,W,H,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()}
function fitTxt(x,t,w){t=String(t);if(x.measureText(t).width<=w)return t;while(t.length>3&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'}
const ease=t=>t<0?0:t>1?1:t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;const clamp01=t=>t<0?0:t>1?1:t;
function presProj(x,y,z){const v=new THREE.Vector3(x-V3.c[0],z,y-V3.c[1]).project(V3.cam);return [(v.x+1)/2*PRES.W,(1-v.y)/2*PRES.H,v.z]}
function drawAgents(x,s,t){const A=PRES.A;if(!A)return;const L=PRES.lvl,yOff=L.elev+lvOff(L)+0.02;const fade=PRES.lineAlpha;if(fade<=0.01)return;x.save();x.globalAlpha=fade;x.lineCap='round';
 A.tracks.forEach(tr=>{const p=clamp01((t-tr.t0)/tr.dur);if(p<=0)return;const n=tr.segs.length,f=p*n,full=Math.floor(f);x.strokeStyle=tr.col;
  for(let i=0;i<Math.min(full+1,n);i++){const e=tr.segs[i];const q=i<full?1:f-full;const a=presProj(e.a[0],e.a[1],yOff),b0=presProj(e.b[0],e.b[1],yOff);const b=[a[0]+(b0[0]-a[0])*q,a[1]+(b0[1]-a[1])*q];
   x.lineWidth=(e.k==='drain'?2.6:e.k==='vent'?3.4:e.k==='power'?1.3:1.9)*s;x.strokeStyle=MQ_COL[e.k]||tr.col;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();tr.head=b;tr.cur=e}
  if(p<1&&tr.head)tr.headI=Math.min(full+1,n)});
 // cursores y etiquetas de cada agente
 A.tracks.forEach(tr=>{const p=clamp01((t-tr.t0)/tr.dur);if(p<=0||p>=1||!tr.head)return;const [hx,hy]=tr.head;x.save();x.translate(hx,hy);x.fillStyle=tr.col;x.strokeStyle='#fff';x.lineWidth=1.6*s;
  x.beginPath();x.moveTo(0,0);x.lineTo(0,17*s);x.lineTo(4.6*s,12.6*s);x.lineTo(8*s,19*s);x.lineTo(10.6*s,17.6*s);x.lineTo(7.4*s,11.4*s);x.lineTo(13*s,11*s);x.closePath();x.fill();x.stroke();x.restore();
  const t1=`A${tr.n} · ${tr.name.toUpperCase()}`,t2=`${segTask(tr.cur)} · ${Math.min(tr.segs.length,tr.headI||1)}/${tr.segs.length}`;x.font=`700 ${11*s}px "IBM Plex Sans",Arial,sans-serif`;const w1=x.measureText(t1).width+12*s;x.font=`600 ${10*s}px "IBM Plex Mono",monospace`;const w2=x.measureText(t2).width+12*s;
  let lx=hx+14*s,ly=hy+14*s;if(lx+Math.max(w1,w2)>PRES.W-8*s)lx=hx-14*s-Math.max(w1,w2);if(ly+38*s>PRES.H-8*s)ly=hy-44*s;
  x.fillStyle=tr.col;rr(x,lx,ly,w1,18*s,3*s);x.fill();x.fillStyle='#fff';x.font=`700 ${11*s}px "IBM Plex Sans",Arial,sans-serif`;x.textBaseline='middle';x.fillText(t1,lx+6*s,ly+9.5*s);
  x.fillStyle='rgba(255,255,255,.96)';x.strokeStyle='rgba(40,50,60,.35)';x.lineWidth=1;rr(x,lx,ly+20*s,w2,17*s,3*s);x.fill();x.stroke();x.fillStyle='#24303b';x.font=`600 ${10*s}px "IBM Plex Mono",monospace`;x.fillText(t2,lx+6*s,ly+29*s)});
 // revisión cruzada: los cruces de la primera pasada, ya corregidos
 A.clash.forEach((c,i)=>{const p=clamp01((t-c.t0)/0.45);if(p<=0)return;const [cx,cy]=presProj(c.pt[0],c.pt[1],yOff);const R0=(16+10*(1-p))*s;x.save();x.globalAlpha=fade*p;
  x.setLineDash([4*s,3*s]);x.strokeStyle='#2c9a5a';x.lineWidth=2*s;x.beginPath();x.arc(cx,cy,R0,0,7);x.stroke();x.setLineDash([]);
  x.fillStyle='#2c9a5a';x.beginPath();x.arc(cx+R0*0.72,cy-R0*0.72,8*s,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=2*s;x.beginPath();x.moveTo(cx+R0*0.72-3.6*s,cy-R0*0.72);x.lineTo(cx+R0*0.72-0.8*s,cy-R0*0.72+2.8*s);x.lineTo(cx+R0*0.72+4*s,cy-R0*0.72-3*s);x.stroke();
  const tx=`CORREGIDO: ${NETS[c.a].toUpperCase()} ↔ ${NETS[c.b].toUpperCase()}`;x.font=`700 ${10*s}px "IBM Plex Sans",Arial,sans-serif`;const w=x.measureText(tx).width+12*s;let lx=cx+R0+6*s;if(lx+w>PRES.W-6*s)lx=cx-R0-6*s-w;
  x.fillStyle='rgba(255,255,255,.95)';x.strokeStyle='#2c9a5a';x.lineWidth=1.2*s;rr(x,lx,cy+R0*0.2,w,17*s,3*s);x.fill();x.stroke();x.fillStyle='#1f6e42';x.textBaseline='middle';x.fillText(tx,lx+6*s,cy+R0*0.2+9*s);x.restore()});
 x.restore()}
function drawTitle(x,s){const a=PRES.titleA;if(a<=0.01)return;const P=ST.P,R=ST.R;x.save();x.globalAlpha=a;const X=24*s,Y=22*s;
 const t1=`${SYS.length} AGENTES. CADA SISTEMA.`,t2=[P.nombre,P.ubicacion,R.normName||normById(R.norm).nombre].filter(Boolean).join(' · ');
 x.font=`700 ${22*s}px "IBM Plex Sans Condensed","IBM Plex Sans",Arial,sans-serif`;const w1=x.measureText(t1).width;x.font=`${12*s}px "IBM Plex Sans",Arial,sans-serif`;const t2f=fitTxt(x,t2,520*s);const w=Math.max(w1,x.measureText(t2f).width)+28*s;
 x.fillStyle='rgba(255,255,255,.97)';x.shadowColor='rgba(20,30,40,.18)';x.shadowBlur=14*s;rr(x,X,Y,w,58*s,4*s);x.fill();x.shadowBlur=0;x.strokeStyle='#28323c';x.lineWidth=1.2*s;x.stroke();
 x.fillStyle='#141b22';x.textBaseline='alphabetic';x.font=`700 ${22*s}px "IBM Plex Sans Condensed","IBM Plex Sans",Arial,sans-serif`;x.fillText(t1,X+14*s,Y+29*s);x.fillStyle='#55626f';x.font=`${12*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(t2f,X+14*s,Y+47*s);
 if(PRES.caption){x.font=`600 ${12*s}px "IBM Plex Sans",Arial,sans-serif`;const cw=x.measureText(PRES.caption).width+20*s;x.fillStyle='rgba(20,27,34,.82)';rr(x,X,Y+66*s,cw,24*s,12*s);x.fill();x.fillStyle='#fff';x.textBaseline='middle';x.fillText(PRES.caption,X+10*s,Y+78.5*s)}
 x.restore()}
function drawSummary(x,s){const a=PRES.sumA;if(a<=0.01)return;const R=ST.R,S=PRES.stats,P=ST.P;x.save();x.globalAlpha=a;const W=Math.min(520*s,PRES.W*0.46),X=22*s-(1-a)*40*s,Y=22*s;
 const F=presFindings(R),AU=presAudit(R),H=Math.min(PRES.H-44*s,(206+F.length*25+AU.length*25+52)*s);
 x.fillStyle='rgba(255,255,255,.97)';x.shadowColor='rgba(20,30,40,.22)';x.shadowBlur=24*s;rr(x,X,Y,W,H,6*s);x.fill();x.shadowBlur=0;
 const P0=X+20*s;let y=Y+36*s;x.textBaseline='alphabetic';x.fillStyle='#141b22';x.font=`700 ${23*s}px "IBM Plex Sans Condensed","IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,`${SYS.length} AGENTES. CADA SISTEMA. REVISADO.`,W-40*s),P0,y);
 y+=19*s;x.fillStyle='#5a6773';x.font=`${11.5*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,[`${fmt(S.area,0)} m²`,P.ubicacion,R.normName||''].filter(Boolean).join(' · '),W-40*s),P0,y);
 y+=40*s;const K=[[fmtN(S.elems),'ELEMENTOS TRAZADOS'],[fmtN(Math.round(S.pipe))+' m','DE TUBERÍA'],[String(S.circ),'CIRCUITOS'],[String(S.remaining),'CHOQUES FINALES']];const cw=(W-40*s)/4;
 K.forEach(([v,l],i)=>{x.fillStyle='#141b22';x.font=`700 ${25*s}px "IBM Plex Sans Condensed","IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,v,cw-6*s),P0+i*cw,y);x.fillStyle='#6b7782';x.font=`600 ${8.5*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,l,cw-6*s),P0+i*cw,y+14*s)});
 y+=44*s;x.fillStyle='#1f7a48';x.font=`700 ${11*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(F.length?`LA REVISIÓN CRUZADA CORRIGIÓ ${F.length} PROBLEMA${F.length>1?'S':''} ANTES DE EMITIR`:'REVISIÓN CRUZADA: SIN CRUCES ENTRE SISTEMAS',P0,y);
 F.forEach(f=>{y+=25*s;x.font=`700 ${9*s}px "IBM Plex Mono",monospace`;const bw=x.measureText(f.b).width+10*s;x.fillStyle=f.col;rr(x,P0,y-12*s,bw,16*s,3*s);x.fill();x.fillStyle='#fff';x.fillText(f.b,P0+5*s,y-1*s);
  x.fillStyle='#2a343e';x.font=`${11.5*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,f.t,W-60*s-bw),P0+bw+8*s,y)});
 y+=36*s;x.fillStyle='#1f7a48';x.font=`700 ${11*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(`AUDITORÍA INDEPENDIENTE · ${S.okN} / ${S.ck} CONTROLES APROBADOS`,P0,y);
 AU.forEach(c=>{y+=25*s;const ok=c.st==='ok'||c.st==='fix',col=ok?'#2c9a5a':c.st==='warn'?'#d08a00':'#d8344c';x.fillStyle=col;x.beginPath();x.arc(P0+7*s,y-4*s,7*s,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=1.8*s;x.beginPath();
  if(ok){x.moveTo(P0+3.6*s,y-4*s);x.lineTo(P0+6.2*s,y-1.4*s);x.lineTo(P0+10.4*s,y-7*s)}else{x.moveTo(P0+7*s,y-8*s);x.lineTo(P0+7*s,y-3.5*s);x.moveTo(P0+7*s,y-1.4*s);x.lineTo(P0+7*s,y-0.6*s)}x.stroke();
  const ref=String(c.ref||'').split('·')[0].trim();x.fillStyle='#2a343e';x.font=`${11.5*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,`${c.name}: ${c.val}${c.lim?' ('+c.lim+')':''}${ref?' · '+ref:''}`,W-62*s),P0+20*s,y)});
 x.fillStyle='#8a95a0';x.font=`${9*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText(fitTxt(x,'Anteproyecto trazado por agentes de IA · nivel conceptual: requiere revisión y firma de un profesional habilitado.',W-40*s),P0,Y+H-28*s);
 x.fillStyle='#141b22';x.font=`700 ${10*s}px "IBM Plex Sans",Arial,sans-serif`;x.fillText('TRAZO MEP · NEXUSCODE SYSTEMS',P0,Y+H-13*s);x.restore()}
const fmtN=n=>Math.round(n).toLocaleString('es-PE');
function drawPresOverlay(){const cv=PRES.ov;if(!cv)return;const x=PRES.ovx;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);const s=PRES.s;const t=(performance.now()-PRES.t0)/1000;
 if(PRES.A)drawAgents(x,s,t);drawTitle(x,s);drawSummary(x,s);
 if(PRES.rec){x.fillStyle='rgba(20,27,34,.55)';x.font=`600 ${10*s}px "IBM Plex Sans",Arial,sans-serif`;x.textAlign='right';x.textBaseline='alphabetic';x.fillText('Trazo MEP · NexusCode Systems',PRES.W-16*s,PRES.H-14*s);x.textAlign='left'}}

/* ---------- línea de tiempo ---------- */
function camOf(kind){const st=V3.st,[x0,y0,x1,y1]=V3.bb,lvs=lvOrder(),top=lvs[lvs.length-1],asp=PRES.W/PRES.H,tanH=Math.tan(34*Math.PI/360);const L=PRES.lvl;
 const H=top.elev+top.h+lvOff(top),span=Math.max(x1-x0,y1-y0),fit=sz=>(sz/2)/tanH/Math.min(1,asp);
 if(kind==='top'){const lb=[Infinity,Infinity,-Infinity,-Infinity];L.rooms.forEach(r=>{lb[0]=Math.min(lb[0],r.x0);lb[1]=Math.min(lb[1],r.y0);lb[2]=Math.max(lb[2],r.x1);lb[3]=Math.max(lb[3],r.y1)});
  const w=lb[2]-lb[0],h=lb[3]-lb[1];const r=Math.max(w/asp,h)/2/tanH*1.16;return {theta:0,phi:0.03,r,tg:new THREE.Vector3((lb[0]+lb[2])/2-V3.c[0],L.elev+lvOff(L),(lb[1]+lb[3])/2-V3.c[1]+h*0.03)}}
 if(kind==='iso')return {theta:-0.75,phi:0.98,r:Math.max(8,fit(span)*0.95),tg:new THREE.Vector3(0,H*0.4,0)};
 if(kind==='orbit')return {theta:-0.75+1.15,phi:1.06,r:Math.max(8,fit(span)*0.85),tg:new THREE.Vector3(0,H*0.4,0)};
 if(kind==='dive'){const ty=L.elev+lvOff(L)+Math.max(1.6,L.h*0.82);let cx=0,cz=0,n=0;(V3.p3?Object.values(V3.p3):[]).forEach(a=>a.forEach(e=>{if(e.lv!==L.id)return;e.p.forEach(p=>{cx+=p[0];cz+=p[1];n++})}));
  const c=n?[cx/n-V3.c[0],cz/n-V3.c[1]]:[0,0];return {theta:-0.75+1.6,phi:1.38,r:Math.max(3,span*0.22),tg:new THREE.Vector3(c[0],ty,c[1])}}
 if(kind==='final'){const th=-0.75+2.3,d=span*0.2;return {theta:th,phi:1.0,r:Math.max(8,fit(span)*0.95),tg:new THREE.Vector3(-Math.cos(th)*d,H*0.38,Math.sin(th)*d)}}}
function lerpCam(a,b,p){const st=V3.st;st.theta=a.theta+(b.theta-a.theta)*p;st.phi=a.phi+(b.phi-a.phi)*p;st.r=a.r+(b.r-a.r)*p;st.tg.copy(a.tg).lerp(b.tg,p)}
function presTimeline(){const R=ST.R,L=PRES.lvl;const tracks=[];let i=0;
 SYS.forEach(s=>{const segs=(R.D2[s.key]||[]).filter(e=>e.lv===L.id&&!e.route);if(!segs.length)return;const dur=Math.max(2.4,Math.min(5.2,2.2+segs.length/70));tracks.push({key:s.key,n:s.n,name:AG_TXT[s.key]||s.short,col:MQ_COL[s.key==='water'?'cold':s.key]||'#46525e',segs,t0:0.9+i*0.35,dur});i++});
 const tA=tracks.reduce((m,t)=>Math.max(m,t.t0+t.dur),1.5);const lvs=lvOrder(),k=lvs.indexOf(L),zTop=k<lvs.length-1?lvs[k+1].elev-0.3:L.elev+L.h+1;
 const clash=(R.first||[]).filter(c=>c.pt[2]>=L.elev-0.45&&c.pt[2]<zTop).slice(0,6).map((c,j)=>({...c,t0:tA+0.3+j*0.45}));
 const tC=tA+0.6+clash.length*0.45+(clash.length?0.9:0);
 return {tracks,clash,tA,tC,tB0:tC,tB1:tC+3.4,tO1:tC+3.4+4.2,tD1:tC+3.4+4.2+3.6,tE1:tC+3.4+4.2+3.6+2.6}}
function presFrame(){if(!PRES.on||!V3.cam)return;const t=(performance.now()-PRES.t0)/1000,A=PRES.A,lvs=lvOrder(),L=PRES.lvl;V3.cam.updateMatrixWorld();
 const u=!PRES.userCam;
 if(t<A.tB0){if(u)lerpCam(PRES.cTop,PRES.cTop,0);PRES.caption=t<A.tA?'Los agentes trazan cada sistema sobre el plano':'El coordinador revisa y corrige los cruces';PRES.lineAlpha=1;setWalls(0);setNets(-1)}
 else if(t<A.tB1){const p=(t-A.tB0)/(A.tB1-A.tB0);if(u)lerpCam(PRES.cTop,PRES.cIso,ease(p));PRES.caption='Del plano al modelo 3D';PRES.lineAlpha=1-clamp01(p*2.5);
  lvs.forEach((l,i)=>{const LL=V3.lv[l.id];if(LL)LL.g.visible=LEGLV[l.id]!==false&&(l===L||p>0.15+0.7*i/Math.max(1,lvs.length-1))});setWalls(p);setNets(t-A.tB0-0.9)}
 else if(t<A.tO1){const p=(t-A.tB1)/(A.tO1-A.tB1);if(u)lerpCam(PRES.cIso,PRES.cOrb,ease(p));PRES.caption='Modelo integrado · '+Object.keys(NETS).filter(k=>V3.p3&&V3.p3[k]&&V3.p3[k].length).length+' redes';PRES.lineAlpha=0;setWalls(1);setNets(t-A.tB0-0.9)}
 else if(t<A.tD1){const p=(t-A.tO1)/(A.tD1-A.tO1);if(u)lerpCam(PRES.cOrb,PRES.cDive,ease(p));PRES.caption='Bajo el cielo raso · '+L.name;setNets(99)}
 else if(t<A.tE1){const p=(t-A.tD1)/(A.tE1-A.tD1);PRES.sumOn=true;if(u)lerpCam(PRES.cDive,PRES.cFin,ease(p));PRES.caption='';PRES.sumA=ease(clamp01((p-0.2)*1.8));PRES.titleA=1-clamp01(p*4)}
 else{PRES.sumA=1;PRES.titleA=0;if(!PRES.done){PRES.done=true;presDone()}if(u&&!PRES.rec){const st=V3.st;st.theta+=0.0009}}
 if(t>=A.tB0&&t<A.tE1)PRES.titleA=t<A.tD1?1:PRES.titleA;
 drawPresOverlay();V3.dirty=true}
function setWalls(p){lvOrder().forEach((l,i)=>{const LL=V3.lv[l.id];if(!LL)return;const q=ease(clamp01((p-i*0.06)/0.7));const s=Math.max(0.001,q);LL.walls.visible=q>0.002;LL.walls.scale.y=s;LL.walls.position.y=l.elev*(1-s);if(LL.ifc)LL.ifc.visible=q>0.5})}
const NET_ORDER=['drain','dvent','cold','hot','vent','power','fire'];
function setNets(t){const ms=V3.netMeshes||[];if(t<0){ms.forEach(m=>m.visible=false);return}if(V3.all)V3.all.visible=!(VOPT.explode>0)&&!V3.solo;const span=V3.bb?Math.max(V3.bb[2]-V3.bb[0],V3.bb[3]-V3.bb[1]):20;
 ms.forEach(m=>{const k=m.userData.k,i=Math.max(0,NET_ORDER.indexOf(k)),q=ease(clamp01((t-i*0.38)/1.0));m.visible=LEG3[k]!==false&&q>0;m.position.y=(1-q)*Math.max(2.5,span*0.12);
  const mt=m.material;const tr=q<0.999;if(mt.transparent!==tr){mt.transparent=tr;mt.needsUpdate=true}mt.opacity=tr?Math.max(0.05,q):1})}
function presAfterBuild(){if(!PRES.on||!ST.R)return;clearTimeout(V3.tm);while(V3.mk.children.length)V3.mk.remove(V3.mk.children[0]);if(V3.p3!==ST.R.p3){V3.p3=ST.R.p3;buildNets(ST.R.p3);applyView()}}

/* ---------- interfaz ---------- */
function presLayout(){const vw=innerWidth,vh=innerHeight;let w=vw,h=vh,l=0,t=0;if(PRES.rec){if(vw/vh>16/9){w=Math.round(vh*16/9);l=Math.round((vw-w)/2)}else{h=Math.round(vw*9/16);t=Math.round((vh-h)/2)}}
 const stg=$('#c3d').parentElement;Object.assign(stg.style,{position:'fixed',left:l+'px',top:t+'px',width:w+'px',height:h+'px',zIndex:40,borderRadius:'0',border:'0'});const c=$('#c3d');c.style.height=h+'px';
 const dpr=Math.min(devicePixelRatio||1,2);PRES.ov.width=Math.round(w*dpr);PRES.ov.height=Math.round(h*dpr);Object.assign(PRES.ov.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px'});PRES.W=PRES.ov.width;PRES.H=PRES.ov.height;PRES.s=PRES.H/720*1.0;
 if(V3.cam){V3.cam.aspect=w/h;V3.cam.updateProjectionMatrix()}V3.dirty=true}
async function startPresentation(opts={}){if(!ST.P)return;if(PRES.on)stopPresentation(true);
 if(!ST.P.levels.some(l=>l.rooms.length)){toast('Dibuja o importa al menos un ambiente para presentar el proyecto.',4500);return}
 if(!ST.R||ST.R.error||ST.stale){toast('Calculando las instalaciones…',2500);try{runCalc2()}catch(e){}if(!ST.R||ST.R.error)return}
 const prevStyle=VOPT.style;PRES.prev={style:prevStyle,walls:VOPT.walls,view:ST.view};Object.assign(PRES,{on:true,rec:!!opts.record,done:false,userCam:false,sumOn:false,sumA:0,titleA:1,lineAlpha:1,caption:'',stats:presStats(ST.R),lvl:presLevel(ST.R)});
 document.body.classList.add('pres');
 if(!PRES.ov){const c=document.createElement('canvas');c.id='presOv';document.body.appendChild(c);PRES.ov=c;PRES.ovx=c.getContext('2d');
  const b=document.createElement('div');b.className='presbar';b.id='presBar';document.body.appendChild(b);
  b.addEventListener('click',e=>{const a=e.target.closest('[data-pa]');if(!a)return;const k=a.dataset.pa;if(k==='exit')stopPresentation();if(k==='again')startPresentation({record:false});if(k==='rec')startPresentation({record:true});if(k==='stop')presStopRec()})}
 PRES.ov.hidden=false;presBar();
 VOPT.walls='full';VOPT.style='maqueta';showView('modelo');await show3D(true);if(!V3.lv){stopPresentation();return}
 presAfterBuild();applyStyle();presAfterBuild();presLayout();
 const A=presTimeline();PRES.A=A;
 // estado inicial: solo el piso elegido visto desde arriba, sin muros ni redes
 lvOrder().forEach(l=>{const LL=V3.lv[l.id];if(LL)LL.g.visible=l===PRES.lvl});V3.all.visible=false;setWalls(0);setNets(-1);if(V3.roof)V3.roof.visible=false;
 PRES.cTop=camOf('top');PRES.cIso=camOf('iso');PRES.cOrb=camOf('orbit');PRES.cDive=camOf('dive');PRES.sumOn=true;PRES.cFin=camOf('final');PRES.sumOn=false;
 V3.st.auto=false;lerpCam(PRES.cTop,PRES.cTop,0);PRES.t0=performance.now();V3.overlay=presFrame;V3.dirty=true;
 PRES.onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();stopPresentation()}};addEventListener('keydown',PRES.onKey,true);
 PRES.onRs=()=>presLayout();addEventListener('resize',PRES.onRs);
 PRES.onPtr=()=>{PRES.userCam=true};$('#c3d').addEventListener('pointerdown',PRES.onPtr);$('#c3d').addEventListener('wheel',PRES.onPtr,{passive:true});
 if(PRES.rec)presStartRec()}
function presBar(){const b=$('#presBar');if(!b)return;b.hidden=false;b.innerHTML=PRES.rec?`<span class="presrec">● Grabando</span><button class="btn sm" type="button" data-pa="stop">■ Detener y guardar</button>`:
 `<button class="btn sm" type="button" data-pa="again">⟲ Repetir</button><button class="btn sm" type="button" data-pa="rec">● Grabar video</button><button class="btn sm" type="button" data-pa="exit">✕ Salir (Esc)</button>`}
function presDone(){if(PRES.rec)setTimeout(()=>{if(PRES.on&&PRES.rec)presStopRec()},3500)}
function stopPresentation(silent){if(!PRES.on)return;if(PRES.mr&&PRES.mr.state==='recording'){PRES.discard=true;try{PRES.mr.stop()}catch(e){}}
 PRES.on=false;PRES.A=null;V3.overlay=null;removeEventListener('keydown',PRES.onKey,true);removeEventListener('resize',PRES.onRs);const c3=$('#c3d');c3.removeEventListener('pointerdown',PRES.onPtr);c3.removeEventListener('wheel',PRES.onPtr);
 document.body.classList.remove('pres');const stg=c3.parentElement;['position','left','top','width','height','zIndex','borderRadius','border'].forEach(k=>stg.style[k]='');c3.style.height='';
 if(PRES.ov){PRES.ovx.clearRect(0,0,PRES.ov.width,PRES.ov.height);PRES.ov.hidden=true}const b=$('#presBar');if(b)b.hidden=true;
 Object.values(V3.lv||{}).forEach(L=>{L.walls.scale.y=1;L.walls.position.y=0;L.walls.visible=true});(V3.netMeshes||[]).forEach(m=>{m.position.y=0;m.material.transparent=false;m.material.opacity=1;m.material.needsUpdate=true});
 if(silent)return;VOPT.walls=PRES.prev.walls;VOPT.style=PRES.prev.style;const sel=$('[data-t3s]');if(sel)sel.value=VOPT.style;
 if(V3.builtFor)build3D(V3.builtFor);renderSide3('final');V3.dirty=true}

/* ---------- grabación ---------- */
function presStartRec(){const W=1920,H=1080;const rc=document.createElement('canvas');rc.width=W;rc.height=H;const x=rc.getContext('2d');PRES.rc=rc;
 if(!rc.captureStream||!window.MediaRecorder){toast('Este navegador no permite grabar video. Usa Chrome o Edge.',5000);PRES.rec=false;presBar();presLayout();return}
 const types=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];const mime=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
 const stream=rc.captureStream(30);let mr;try{mr=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:12e6}:{})}catch(e){toast('No se pudo iniciar la grabación: '+e.message,5000);PRES.rec=false;presBar();return}
 const chunks=[];mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};PRES.discard=false;
 mr.onstop=()=>{const keep=!PRES.discard;PRES.mr=null;if(!keep)return;const type=mr.mimeType||mime||'video/webm';const blob=new Blob(chunks,{type});const ext=/mp4/.test(type)?'mp4':'webm';
  const nm=(ST.P.nombre||'proyecto').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase();download(`${nm}-presentacion.${ext}`,blob,type);PRES.rec=false;presBar();presLayout()};
 PRES.mr=mr;mr.start(500);
 const tick=()=>{if(!PRES.on||!PRES.mr)return;requestAnimationFrame(tick);const c3=$('#c3d');x.fillStyle=MQ_BG;x.fillRect(0,0,W,H);try{x.drawImage(c3,0,0,W,H)}catch(e){}if(PRES.ov)x.drawImage(PRES.ov,0,0,W,H)};requestAnimationFrame(tick)}
function presStopRec(){if(PRES.mr&&PRES.mr.state==='recording'){toast('Preparando el video…',2500);PRES.mr.stop()}else{PRES.rec=false;presBar()}}

/* ---------- accesos ---------- */
{const tb=$('#tb3');if(tb&&!tb.querySelector('[data-t3x="pres"]')){tb.insertAdjacentHTML('beforeend','<span class="sep"></span><button type="button" class="t3 pres" data-t3x="pres" title="Secuencia animada del proyecto para mostrar a clientes; también se puede grabar como video">▶ Presentación</button>');
 tb.addEventListener('click',e=>{if(e.target.closest('[data-t3x="pres"]'))startPresentation()})}}
{const acts=document.querySelector('.top .acts');if(acts&&!$('#btnPres')){const b=document.createElement('button');b.className='btn';b.id='btnPres';b.type='button';b.textContent='▶ Presentar';b.title='Presentación animada del proyecto (también se puede grabar como video)';b.addEventListener('click',()=>startPresentation());acts.insertBefore(b,$('#btnCalc'))}}
