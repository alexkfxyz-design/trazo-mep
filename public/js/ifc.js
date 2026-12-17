/* ================= Importación de modelos 3D (IFC de Revit, ArchiCAD…) ================= */
// lee pisos, espacios (ambientes), muros, puertas, ventanas, escaleras y aparatos sanitarios; el modelo original se muestra en el 3D
const IFC_LIB='https://cdn.jsdelivr.net/npm/web-ifc@0.0.79';let IFCAPI=null;
async function ifcApi(){if(IFCAPI)return IFCAPI;const bases=[];try{const loc=new URL('vendor/web-ifc',document.baseURI).href;if(/^https?:/.test(loc))bases.push(loc)}catch(e){}bases.push(IFC_LIB);let err=null;
 for(const b of bases){try{if(!window.WebIFC)await loadScript(b+'/web-ifc-api-iife.js');const api=new WebIFC.IfcAPI();api.SetWasmPath(b+'/',true);await api.Init();IFCAPI=api;return api}catch(e){err=e}}
 throw new Error('No se pudo cargar el lector IFC ('+(err&&err.message||err)+')')}
const IFC_FX=[[/(INODORO|EXCUSADO|W\.?C\b|TOILET|WATER ?CLOSET|SANITARIO)/,'wc'],[/(URINARIO|URINAL)/,'urinario'],[/(BIDET|BIDE)/,'bidet'],[/(LAVAMANOS|LAVATORIO|LAVABO|WASH ?HAND|LAVATORY|BASIN)/,'lav'],
 [/(DUCHA|SHOWER)/,'ducha'],[/(TINA|BANERA|BATH ?TUB|BATHTUB|\bBATH\b)/,'tina'],[/(LAVAPLATOS|LAVAVAJILLA|FREGADERO|KITCHEN SINK|\bSINK\b)/,'lavaplatos'],[/(LAVADERO|LAUNDRY TUB|UTILITY SINK)/,'lavadero'],
 [/(LAVADORA|WASHER|WASHING MACHINE)/,'lavadora'],[/(SECADORA|DRYER)/,'secadora'],[/(DISHWASHER)/,'lavavajillas'],[/(TERMA|TERMO|CALENTADOR|WATER HEATER|HEATER)/,'terma'],[/(CALEF)/,'calefont'],
 [/(REFRIGERADOR|NEVERA|FRIDGE|REFRIGERATOR)/,'refrigerador'],[/(COCINA|ESTUFA|STOVE|COOKTOP|RANGE)/,'cocina'],[/(HORNO|OVEN)/,'horno'],[/(SUMIDERO|FLOOR DRAIN|DRAIN)/,'sumidero'],[/(EXTRACTOR|EXHAUST FAN)/,'extractor']];
const IFC_PRE={TOILETPAN:'wc',WCSEAT:'wc',URINAL:'urinario',BIDET:'bidet',WASHHANDBASIN:'lav',SHOWER:'ducha',BATH:'tina',SINK:'lavaplatos',CISTERN:null,SANITARYFOUNTAIN:'bebedero'};
async function ifcRead(file,onStep){const step=m=>onStep&&onStep(m);const api=await ifcApi();step('Abriendo el modelo…');const W=WebIFC;
 const m=api.OpenModel(new Uint8Array(await file.arrayBuffer()),{COORDINATE_TO_ORIGIN:true});
 const ids=t=>{try{const v=api.GetLineIDsWithType(m,t);const o=[];for(let i=0;i<v.size();i++)o.push(v.get(i));return o}catch(e){return []}};const L=id=>{try{return api.GetLine(m,id)}catch(e){return {}}};const V=x=>x&&x.value!==undefined?x.value:x;
 const TN={};[['IFCWALL','wall'],['IFCWALLSTANDARDCASE','wall'],['IFCCURTAINWALL','wall'],['IFCDOOR','door'],['IFCWINDOW','window'],['IFCSPACE','space'],['IFCSLAB','slab'],['IFCROOF','roof'],['IFCSTAIR','stair'],['IFCSTAIRFLIGHT','stair'],
  ['IFCSANITARYTERMINAL','san'],['IFCFLOWTERMINAL','term'],['IFCFURNISHINGELEMENT','furn'],['IFCFURNITURE','furn'],['IFCBUILDINGELEMENTPROXY','proxy'],['IFCELECTRICAPPLIANCE','app'],['IFCOPENINGELEMENT','opening'],['IFCCOLUMN','col'],['IFCBEAM','beam'],['IFCRAILING','rail'],['IFCSITE','site'],['IFCPLATE','plate'],['IFCMEMBER','member'],['IFCCOVERING','cover']]
  .forEach(([k,v])=>{if(W[k]!==undefined)TN[W[k]]=v});
 // pisos y pertenencia de cada elemento
 const sts=ids(W.IFCBUILDINGSTOREY).map(id=>{const l=L(id);return {id,name:String(V(l.LongName)||V(l.Name)||'Nivel'),elevRaw:+V(l.Elevation)||0}});
 const where=new Map();ids(W.IFCRELCONTAINEDINSPATIALSTRUCTURE).forEach(r=>{const l=L(r);const s=V(l.RelatingStructure);(l.RelatedElements||[]).forEach(e=>where.set(V(e),s))});
 ids(W.IFCRELAGGREGATES).forEach(r=>{const l=L(r);const s=V(l.RelatingObject);(l.RelatedObjects||[]).forEach(e=>{if(!where.has(V(e)))where.set(V(e),s)})});
 const stOf=id=>{let s=where.get(id),k=0;while(s!=null&&!sts.some(x=>x.id===s)&&k++<6)s=where.get(s);return sts.some(x=>x.id===s)?s:null};
 // geometría
 step('Leyendo la geometría…');const els=new Map(),ctx=[];let tris=0;const MAXT=2500000;
 const handle=mesh=>{const id=mesh.expressID;const t=TN[api.GetLineType(m,id)]||'other';if(t==='opening')return;let e=els.get(id);if(!e){e={id,t,min:[1e9,1e9,1e9],max:[-1e9,-1e9,-1e9],xz:[]};els.set(id,e)}
  const n=mesh.geometries.size();for(let i=0;i<n;i++){const pg=mesh.geometries.get(i);const g=api.GetGeometry(m,pg.geometryExpressID);const v=api.GetVertexArray(g.GetVertexData(),g.GetVertexDataSize()),ix=api.GetIndexArray(g.GetIndexData(),g.GetIndexDataSize());const M=pg.flatTransformation;
   const nv=v.length/6,P=new Float32Array(nv*3),every=t==='wall'?1:Math.max(1,Math.ceil(nv/300));for(let k=0;k<nv;k++){const x=v[k*6],y=v[k*6+1],z=v[k*6+2];const X=M[0]*x+M[4]*y+M[8]*z+M[12],Y=M[1]*x+M[5]*y+M[9]*z+M[13],Z=M[2]*x+M[6]*y+M[10]*z+M[14];
    P[k*3]=X;P[k*3+1]=Y;P[k*3+2]=Z;if(X<e.min[0])e.min[0]=X;if(Y<e.min[1])e.min[1]=Y;if(Z<e.min[2])e.min[2]=Z;if(X>e.max[0])e.max[0]=X;if(Y>e.max[1])e.max[1]=Y;if(Z>e.max[2])e.max[2]=Z;if(k%every===0)e.xz.push(X,Z,Y)}
   if(t!=='space'&&tris+ix.length/3<MAXT){ctx.push({id,t,pos:P,idx:new Uint32Array(ix),col:[pg.color.x,pg.color.y,pg.color.z,pg.color.w]});tris+=ix.length/3}g.delete()}};
 api.StreamAllMeshes(m,handle);
 ids(W.IFCSPACE).forEach(id=>{try{handle(api.GetFlatMesh(m,id))}catch(e){}});
 // nombres
 const nameOf=id=>{const l=L(id);return [V(l.LongName),V(l.Name),V(l.ObjectType),V(l.Description)].filter(Boolean).join(' ')};
 els.forEach(e=>{e.st=stOf(e.id);const l=L(e.id);e.name=nameOf(e.id);e.label=String(V(l.LongName)||V(l.Name)||'');e.pre=V(l.PredefinedType)});
 // propiedades (Psets) y cantidades (Qto) de cada elemento, incluidas las heredadas de su tipo
 step('Leyendo propiedades…');const props=new Map();const B=v=>v==='T'||v===true?true:v==='F'||v===false?false:v;
 const pdef=pid=>{const pd=L(pid),out={};(pd.HasProperties||[]).forEach(r=>{const p=L(V(r)),pn=V(p.Name);if(!pn)return;const nv=p.NominalValue;out[pn]=B(nv&&nv.value!==undefined?nv.value:V(nv))});
  (pd.Quantities||[]).forEach(r=>{const q=L(V(r)),qn=V(q.Name);if(!qn)return;const v=[q.AreaValue,q.LengthValue,q.VolumeValue,q.CountValue,q.WeightValue].map(V).find(x=>x!=null);out[qn]=v});return [String(V(pd.Name)||''),out]};
 const put=(id,nm,o,under)=>{const P=props.get(id)||{};P[nm]=under?Object.assign({},o,P[nm]||{}):Object.assign(P[nm]||{},o);props.set(id,P)};
 if(W.IFCRELDEFINESBYPROPERTIES!==undefined)ids(W.IFCRELDEFINESBYPROPERTIES).forEach(r=>{const l=L(r);const defs=[].concat(l.RelatingPropertyDefinition||[]);defs.forEach(d=>{const [nm,o]=pdef(V(d));(l.RelatedObjects||[]).forEach(e=>put(V(e),nm,o))})});
 if(W.IFCRELDEFINESBYTYPE!==undefined)ids(W.IFCRELDEFINESBYTYPE).forEach(r=>{const l=L(r),ty=L(V(l.RelatingType));(ty.HasPropertySets||[]).forEach(ps=>{const [nm,o]=pdef(V(ps));(l.RelatedObjects||[]).forEach(e=>put(V(e),nm,o,true))})});
 const pv=(P,k)=>{if(!P)return undefined;for(const ps in P)if(P[ps][k]!==undefined&&P[ps][k]!==null&&P[ps][k]!=='')return P[ps][k];return undefined};
 els.forEach(e=>{const l=L(e.id),P=props.get(e.id);e.ow=+V(l.OverallWidth)||null;e.oh=+V(l.OverallHeight)||null;e.hasName=!!(V(l.LongName)||V(l.Name));e.longName=!!V(l.LongName);
  e.fire=pv(P,'FireRating');e.ext=pv(P,'IsExternal');e.acc=pv(P,'HandicapAccessible');e.exit=pv(P,'FireExit');e.occ=pv(P,'OccupancyNumber');e.area=pv(P,'NetFloorArea')??pv(P,'GrossFloorArea');e.npset=P?Object.keys(P).length:0});
 const elevAttr=ids(W.IFCBUILDINGSTOREY).map(id=>V(L(id).Elevation));sts.forEach((s,i)=>s.hasElev=elevAttr[i]!=null);
 // registro compacto de cada elemento (clase, atributos, propiedades) para revisar con IDS después
 const REV=IFC_REV();const ATT=['GlobalId','Name','Description','ObjectType','Tag','LongName','PredefinedType','OverallWidth','OverallHeight','Elevation'];
 const rec=id=>{const l=L(id),a={};ATT.forEach(k=>{const v=V(l[k]);if(v!=null&&v!=='')a[k]=v});return {id,cls:REV[api.GetLineType(m,id)]||'',st:stOf(id),a,p:props.get(id)||{}}};
 const recs=[...els.keys()].map(rec).concat(sts.map(s=>Object.assign(rec(s.id),{st:s.id})));
 let coord=null;try{const cm=api.GetCoordinationMatrix(m);coord=cm?Array.from(cm):null}catch(e){}
 api.CloseModel(m);return {sts,els,ctx,tris,recs,coord}}
// muro → eje y espesor (rectángulo de área mínima por componentes principales)
function wallSeg(e){const p=e.xz,n=p.length/3;if(n<4)return null;let mx=0,mz=0;for(let i=0;i<n;i++){mx+=p[i*3];mz+=p[i*3+1]}mx/=n;mz/=n;let a=0,b=0,c=0;for(let i=0;i<n;i++){const dx=p[i*3]-mx,dz=p[i*3+1]-mz;a+=dx*dx;b+=dx*dz;c+=dz*dz}
 const ang=0.5*Math.atan2(2*b,a-c),ux=Math.cos(ang),uz=Math.sin(ang);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(let i=0;i<n;i++){const dx=p[i*3]-mx,dz=p[i*3+1]-mz,u=dx*ux+dz*uz,v=-dx*uz+dz*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
 const len=u1-u0,t=v1-v0;if(len<0.1||t<0.02||t>1.2)return null;const cu=(u0+u1)/2,cv=(v0+v1)/2,cx=mx+cu*ux-cv*uz,cz=mz+cu*uz+cv*ux;
 return {x1:cx-ux*len/2,y1:cz-uz*len/2,x2:cx+ux*len/2,y2:cz+uz*len/2,t,h:e.max[1]-e.min[1]}}
// sin espacios IFC: ambientes por relleno entre muros
function roomsFromWalls(walls,ops,bb){const C=0.1,nx=Math.ceil((bb[2]-bb[0])/C)+2,ny=Math.ceil((bb[3]-bb[1])/C)+2;if(nx*ny>9e6)return [];const g=new Uint8Array(nx*ny);
 const seg=(x1,y1,x2,y2,t)=>{const L=Math.hypot(x2-x1,y2-y1),n=Math.ceil(L/(C/2))+1,r=Math.max(1,Math.round(t/2/C));for(let k=0;k<=n;k++){const x=x1+(x2-x1)*k/n,y=y1+(y2-y1)*k/n,i=Math.round((x-bb[0])/C)+1,j=Math.round((y-bb[1])/C)+1;for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){const ii=i+di,jj=j+dj;if(ii>=0&&jj>=0&&ii<nx&&jj<ny)g[jj*nx+ii]=1}}};
 walls.forEach(w=>seg(w.x1,w.y1,w.x2,w.y2,Math.max(w.t,0.1)));ops.forEach(o=>seg(o.x0,o.y0,o.x1,o.y1,0.15));
 const lab=new Int32Array(nx*ny).fill(-1),out=[];let id=0;const st=[];
 for(let s=0;s<nx*ny;s++){if(g[s]||lab[s]>=0)continue;let touch=false,cnt=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;st.push(s);lab[s]=id;
  while(st.length){const c=st.pop(),i=c%nx,j=(c/nx)|0;cnt++;if(i===0||j===0||i===nx-1||j===ny-1)touch=true;x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,j);y1=Math.max(y1,j);
   for(const d of [1,-1,nx,-nx]){const q=c+d;if(q<0||q>=nx*ny||g[q]||lab[q]>=0)continue;if((d===1&&i===nx-1)||(d===-1&&i===0))continue;lab[q]=id;st.push(q)}}
  id++;const area=cnt*C*C;if(touch||area<2)continue;out.push({x0:bb[0]+(x0-1)*C,y0:bb[1]+(y0-1)*C,x1:bb[0]+(x1)*C,y1:bb[1]+(y1)*C,area})}
 return out}
function ifcPlanImage(walls,ops,bb){const k=40,W=Math.min(4096,Math.ceil((bb[2]-bb[0])*k)+80),H=Math.min(4096,Math.ceil((bb[3]-bb[1])*k)+80);const kk=Math.min((W-80)/(bb[2]-bb[0]),(H-80)/(bb[3]-bb[1]));
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);const T=(px,py)=>[40+(px-bb[0])*kk,40+(py-bb[1])*kk];
 x.fillStyle='#222';walls.forEach(w=>{const dx=w.x2-w.x1,dy=w.y2-w.y1,L=Math.hypot(dx,dy)||1,nx=-dy/L*w.t/2,ny=dx/L*w.t/2;const P=[[w.x1+nx,w.y1+ny],[w.x2+nx,w.y2+ny],[w.x2-nx,w.y2-ny],[w.x1-nx,w.y1-ny]].map(p=>T(...p));x.beginPath();x.moveTo(...P[0]);P.slice(1).forEach(p=>x.lineTo(...p));x.closePath();x.fill()});
 x.strokeStyle='#666';x.lineWidth=2;ops.forEach(o=>{const a=T(o.x0,o.y0),b=T(o.x1,o.y1);x.clearRect(Math.min(a[0],b[0])-3,Math.min(a[1],b[1])-3,Math.abs(b[0]-a[0])+6,Math.abs(b[1]-a[1])+6);x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()});
 return {src:c.toDataURL('image/jpeg',0.8),ox:bb[0]-40/kk,oy:bb[1]-40/kk,pxPerM:kk,op:0.5,show:true}}
async function ifcImport(file,mode){progressModal('Cargando el lector IFC…');let D;try{D=await ifcRead(file,m=>stepModal(m))}catch(e){$('#modal').hidden=true;toast('No se pudo leer el IFC: '+e.message,8000);return}
 stepModal('Armando los pisos…',0.7);const {sts,els,ctx}=D;const all=[...els.values()];
 // elevación real de cada piso: mínimo de sus muros/losas; si no, el atributo Elevation
 const scale=sts.some(s=>Math.abs(s.elevRaw)>200)?0.001:1;sts.forEach(s=>{const ys=all.filter(e=>e.st===s.id&&(e.t==='wall'||e.t==='slab'||e.t==='space')).map(e=>e.min[1]).sort((a,b)=>a-b);s.elev=ys.length?ys[Math.floor(ys.length*0.3)]:s.elevRaw*scale});
 // elementos sin piso: al piso más cercano por debajo
 const sorted=sts.slice().sort((a,b)=>a.elev-b.elev);all.forEach(e=>{if(e.st!=null)return;let s=sorted[0];for(const q of sorted)if(e.min[1]>=q.elev-0.3)s=q;e.st=s?s.id:null});
 // piso de referencia (nivel 0): el de cota más cercana a 0 si el modelo trae cotas; si no, el más bajo sobre el terreno
 const g0=sorted.length&&sorted.every(s=>s.hasElev)?sorted.slice().sort((a,b)=>Math.abs(a.elevRaw)-Math.abs(b.elevRaw))[0]:(sorted.find(s=>s.elev>=-0.3)||sorted[0]);const E0=g0?g0.elev:0;
 const xs=all.filter(e=>e.t==='wall'||e.t==='space'||e.t==='slab');const ox=Math.min(...xs.map(e=>e.min[0])),oy=Math.min(...xs.map(e=>e.min[2]));
 const P={id:uid('p'),nombre:file.name.replace(/\.ifc$/i,'').replace(/[_-]+/g,' ').trim(),ubicacion:'',normId:ST.P?ST.P.normId:'pe-rne',params:{presion:18,f_acc:1.2},points:{},levels:[],auto:true,src:'ifc'};
 const base=mode==='add'&&ST.P?ST.P:null;const tgt=base||P;const st={terma:false,hasLav:false};const ctxBy={};const rep={levels:0,rooms:0,walls:0,fx:0,ops:0,names:[]};
 sorted.forEach((s,i)=>{const mine=all.filter(e=>e.st===s.id);const sh=(x,y)=>[+(x-ox).toFixed(3),+(y-oy).toFixed(3)];
  const walls=mine.filter(e=>e.t==='wall').map(e=>{const w=wallSeg(e);if(w){w.fire=e.fire;w.ext=e.ext}return w}).filter(Boolean).map(w=>{const a=sh(w.x1,w.y1),b=sh(w.x2,w.y2);return {id:uid('w'),x1:a[0],y1:a[1],x2:b[0],y2:b[1],t:+w.t.toFixed(3),h:+w.h.toFixed(2),src:'ifc',fire:w.fire||undefined,ext:w.ext}});
  const ops=mine.filter(e=>e.t==='door'||e.t==='window').map(e=>{let [x0,y0]=sh(e.min[0],e.min[2]),[x1,y1]=sh(e.max[0],e.max[2]);const horiz=(x1-x0)>=(y1-y0);const cx=(x0+x1)/2,cy=(y0+y1)/2;const ow=e.ow?(e.ow>20?e.ow/1000:e.ow):0;if(ow>Math.max(x1-x0,y1-y0)){if(horiz){x0=cx-ow/2;x1=cx+ow/2}else{y0=cy-ow/2;y1=cy+ow/2}}
   return {id:uid('o'),type:e.t==='door'?'puerta':'ventana',x0:+(horiz?x0:cx).toFixed(3),y0:+(horiz?cy:y0).toFixed(3),x1:+(horiz?x1:cx).toFixed(3),y1:+(horiz?cy:y1).toFixed(3),h:+(e.oh||e.max[1]-e.min[1]).toFixed(2),sill:+Math.max(0,e.min[1]-s.elev).toFixed(2),src:'ifc',w:e.ow?+(e.ow>20?e.ow/1000:e.ow).toFixed(3):undefined,fire:e.fire||undefined,acc:e.acc,exit:e.exit}});
  let rooms=mine.filter(e=>e.t==='space').map(e=>{const [x0,y0]=sh(e.min[0],e.min[2]),[x1,y1]=sh(e.max[0],e.max[2]);const nm=titleCase(e.label.split(/\s+/).slice(0,5).join(' '))||'Ambiente';
   const up=String(e.name).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');const nrm=t=>String(t).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z ]+/g,' ').replace(/\s+/g,' ').trim();let ty=roomTypeOf(nrm(e.label))||roomTypeOf(nrm(e.name));if(!ty)for(const part of nrm(e.name).split(' '))if(!ty&&part.length>2)ty=roomTypeOf(part);const guess=!ty;ty=ty||'sala';e.tyGuess=guess;return {id:uid('r'),name:nm,type:ty,x0,y0,x1,y1,ventana:true,src:'ifc',areaIfc:e.area!=null?+(+e.area).toFixed(2):undefined,ocup:e.occ!=null?+e.occ:undefined}}).filter(r=>r.x1-r.x0>0.3&&r.y1-r.y0>0.3);
  if(!rooms.length&&walls.length){const bb=[Math.min(...walls.map(w=>Math.min(w.x1,w.x2))),Math.min(...walls.map(w=>Math.min(w.y1,w.y2))),Math.max(...walls.map(w=>Math.max(w.x1,w.x2))),Math.max(...walls.map(w=>Math.max(w.y1,w.y2)))];
   rooms=roomsFromWalls(walls,ops,bb).map((r,k)=>({id:uid('r'),name:`Ambiente ${k+1}`,type:'sala',fromWalls:true,x0:+r.x0.toFixed(2),y0:+r.y0.toFixed(2),x1:+r.x1.toFixed(2),y1:+r.y1.toFixed(2),ventana:true}))}
  // nombres repetidos → numerar
  const cnt={};rooms.forEach(r=>cnt[r.name]=(cnt[r.name]||0)+1);const kk={};rooms.forEach(r=>{if(cnt[r.name]>1){kk[r.name]=(kk[r.name]||0)+1;r.name+=' '+kk[r.name]}});
  const fx=[];mine.filter(e=>['san','term','furn','proxy','app'].includes(e.t)).forEach(e=>{let ty=e.t==='san'&&e.pre&&IFC_PRE[e.pre]!==undefined?IFC_PRE[e.pre]:null;if(!ty){const up=String(e.name).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');for(const [rx,t] of IFC_FX)if(rx.test(up)){ty=t;break}}
   if(!ty){if(e.t==='san')e.unk=true;return}const [x,y]=sh((e.min[0]+e.max[0])/2,(e.min[2]+e.max[2])/2);fx.push({id:uid('f'),type:ty,x,y,src:'ifc'})});
  // ambientes formados entre muros: el tipo sale de los aparatos que contienen
  const NM={bano:'Baño',cocina:'Cocina',lavanderia:'Lavandería'},nn={};rooms.filter(r=>r.fromWalls).forEach(r=>{const tin=fx.filter(f=>f.x>=r.x0&&f.x<=r.x1&&f.y>=r.y0&&f.y<=r.y1).map(f=>f.type);
   const ty=tin.some(t=>['wc','ducha','tina','urinario','bidet'].includes(t))?'bano':tin.some(t=>['lavaplatos','cocina','horno'].includes(t))?'cocina':tin.some(t=>['lavadora','lavadero','secadora'].includes(t))?'lavanderia':null;
   if(ty){r.type=ty;nn[ty]=(nn[ty]||0)+1;r.name=NM[ty]+' '+nn[ty]}delete r.fromWalls});
  if(fx.some(f=>f.type==='terma'||f.type==='calefont'))st.terma=true;
  const stairs=mine.filter(e=>e.t==='stair').map(e=>{const [x0,y0]=sh(e.min[0],e.min[2]),[x1,y1]=sh(e.max[0],e.max[2]);return {id:uid('e'),x0,y0,x1,y1,steps:Math.max(6,Math.round(Math.max(x1-x0,y1-y0)/0.28)),dir:(y1-y0)>=(x1-x0)?"-y":"x",src:"ifc"}}).filter(q=>q.x1-q.x0>0.4&&q.y1-q.y0>0.4);
  if(!rooms.length&&!walls.length)return;
  const next=sorted[i+1];const ftf=next?next.elev-s.elev:2.8;const bbw=walls.length?[Math.min(...walls.map(w=>Math.min(w.x1,w.x2)))-1,Math.min(...walls.map(w=>Math.min(w.y1,w.y2)))-1,Math.max(...walls.map(w=>Math.max(w.x1,w.x2)))+1,Math.max(...walls.map(w=>Math.max(w.y1,w.y2)))+1]:null;
  const auto=defaultFixtures(rooms,fx,st);
  const l={id:uid('l'),name:titleCase(s.name),num:i,elev:+(s.elev-E0).toFixed(2),h:+Math.max(2.2,Math.min(4,(ftf>1.5?ftf:2.8)-0.2)).toFixed(2),rooms,fixtures:fx.concat(auto),openings:ops,stairs,wallsUser:walls,src:{ifc:file.name},bg:bbw?ifcPlanImage(walls,ops,bbw):null};
  tgt.levels.push(l);rep.levels++;rep.rooms+=rooms.length;rep.walls+=walls.length;rep.fx+=fx.length;rep.ops+=ops.length;rep.names.push(l.name);rep.auto=(rep.auto||0)+auto.length;
  // geometría original para el 3D (por nivel, unida por color)
  const buckets={};ctx.filter(c=>{const e=els.get(c.id);return e&&e.st===s.id}).forEach(c=>{const isW=c.t==='wall';const col=(isW?'w':'')+c.col.map(v=>Math.round(v*8)/8).join(',');const b=buckets[col]||(buckets[col]={col:c.col,wall:isW,pos:[],idx:[],n:0});
   const P3=c.pos;for(let k=0;k<P3.length;k+=3){b.pos.push(+(P3[k]-ox).toFixed(3),+(P3[k+1]-E0).toFixed(3),+(P3[k+2]-oy).toFixed(3))}for(let k=0;k<c.idx.length;k++)b.idx.push(c.idx[k]+b.n);b.n+=P3.length/3});
  ctxBy[l.id]=Object.values(buckets).map(b=>({col:b.col,wall:b.wall,pos:new Float32Array(b.pos),idx:new Uint32Array(b.idx)}))});
 if(!rep.levels){$('#modal').hidden=true;toast('El IFC no trae pisos con muros ni espacios que se puedan usar.',7000);return}
 tgt.bim=ifcQuality(file.name,sts,all,sorted);
 // referencia de coordenadas para devolver las instalaciones al mismo lugar del modelo original
 if(!tgt.ifcRef)tgt.ifcRef={file:file.name,ox,oy,E0,coord:D.coord};
 // puntos de conexión y ductos
 const lv=tgt.levels.slice().sort((a,b)=>a.elev-b.elev),ground=lv.find(l=>l.elev>=-0.05&&l.rooms.length)||lv.find(l=>l.rooms.length);
 if(ground){const bx=[Math.min(...ground.rooms.map(r=>r.x0)),Math.min(...ground.rooms.map(r=>r.y0)),Math.max(...ground.rooms.map(r=>r.x1)),Math.max(...ground.rooms.map(r=>r.y1))];const r2=v=>+v.toFixed(2);
  if(!tgt.points.medidor)tgt.points.medidor={lv:ground.id,x:r2(bx[0]+(bx[2]-bx[0])*0.12),y:r2(bx[3]+0.45)};if(!tgt.points.salida)tgt.points.salida={lv:ground.id,x:r2(bx[0]+(bx[2]-bx[0])*0.6),y:r2(bx[3]+0.5)};
  if(!tgt.points.tablero){const fr=ground.rooms.slice().sort((a,b)=>b.y1-a.y1)[0];tgt.points.tablero={lv:ground.id,x:r2(fr.x0+0.15),y:r2(fr.y1-0.3)}}}
 if(tgt.levels.length>1&&!tgt.points.ducto){const pts=autoShafts(tgt,[]);if(pts.length){tgt.points.ducto={x:pts[0][0],y:pts[0][1]};tgt.shafts=pts.slice(1).map(p=>({x:p[0],y:p[1]}))}}
 if(base){markDirty();renderLevels();renderSide()}else{setProject(P);markDirty()}
 {const prev=IFC3D.get(tgt.id)||{};const stName={};sts.forEach(x=>stName[x.id]=titleCase(x.name));const recs=D.recs.map(r=>Object.assign(r,{stn:stName[r.st]||'',f:file.name}));IFC3D.set(tgt.id,Object.assign(prev,ctxBy,{_els:(base&&prev._els?prev._els.filter(r=>r.f!==file.name):[]).concat(recs)}))}ifcCtxSave(tgt.id);
 setTool('sel');showView('plano');ST.lv=(tgt.levels.find(l=>l.name===rep.names[0])||tgt.levels[0]).id;renderLevels();renderSide();fitView();drawEd();
 showModal(`<h3>${base?'Pisos del modelo 3D agregados':'Proyecto creado desde el modelo 3D'}</h3>
  <div class="kpis"><div class="kpi"><b>${rep.levels}</b><span>niveles</span></div><div class="kpi"><b>${rep.rooms}</b><span>ambientes</span></div><div class="kpi"><b>${rep.walls}</b><span>muros</span></div><div class="kpi"><b>${rep.fx}</b><span>aparatos del modelo</span></div></div>
  <div class="diff" style="max-height:28vh;overflow:auto">${lv.filter(l=>rep.names.includes(l.name)).map(l=>`<div><span><b>${esc(l.name)}</b> · nivel ${fmt(l.elev,2)} m · ${l.rooms.length} ambientes · ${(l.wallsUser||[]).length} muros · ${(l.openings||[]).length} vanos</span></div>`).join('')}</div>
  <h4 style="margin:10px 0 4px">Revisión de datos del modelo</h4>${bimHtml(tgt.bim,false)}
  <p class="hint">Los ambientes salen de los <b>espacios</b> del modelo (en Revit: habitaciones exportadas como IfcSpace); si el modelo no los trae se forman entre los muros y quedan como «Ambiente n» para que les pongas nombre. ${rep.auto?`Se propusieron ${rep.auto} aparatos donde el modelo no traía ninguno. `:''}El modelo original se muestra en la vista 3D.</p>
  <div class="row"><button class="btn primary" type="button" data-act="mclose">Revisar el plano</button><button class="btn" type="button" onclick="document.getElementById('modal').hidden=true;showView('modelo')">Ver en 3D</button></div>`)}
// el modelo original no se guarda en la nube (puede pesar decenas de MB): queda en este navegador
const IFC3D=new Map();
function ifcDB(){return new Promise((res,rej)=>{try{const r=indexedDB.open('trazo-ifc',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function ifcCtxSave(pid){try{const db=await ifcDB();const tx=db.transaction('m','readwrite');tx.objectStore('m').put(IFC3D.get(pid),pid)}catch(e){}}
async function ifcCtxLoad(pid){if(IFC3D.has(pid))return IFC3D.get(pid);try{const db=await ifcDB();const v=await new Promise(r=>{const q=db.transaction('m').objectStore('m').get(pid);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(v){IFC3D.set(pid,v);return v}}catch(e){}return null}
// 3D: en los pisos que vienen de un IFC se muestra el modelo original (losas, puertas, ventanas, muebles, techos…) en vez de los muros generados
const IFCLD=new Set();
function ifcCtxFor(l){if(!(l.src&&l.src.ifc)||!ST.P)return null;const pid=ST.P.id,v=IFC3D.get(pid);
 if(v===undefined&&!IFCLD.has(pid)){IFCLD.add(pid);ifcCtxLoad(pid).then(x=>{if(x&&ST.P&&ST.P.id===pid&&V3.lv){build3D(ST.R||V3.emptyR||R3EMPTY)}})}return v&&v[l.id]||null}
{const _bs=buildLevelStatic;buildLevelStatic=function(l,g,c,next){const cx=ifcCtxFor(l);if(!cx)return _bs(l,g,c,next);
  const lc=Object.assign({},l,{fixtures:l.fixtures.filter(f=>f.src!=='ifc'),stairs:(l.stairs||[]).filter(s=>s.src!=='ifc')});return _bs(lc,g,c,next)}}
{const _bw=buildWalls;buildWalls=function(l){if(!(l.src&&l.src.ifc))return _bw(l);const cx=ifcCtxFor(l);
  const lc=Object.assign({},l,{rooms:[],openings:[],walls3d:null,wallsUser:cx&&VOPT.walls!=='cut'?(l.wallsUser||[]).filter(w=>w.src!=='ifc'):(l.wallsUser||[])});_bw(lc);
  const L=V3.lv&&V3.lv[l.id];if(!L||!cx||VOPT.walls==='none')return;const c=V3.c;
  cx.forEach(b=>{if(b.wall&&VOPT.walls==='cut')return;const geo=new THREE.BufferGeometry();const p=new Float32Array(b.pos.length);for(let k=0;k<p.length;k+=3){p[k]=b.pos[k]-c[0];p[k+1]=b.pos[k+1];p[k+2]=b.pos[k+2]-c[1]}
   geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setIndex(new THREE.BufferAttribute(b.idx,1));geo.computeVertexNormals();const a=b.col[3]??1;
   const m=new THREE.MeshStandardMaterial({color:new THREE.Color(b.col[0],b.col[1],b.col[2]),roughness:.85,metalness:0,transparent:a<0.98,opacity:a,side:THREE.DoubleSide});
   const ms=new THREE.Mesh(geo,m);ms.userData.ifc=true;L.walls.add(ms)});V3.dirty=true}}
// importación: los .ifc van por su propio lector; el resto sigue igual
{const _oi=openImport;openImport=async function(files,mode){files=[...files];const ifcs=files.filter(f=>/\.ifc$/i.test(f.name)),rest=files.filter(f=>!/\.ifc$/i.test(f.name));
  for(let i=0;i<ifcs.length;i++)await ifcImport(ifcs[i],i===0&&!rest.length?mode:'add');if(rest.length)return _oi(rest,ifcs.length?'add':mode)}}

/* ---------- revisión de datos del modelo BIM ---------- */
// qué trae y qué le falta al IFC antes de que trabajen los agentes
function ifcQuality(fname,sts,all,sorted){const stN=id=>{const s=sts.find(x=>x.id===id);return s?titleCase(s.name):'sin piso'};const by=t=>all.filter(e=>e.t===t);
 const sp=by('space'),wl=by('wall'),dr=by('door'),wn=by('window'),sa=by('san');
 const counts=[['Pisos',sts.length],['Espacios',sp.length],['Muros',wl.length],['Puertas',dr.length],['Ventanas',wn.length],['Artefactos sanitarios',sa.length],['Escaleras',by('stair').length],['Losas',by('slab').length],['Otros elementos',all.filter(e=>!['space','wall','door','window','san','stair','slab'].includes(e.t)).length]];
 const ex=(arr,lab)=>arr.slice(0,4).map(e=>`${e.label||lab} (#${e.id}) · ${stN(e.st)}`);const issues=[];
 const add=(k,label,sev,arr,lab,why)=>{if(arr.length)issues.push({k,label,sev,n:arr.length,of:lab.of,ex:ex(arr,lab.n),why})};
 add('storey_elev','Pisos sin cota (Elevation)','warn',sts.filter(s=>!s.hasElev).map(s=>({id:s.id,label:s.name,st:s.id})),{n:'Piso',of:sts.length},'la altura de cada piso se estimó desde sus muros y losas');
 if(!sp.length)issues.push({k:'space_none',label:'El modelo no trae espacios (IfcSpace)',sev:'warn',n:1,of:1,ex:[],why:'los ambientes se armaron entre los muros; en Revit hay que exportar las habitaciones (Rooms)'});
 add('space_name','Espacios sin nombre (o solo con número)','warn',sp.filter(e=>!e.hasName||(!e.longName&&/^[^A-Za-zÁÉÍÓÚáéíóúÑñ]*$/.test(e.label))),{n:'Espacio',of:sp.length},'quedan como «Ambiente»: el agente no sabe si es baño, cocina o dormitorio');
 add('space_type','Espacios con nombre no reconocido','info',sp.filter(e=>e.hasName&&e.tyGuess&&/[A-Za-z]/.test(e.label)),{n:'Espacio',of:sp.length},'se tomaron como sala; revisa el tipo en el plano');
 add('space_area','Espacios sin superficie neta (NetFloorArea)','info',sp.filter(e=>e.area==null),{n:'Espacio',of:sp.length},'se usa el área del dibujo');
 add('space_occ','Espacios sin ocupación (OccupancyNumber)','info',sp.filter(e=>e.occ==null),{n:'Espacio',of:sp.length},'sin este dato no se puede calcular la carga de ocupación para incendio y evacuación');
 add('door_w','Puertas sin ancho (OverallWidth)','warn',dr.filter(e=>!e.ow),{n:'Puerta',of:dr.length},'el ancho se midió desde la geometría; hace falta para revisar accesibilidad y evacuación');
 add('door_acc','Puertas sin dato de accesibilidad (HandicapAccessible)','info',dr.filter(e=>e.acc==null),{n:'Puerta',of:dr.length},'necesario para revisar la ruta accesible');
 add('wall_fire','Muros sin resistencia al fuego (FireRating)','warn',wl.filter(e=>!e.fire),{n:'Muro',of:wl.length},'necesario para la revisión de incendio');
 add('wall_ext','Muros sin indicar si son exteriores (IsExternal)','info',wl.filter(e=>e.ext==null),{n:'Muro',of:wl.length},'se dedujo por su posición');
 add('win_size','Ventanas sin medidas (OverallWidth / OverallHeight)','info',wn.filter(e=>!e.ow||!e.oh),{n:'Ventana',of:wn.length},'la superficie de ventana se midió desde la geometría');
 add('san_type','Artefactos sanitarios sin tipo','warn',sa.filter(e=>e.unk),{n:'Artefacto',of:sa.length},'no se sabe si es inodoro, lavamanos o ducha: no se conectan a las redes');
 const tot=sp.length+wl.length+dr.length+wn.length+sa.length;return {file:fname,date:new Date().toLocaleDateString('es-CL'),counts,issues,tot}}
function bimHtml(B,full){if(!B)return '';const warn=B.issues.filter(i=>i.sev==='warn'),info=B.issues.filter(i=>i.sev!=='warn');
 const row=i=>`<div class="ci"><span class="ic" style="color:var(${i.sev==='warn'?'--warn':'--muted'})">●</span><div>${esc(i.label)}: <b>${i.n}${i.of>1?' de '+i.of:''}</b><small>${esc(i.why)}${full&&i.ex.length?' · '+esc(i.ex.join('; ')):''}</small></div></div>`;
 return `<div class="bimc"><p class="hint">${B.counts.filter(c=>c[1]).map(c=>`${esc(c[0])}: <b>${c[1]}</b>`).join(' · ')}</p>
  ${B.issues.length?`<div class="clist">${warn.map(row).join('')}${info.map(row).join('')}</div>`:'<p class="hint">✓ El modelo trae todos los datos que usa Trazo MEP.</p>'}
  ${full?`<h4 style="margin:12px 0 4px">Requisitos de información (IDS)</h4>${B.ids?idsHtml(B.ids,false):'<p class="hint">Sube un archivo .ids (buildingSMART) con los requisitos que debe cumplir el modelo: propiedades, atributos y tipos por elemento.</p>'}<button class="btn sm" type="button" data-ids="1">${B.ids?'Revisar con otro IDS':'Revisar con IDS…'}</button>`:''}</div>`}
{const fi=document.createElement('input');fi.type='file';fi.accept='.ids,.xml';fi.hidden=true;fi.id='fileIds';document.body.appendChild(fi);fi.addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)idsRun(f)});
 document.addEventListener('click',e=>{if(e.target.closest('[data-ids]'))fi.click()})}

/* ---------- revisión con IDS (Information Delivery Specification, buildingSMART) ---------- */
let IFC_REVM=null;function IFC_REV(){if(IFC_REVM)return IFC_REVM;IFC_REVM={};for(const k in WebIFC){const v=WebIFC[k];if(/^IFC[A-Z0-9]+$/.test(k)&&typeof v==='number')IFC_REVM[v]=k}return IFC_REVM}
function idsParse(xml){const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw new Error('el archivo no es un XML válido');
 const kids=(el,name)=>el?[...el.children].filter(c=>c.localName===name):[];const kid=(el,name)=>kids(el,name)[0]||null;
 // valor: simpleValue o restricción xs (enumeration, pattern, rangos, largo)
 const val=el=>{if(!el)return null;const sv=kid(el,'simpleValue');if(sv)return {eq:[sv.textContent.trim()]};const r=kid(el,'restriction');if(!r)return null;const o={};
  const en=kids(r,'enumeration').map(e=>e.getAttribute('value'));if(en.length)o.eq=en;const pt=kids(r,'pattern').map(e=>e.getAttribute('value'));if(pt.length)o.pat=pt;
  for(const k of ['minInclusive','maxInclusive','minExclusive','maxExclusive','length','minLength','maxLength']){const e=kid(r,k);if(e)o[k]=+e.getAttribute('value')}return o};
 const facets=el=>el?[...el.children].map(f=>{const t=f.localName,card=f.getAttribute('cardinality')||(f.getAttribute('minOccurs')==='0'?'optional':'required');
  if(t==='entity')return {t,name:val(kid(f,'name')),pre:val(kid(f,'predefinedType'))};
  if(t==='attribute')return {t,card,name:val(kid(f,'name')),value:val(kid(f,'value'))};
  if(t==='property')return {t,card,pset:val(kid(f,'propertySet')),base:val(kid(f,'baseName')||kid(f,'name')),value:val(kid(f,'value'))};
  return {t,card,unsup:true}}):[];
 const root=doc.documentElement,info=kid(root,'info'),specs=kids(kid(root,'specifications'),'specification');
 return {title:info&&kid(info,'title')?kid(info,'title').textContent.trim():'',specs:specs.map(sp=>({name:sp.getAttribute('name')||'Especificación',desc:sp.getAttribute('description')||'',app:facets(kid(sp,'applicability')),req:facets(kid(sp,'requirements'))}))}}
function idsMatch(R,v){if(!R)return v!==undefined&&v!==null&&v!=='';if(v===undefined||v===null||v==='')return false;const sv=typeof v==='boolean'?(v?'TRUE':'FALSE'):String(v);
 if(R.eq&&!R.eq.some(x=>x===sv||x.toUpperCase()===sv.toUpperCase()||(!isNaN(+x)&&!isNaN(+sv)&&Math.abs(+x-+sv)<1e-6)))return false;
 if(R.pat&&!R.pat.every(p=>{try{return new RegExp('^(?:'+p+')$').test(sv)}catch(e){return true}}))return false;
 const n=+sv;if(R.minInclusive!=null&&!(n>=R.minInclusive))return false;if(R.maxInclusive!=null&&!(n<=R.maxInclusive))return false;if(R.minExclusive!=null&&!(n>R.minExclusive))return false;if(R.maxExclusive!=null&&!(n<R.maxExclusive))return false;
 if(R.length!=null&&sv.length!==R.length)return false;if(R.minLength!=null&&sv.length<R.minLength)return false;if(R.maxLength!=null&&sv.length>R.maxLength)return false;return true}
const idsNames=(R,keys)=>keys.filter(k=>idsMatch(R,k));
// cada faceta: ¿lo cumple el elemento? devuelve [ok, motivo]
function idsFacet(f,e,asReq){const show=R=>{if(!R)return '';if(R.eq)return R.eq.join(' | ');if(R.pat)return 'patrón '+R.pat.join(' | ');const o=[];if(R.minInclusive!=null)o.push('≥ '+R.minInclusive);if(R.minExclusive!=null)o.push('> '+R.minExclusive);if(R.maxInclusive!=null)o.push('≤ '+R.maxInclusive);if(R.maxExclusive!=null)o.push('< '+R.maxExclusive);if(R.length!=null)o.push(R.length+' caracteres');if(R.minLength!=null)o.push('mín. '+R.minLength+' caracteres');if(R.maxLength!=null)o.push('máx. '+R.maxLength+' caracteres');return o.join(' y ')||'un valor'};
 if(f.unsup)return [null,`faceta «${f.t}» no evaluada`];
 if(f.t==='entity'){const ok=idsMatch(f.name,e.cls)&&(!f.pre||idsMatch(f.pre,e.a.PredefinedType));return [ok,ok?'':`es ${e.cls}${e.a.PredefinedType?' · '+e.a.PredefinedType:''}, se pide ${show(f.name)}${f.pre?' · '+show(f.pre):''}`]}
 if(f.t==='attribute'){const ks=idsNames(f.name,Object.keys(e.a));const has=ks.length>0,okv=has&&ks.some(k=>!f.value||idsMatch(f.value,e.a[k]));
  if(f.card==='prohibited')return [!has,has?`no debería tener ${ks.join(', ')}`:''];if(!has)return [f.card==='optional'&&asReq,`falta el atributo ${show(f.name)}`];return [okv,okv?'':`${ks[0]} = «${e.a[ks[0]]}», se pide ${show(f.value)}`]}
 if(f.t==='property'){const hits=[];for(const ps of idsNames(f.pset,Object.keys(e.p)))for(const b of idsNames(f.base,Object.keys(e.p[ps]))){const v=e.p[ps][b];if(v!==undefined&&v!==null&&v!=='')hits.push([ps,b,v])}
  if(f.card==='prohibited')return [!hits.length,hits.length?`no debería tener ${hits[0][0]}.${hits[0][1]}`:''];if(!hits.length)return [f.card==='optional'&&asReq,`falta ${show(f.pset)}.${show(f.base)}`];
  const ok=hits.some(h=>!f.value||idsMatch(f.value,h[2]));return [ok,ok?'':`${hits[0][0]}.${hits[0][1]} = «${hits[0][2]}», se pide ${show(f.value)}`]}
 return [null,'']}
function idsCheck(ids,recs){return ids.specs.map(sp=>{const appl=recs.filter(e=>sp.app.every(f=>idsFacet(f,e,false)[0]!==false));let pass=0;const fails=[];
  const unsup=[...new Set(sp.app.concat(sp.req).filter(f=>f.unsup).map(f=>f.t))];
  for(const e of appl){const why=sp.req.map(f=>idsFacet(f,e,true)).filter(r=>r[0]===false).map(r=>r[1]);if(why.length)fails.push({el:`${e.a.Name||e.a.LongName||e.cls} (#${e.id})${e.stn?' · '+e.stn:''}`,why:why.join('; ')});else pass++}
  const noeval=sp.req.length>0&&sp.req.every(f=>f.unsup);return {name:sp.name,desc:sp.desc,app:appl.length,pass:noeval?0:pass,nfail:noeval?0:fails.length,fails:fails.slice(0,25),unsup,noeval}})}
async function idsRun(file){const P=ST.P;if(!P||!P.bim){toast('Primero importa un modelo IFC.',4000);return}
 const v=await ifcCtxLoad(P.id);const recs=v&&v._els;if(!recs||!recs.length){toast('Los datos del modelo no están en este navegador. Vuelve a importar el IFC aquí para revisarlo con IDS.',7000);return}
 let ids;try{ids=idsParse(await file.text())}catch(e){toast('No se pudo leer el IDS: '+e.message,6000);return}
 if(!ids.specs.length){toast('El archivo no trae especificaciones IDS.',5000);return}
 const specs=idsCheck(ids,recs);P.bim.ids={file:file.name,title:ids.title,date:new Date().toLocaleDateString('es-CL'),specs};markDirty();
 const ok=specs.filter(s=>!s.nfail&&s.app&&!s.noeval).length;showModal(`<h3>Revisión IDS · ${esc(ids.title||file.name)}</h3>${idsHtml(P.bim.ids,true)}<div class="row"><button class="btn primary" type="button" data-act="mclose">Cerrar</button></div>`);
 toast(`${ok} de ${specs.length} especificaciones cumplen.`,4500);if(ST.view==='calculo'&&typeof renderCalc==='function')renderCalc()}
function idsHtml(I,full){if(!I)return '';return `<p class="hint">IDS «${esc(I.title||I.file)}» · revisado ${esc(I.date)} · Calcula de nuevo para verlo en Verificaciones.</p><div class="clist">${I.specs.map(s=>`<div class="ci"><span class="ic" style="color:var(${!s.app||s.noeval?'--muted':s.nfail?'--bad':'--ok'})">${!s.app||s.noeval?'○':s.nfail?'✕':'✓'}</span><div>${esc(s.name)}: <b>${s.noeval?`no evaluada (${s.app} elementos aplican)`:s.app?`${s.pass} de ${s.app} cumplen`:'ningún elemento aplica'}</b><small>${s.desc?esc(s.desc)+' · ':''}${s.unsup.length?'no evaluado: '+esc(s.unsup.join(', '))+' · ':''}${s.fails.slice(0,full?8:2).map(f=>esc(f.el+': '+f.why)).join(' · ')}${s.nfail>(full?8:2)?` · y ${s.nfail-(full?8:2)} más`:''}</small></div></div>`).join('')}</div>`}
