/* ================= Exportar las instalaciones como IFC (para abrir o vincular en Revit, ArchiCAD…) =================
   Escribe un IFC4 con tuberías, ductos y canalizaciones como segmentos con su diámetro real, los aparatos nuevos, el tablero
   y el medidor, agrupados por sistema y con colores. Si el proyecto vino de un IFC, las piezas quedan en las coordenadas del
   modelo original, así que se superponen al vincularlo. */
const IFCX_SYS={drain:{n:'Desagüe',cls:'IFCPIPESEGMENT',pre:'RIGIDSEGMENT',sys:'SEWAGE'},dvent:{n:'Ventilación sanitaria',cls:'IFCPIPESEGMENT',pre:'RIGIDSEGMENT',sys:'VENT'},
 cold:{n:'Agua fría',cls:'IFCPIPESEGMENT',pre:'RIGIDSEGMENT',sys:'DOMESTICCOLDWATER'},hot:{n:'Agua caliente',cls:'IFCPIPESEGMENT',pre:'RIGIDSEGMENT',sys:'DOMESTICHOTWATER'},
 power:{n:'Electricidad',cls:'IFCCABLECARRIERSEGMENT',pre:'CONDUITSEGMENT',sys:'ELECTRICAL'},vent:{n:'Extracción',cls:'IFCDUCTSEGMENT',pre:'RIGIDSEGMENT',sys:'EXHAUST'},
 fire:{n:'Incendio',cls:'IFCPIPESEGMENT',pre:'RIGIDSEGMENT',sys:'FIREPROTECTION'}};
const IFCX_FX={wc:['IFCSANITARYTERMINAL','TOILETPAN'],urinario:['IFCSANITARYTERMINAL','URINAL'],bidet:['IFCSANITARYTERMINAL','BIDET'],lav:['IFCSANITARYTERMINAL','WASHHANDBASIN'],lav_doble:['IFCSANITARYTERMINAL','WASHHANDBASIN'],
 ducha:['IFCSANITARYTERMINAL','SHOWER'],tina:['IFCSANITARYTERMINAL','BATH'],lavaplatos:['IFCSANITARYTERMINAL','SINK'],lavadero:['IFCSANITARYTERMINAL','SINK'],lavadero_doble:['IFCSANITARYTERMINAL','SINK'],
 bebedero:['IFCSANITARYTERMINAL','SANITARYFOUNTAIN'],sumidero:['IFCWASTETERMINAL','FLOORTRAP'],luminaria:['IFCLIGHTFIXTURE','DIRECTIONSOURCE'],toma_extra:['IFCOUTLET','POWEROUTLET'],
 extractor:['IFCFAN','PROPELLORAXIAL'],terma:['IFCELECTRICAPPLIANCE','USERDEFINED'],calefont:['IFCBOILER','WATER']};
const IFCX_PROP={'IFCFLOWTERMINAL':1,'IFCFAN':1};
function ifcGuid(){const c='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let s=c[Math.floor(Math.random()*4)];for(let i=1;i<22;i++)s+=c[Math.floor(Math.random()*64)];return s}
// texto STEP: comillas dobladas y caracteres no ASCII como \X2\hhhh\X0\
function stp(t){if(t==null)return '$';let o='';for(const ch of String(t)){const c=ch.codePointAt(0);if(ch==="'")o+="''";else if(ch==='\\')o+='\\\\';else if(c>=32&&c<127)o+=ch;else o+='\\X2\\'+(c>0xffff?'FFFD':c.toString(16).toUpperCase().padStart(4,'0'))+'\\X0\\'}return `'${o}'`}
const fnum=v=>{v=Math.round((+v||0)*1e6)/1e6;if(Object.is(v,-0))v=0;const s=String(v);return /[.eE]/.test(s)?s:s+'.'};
// transformación del plano de Trazo (x, y en planta; z cota) a coordenadas IFC
function ifcxTransform(P){const ref=P.ifcRef;
 if(!ref||!ref.coord||ref.coord.length!==16)return {pt:([x,y,z])=>[x,-y,z],dir:([x,y,z])=>[x,-y,z],note:'origen del proyecto de Trazo (x hacia la derecha, y hacia arriba en planta)'};
 const m=ref.coord,inv=inv4(m);const ap=(M,v)=>[M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12]*v[3],M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13]*v[3],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14]*v[3]];
 // web-ifc entrega Y hacia arriba: (X, Z, -Y) del IFC; la matriz de coordinación incluye el traslado al origen
 const toIfc=t=>{const o=ap(inv,t);return [o[0],-o[2],o[1]]};
 return {pt:([x,y,z])=>toIfc([x+ref.ox,z+ref.E0,y+ref.oy,1]),dir:([x,y,z])=>{const a=toIfc([0,0,0,0]),b=toIfc([x,z,y,0]);return [b[0]-a[0],b[1]-a[1],b[2]-a[2]]},note:`coordenadas del modelo «${ref.file}»`}}
function inv4(m){const a=m,b=new Array(16);const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33]=a;
 const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
 let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;if(!d)return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];d=1/d;
 b[0]=(a11*b11-a12*b10+a13*b09)*d;b[1]=(a02*b10-a01*b11-a03*b09)*d;b[2]=(a31*b05-a32*b04+a33*b03)*d;b[3]=(a22*b04-a21*b05-a23*b03)*d;b[4]=(a12*b08-a10*b11-a13*b07)*d;b[5]=(a00*b11-a02*b08+a03*b07)*d;b[6]=(a32*b02-a30*b05-a33*b01)*d;b[7]=(a20*b05-a22*b02+a23*b01)*d;
 b[8]=(a10*b10-a11*b08+a13*b06)*d;b[9]=(a01*b08-a00*b10-a03*b06)*d;b[10]=(a30*b04-a31*b02+a33*b00)*d;b[11]=(a21*b02-a20*b04-a23*b00)*d;b[12]=(a11*b07-a10*b09-a12*b06)*d;b[13]=(a00*b09-a01*b07+a02*b06)*d;b[14]=(a31*b01-a30*b03-a32*b00)*d;b[15]=(a20*b03-a21*b01+a22*b00)*d;return b}
function buildIFC(P,R){const L=[];let n=0;const add=s=>{n++;L.push(`#${n}=${s};`);return '#'+n};const X=ifcxTransform(P);const pts=a=>`(${a.map(fnum).join(',')})`;
 const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const cp=p=>add(`IFCCARTESIANPOINT(${pts(p)})`),dr=d=>add(`IFCDIRECTION(${pts(d)})`);
 const O=cp([0,0,0]),DZ=dr([0,0,1]),DX=dr([1,0,0]),WCS=add(`IFCAXIS2PLACEMENT3D(${O},${DZ},${DX})`);
 const ctx=add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${WCS},$)`),body=add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
 const U=[add(`IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)`),add(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`),add(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`),add(`IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)`)];
 const units=add(`IFCUNITASSIGNMENT((${U.join(',')}))`);
 const proj=add(`IFCPROJECT('${ifcGuid()}',$,${stp((P.nombre||'Proyecto')+' · instalaciones')},${stp('Instalaciones trazadas en Trazo MEP · '+X.note)},$,$,$,(${ctx}),${units})`);
 const plc=add(`IFCLOCALPLACEMENT($,${WCS})`);
 const site=add(`IFCSITE('${ifcGuid()}',$,'Sitio',$,$,${plc},$,$,.ELEMENT.,$,$,$,$,$)`),bld=add(`IFCBUILDING('${ifcGuid()}',$,${stp(P.nombre||'Edificio')},$,$,${plc},$,$,.ELEMENT.,$,$,$)`);
 add(`IFCRELAGGREGATES('${ifcGuid()}',$,$,$,${proj},(${site}))`);add(`IFCRELAGGREGATES('${ifcGuid()}',$,$,$,${site},(${bld}))`);
 const lvs=lvOrder(),stOf={},inSt={};lvs.forEach(l=>{const z=X.pt([0,0,l.elev])[2];const sp=add(`IFCLOCALPLACEMENT(${plc},${add(`IFCAXIS2PLACEMENT3D(${cp([0,0,z])},$,$)`)})`);stOf[l.id]=add(`IFCBUILDINGSTOREY('${ifcGuid()}',$,${stp(l.name)},$,$,${sp},$,$,.ELEMENT.,${fnum(z)})`);inSt[stOf[l.id]]=[]});
 add(`IFCRELAGGREGATES('${ifcGuid()}',$,$,$,${bld},(${lvs.map(l=>stOf[l.id]).join(',')}))`);
 // estilos por sistema
 const styleOf={};const style=k=>{if(styleOf[k])return styleOf[k];const c=(typeof MQ_COL!=='undefined'&&MQ_COL[k])||NET_COLOR(k)||'#888888';const h=c.replace('#','');const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
  return styleOf[k]=add(`IFCSURFACESTYLE(${stp((IFCX_SYS[k]||{}).n||k)},.BOTH.,(${add(`IFCSURFACESTYLESHADING(${add(`IFCCOLOURRGB($,${rgb.map(fnum).join(',')})`)},0.)`)}))`)};
 const solidRep=(prof,depth,k)=>{const sol=add(`IFCEXTRUDEDAREASOLID(${prof},$,${DZ},${fnum(depth)})`);add(`IFCSTYLEDITEM(${sol},(${style(k)}),$)`);return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${sol}))`)}))`)};
 const place=(p,axis,ref)=>add(`IFCLOCALPLACEMENT($,${add(`IFCAXIS2PLACEMENT3D(${cp(p)},${dr(axis)},${dr(ref)})`)})`);
 const sysEls={},psetEls={},cnt={};const lvOfZ=z=>{let r=lvs[0];for(const l of lvs)if(z>=l.elev-0.05)r=l;return r};
 const addTo=(lv,el,k,psKey,props)=>{(inSt[stOf[lv.id]]||inSt[stOf[lvs[0].id]]).push(el);if(k)(sysEls[k]=sysEls[k]||[]).push(el);if(psKey){const g=psetEls[psKey]||(psetEls[psKey]={props,els:[]});g.els.push(el)}};
 // 1) tuberías, ductos y canalizaciones: un segmento por tramo recto
 for(const k in R.p3){const S=IFCX_SYS[k];if(!S)continue;const profs={};
  R.p3[k].forEach(e=>{const r=k==='power'?0.0125:Math.max(0.008,e.r||((e.d||20)/2000));const key=k==='vent'?'v'+r:'c'+r;
   const prof=profs[key]||(profs[key]=k==='vent'?add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,$,${fnum(r*2)},${fnum(r*1.6)})`):add(`IFCCIRCLEPROFILEDEF(.AREA.,$,$,${fnum(r)})`));
   for(let i=1;i<e.p.length;i++){const a=X.pt(e.p[i-1]),b=X.pt(e.p[i]);const v=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len=Math.hypot(...v);if(len<0.005)continue;const ax=nrm(v);let rf=Math.abs(ax[2])<0.9?nrm(cross([0,0,1],ax)):[1,0,0];
    const lv=e.lv==='all'?lvOfZ(Math.min(e.p[i-1][2],e.p[i][2])):(lvs.find(l=>l.id===e.lv)||lvOfZ(e.p[i-1][2]));const nm=`${S.n}${e.d?' Ø'+e.d+' mm':''}`;
    const el=add(`${S.cls}('${ifcGuid()}',$,${stp(nm)},$,$,${place(a,ax,rf)},${solidRep(prof,len,k)},$,.${S.pre}.)`);cnt[k]=(cnt[k]||0)+1;
    addTo(lv,el,k,`${k}|${e.d||0}`,[['Sistema',`IFCLABEL(${stp(S.n)})`],['Diametro_mm',`IFCREAL(${fnum(e.d||0)})`],['Origen',`IFCLABEL('Trazo MEP')`]])}})}
 // 2) aparatos que no venían en el modelo original, y puntos de conexión
 lvs.forEach(l=>l.fixtures.forEach(f=>{if(f.src==='ifc')return;const T=IFCX_FX[f.type]||['IFCFLOWTERMINAL',null];const [w,d]=typeof fxFoot==='function'?fxFoot(f):[0.4,0.4];const h=f.type==='luminaria'?0.08:f.type==='toma_extra'?0.08:['tina','ducha'].includes(f.type)?0.15:0.5;
  const z=l.elev+(f.type==='luminaria'?Math.max(2,l.h-0.1):f.type==='toma_extra'?0.3:0);const p=X.pt([f.x,f.y,z]),ax=nrm(X.dir([0,0,1])),rx=nrm(X.dir([1,0,0]));
  const prof=add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,$,${fnum(w)},${fnum(d)})`);const k=FX[f.type]&&FX[f.type].el?'power':'cold';
  const tail=T[1]?`,$,.${T[1]}.`:',$';const el=add(`${T[0]}('${ifcGuid()}',$,${stp(FX[f.type]?FX[f.type].n:f.type)},$,$,${place(p,ax,rx)},${solidRep(prof,h,k)}${tail})`);cnt.fx=(cnt.fx||0)+1;addTo(l,el,null,null,null)}));
 const pt=(key,cls,pre,nm,size,k)=>{const q=P.points[key];if(!q)return;const l=lvs.find(x=>x.id===q.lv)||lvs[0];const z=l.elev+(key==='tablero'?1.5:0);const p=X.pt([q.x,q.y,z]);const prof=add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,$,${fnum(size[0])},${fnum(size[1])})`);
  const el=add(`${cls}('${ifcGuid()}',$,${stp(nm)},$,$,${place(p,nrm(X.dir([0,0,1])),nrm(X.dir([1,0,0])))},${solidRep(prof,size[2],k)},$,.${pre}.)`);addTo(l,el,k,null,null)};
 pt('tablero','IFCELECTRICDISTRIBUTIONBOARD','DISTRIBUTIONBOARD','Tablero eléctrico',[0.45,0.15,0.6],'power');pt('medidor','IFCFLOWMETER','WATERMETER','Medidor de agua',[0.4,0.25,0.3],'cold');
 // 3) contención por piso, sistemas y propiedades
 for(const s in inSt)if(inSt[s].length)add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${ifcGuid()}',$,$,$,(${inSt[s].join(',')}),${s})`);
 for(const k in sysEls){const S=IFCX_SYS[k];const g=add(`IFCDISTRIBUTIONSYSTEM('${ifcGuid()}',$,${stp(S.n)},$,$,${stp(S.n)},.${S.sys}.)`);
  for(let i=0;i<sysEls[k].length;i+=5000)add(`IFCRELASSIGNSTOGROUP('${ifcGuid()}',$,$,$,(${sysEls[k].slice(i,i+5000).join(',')}),$,${g})`);add(`IFCRELSERVICESBUILDINGS('${ifcGuid()}',$,$,$,${g},(${bld}))`)}
 for(const key in psetEls){const G=psetEls[key];const pr=G.props.map(([nm,v])=>add(`IFCPROPERTYSINGLEVALUE(${stp(nm)},$,${v},$)`));const ps=add(`IFCPROPERTYSET('${ifcGuid()}',$,'Trazo_MEP',$,(${pr.join(',')}))`);
  for(let i=0;i<G.els.length;i+=5000)add(`IFCRELDEFINESBYPROPERTIES('${ifcGuid()}',$,$,$,(${G.els.slice(i,i+5000).join(',')}),${ps})`)}
 const now=new Date().toISOString().slice(0,19);
 const head=`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');\nFILE_NAME(${stp((P.nombre||'proyecto')+'-instalaciones.ifc')},'${now}',('Trazo MEP'),('NexusCode Systems'),'Trazo MEP','Trazo MEP','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n`;
 return {text:head+L.join('\n')+'\nENDSEC;\nEND-ISO-10303-21;\n',cnt,note:X.note}}
function exportIFC(){const P=ST.P,R=ST.R;if(!P)return;if(!R||R.error||!R.p3){toast('Primero calcula las instalaciones para exportarlas.',4500);return}
 const out=buildIFC(P,R);const c=out.cnt;const segs=Object.keys(IFCX_SYS).reduce((a,k)=>a+(c[k]||0),0);
 const base=(P.nombre||'proyecto').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 download(base+'-instalaciones.ifc',new Blob([out.text],{type:'application/x-step'}),'application/x-step');
 toast(`IFC con ${segs} tramos${c.fx?` y ${c.fx} aparatos`:''} · ${out.note}.`,6000)}
// accesos: Metrados y panel del 3D
{const _ex=exportX;exportX=function(k){if(k==='ifc')return exportIFC();return _ex(k)}}
{const _rm=renderBom;{renderBom=function(){_rm.apply(this,arguments);const r=document.querySelector('#bom [data-ex="json"]');if(r&&!document.querySelector('#bom [data-ex="ifc"]'))r.insertAdjacentHTML('beforebegin','<button class="btn sm" data-ex="ifc" type="button" title="Tuberías, ductos y aparatos como IFC4 para vincular en Revit o ArchiCAD">IFC para Revit</button>')}}}
document.addEventListener('click',e=>{if(e.target.closest('[data-v3ifc]'))exportIFC()});
{const _rs3=renderSide3;renderSide3=function(){_rs3.apply(this,arguments);const b=document.querySelector('#side3 [data-v3png]');if(b&&!document.querySelector('#side3 [data-v3ifc]'))b.insertAdjacentHTML('afterend','<button class="btn sm" type="button" data-v3ifc="1" title="Exporta las instalaciones como IFC4 para Revit o ArchiCAD">Exportar IFC</button>')}}
