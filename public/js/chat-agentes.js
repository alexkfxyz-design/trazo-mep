/* ================= Chat con los agentes ================= */
// cada agente recibe instrucciones en lenguaje natural; se convierten en reglas que el motor respeta al calcular
const AGENTS={drain:{n:'Desagüe',c:'--drain'},water:{n:'Agua',c:'--cold'},power:{n:'Electricidad',c:'--power'},vent:{n:'Ventilación',c:'--vent'},fire:{n:'Incendio',c:'--fire'},coord:{n:'Coordinador',c:'--brand'}};
const AG_SUG={drain:['No pases tuberías por los dormitorios','Usa diámetro mínimo de 110 mm','Pendiente de 2 %','Mueve la salida a la cocina'],
 water:['Presión de red de 25 m.c.a.','Usa PPR','Diámetro mínimo de 3/4"','No pases por el living'],
 power:['Máximo 8 tomas por circuito','Caída de tensión máxima 2 %','Sección mínima de 2.5 mm²','Ubica el tablero en la cocina'],
 vent:['Diámetro mínimo de 125 mm','No pases ductos por los dormitorios'],fire:['Agrega rociadores','Sin rociadores'],
 coord:['Que instrucciones tienen los agentes','Recalcula','Olvida todas las instrucciones']};
ST.chatAg='drain';
const chN=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
const ROOM_WORDS={dormitorio:/dormitorio|habitacion|pieza|cuarto/,bano:/bano/,cocina:/cocina/,sala:/sala|living|estar/,comedor:/comedor/,pasillo:/pasillo|circulacion|hall/,lavanderia:/lavanderia|logia/,estudio:/estudio|escritorio/,closet:/closet|walk/,balcon:/balcon|terraza/};
function roomsIn(text){const t=chN(text),names=new Set();const all=[];ST.P.levels.forEach(l=>l.rooms.forEach(r=>all.push(r)));
 all.slice().sort((a,b)=>b.name.length-a.name.length).forEach(r=>{const n=chN(r.name);if(n.length>2&&t.includes(n))names.add(r.name)});
 if(!names.size)for(const [ty,rx] of Object.entries(ROOM_WORDS))if(rx.test(t))all.filter(r=>r.type===ty).forEach(r=>names.add(r.name));
 return [...names]}
function inchMm(v,unit,sys){const IN={'0.5':13.8,'0.75':19.9,'1':26,'1.25':32.1,'1.5':40.8,'2':52.5,'3':76.2,'4':101.6};const DR={'1.5':40,'2':50,'3':75,'4':100,'6':150,'8':200};
 if(unit==='in')return sys==='water'?(IN[String(v)]||v*25.4*0.8):(DR[String(v)]||Math.round(v*25));return v}
function parseFrac(s){s=s.replace(',','.');if(s.includes('/')){const [a,b]=s.split('/').map(Number);return a/b}return parseFloat(s)}
// reglas locales: entienden las instrucciones más comunes sin IA
function parseRules(ag,txt){const t=chN(txt),acts=[];let m;const sys=ag==='coord'?null:ag;
 if(/(olvida|borra|reinicia|limpia).*(instruc|regla|todo)/.test(t))acts.push({type:'reset'});
 if(/(que|cuales).*(instruc|regla)|estado|resumen/.test(t))acts.push({type:'status'});
 if(/(no (pases|pase|pasen|cruces|cruce|cruzar|pasar|vayas|atravieses)|evit|sin pasar|que no (pase|cruce))/.test(t)){const rs=roomsIn(txt);if(rs.length)acts.push({type:'avoid',rooms:rs})}
 if(/(ya (puedes|pueden)|permite|quita la restriccion|puedes pasar)/.test(t)){const rs=roomsIn(txt);acts.push({type:'allow',rooms:rs})}
 if((m=t.match(/(diametro|ø|diam\.?)\s*(minimo)?\s*(de|en|a)?\s*(\d+(?:[.,]\d+)?(?:\/\d+)?)\s*(mm|"|pulg|pulgadas|in)?/))){const v=parseFrac(m[4]);const u=(m[5]&&m[5]!=='mm')||(m[4].includes('/'))?'in':'mm';acts.push({type:'set',key:'dmin',value:inchMm(v,u,sys||'drain')})}
 else if((m=t.match(/(\d+(?:\/\d+)?)\s*("|pulgadas|pulg)/))&&/(usa|minimo|tuberia|caneria)/.test(t)){acts.push({type:'set',key:'dmin',value:inchMm(parseFrac(m[1]),'in',sys||'drain')})}
 if((m=t.match(/pendiente\s*(minima|de|del|a)?\s*(de)?\s*(\d+(?:[.,]\d+)?)\s*%/)))acts.push({type:'set',key:'pend',value:parseFloat(m[3].replace(',','.'))});
 if((m=t.match(/(pvc[a-z0-9\- ]{0,18}|cobre[a-z ]{0,12}|ppr|cpvc|hdpe|pex[a-z\- ]{0,6}|polipropileno|thhn[a-z/ ]{0,6}|nh-?80|lsoh[a-z0-9\- ]{0,6}|libre de halogenos)/))&&/(usa|usar|material|con|en|cambia)/.test(t))acts.push({type:'set',key:ag==='power'?'cable':'material',value:m[1].trim().toUpperCase().replace('COBRE','Cobre').replace('POLIPROPILENO','Polipropileno')});
 if((m=t.match(/presion\s*(de red|disponible|de la red)?\s*(de|a|en)?\s*(\d+(?:[.,]\d+)?)/)))acts.push({type:'set',key:'presion',value:parseFloat(m[3].replace(',','.'))});
 if((m=t.match(/(maximo|max\.?|no mas de|hasta)\s*(\d+)\s*(tomas|enchufes|tomacorrientes|puntos de fuerza)/)))acts.push({type:'set',key:'max_tomas',value:+m[2]});
 if((m=t.match(/(maximo|max\.?|no mas de|hasta)\s*(\d+)\s*(luces|puntos de luz|luminarias|centros)/)))acts.push({type:'set',key:'max_luz',value:+m[2]});
 if((m=t.match(/caida\s*(de tension)?\s*(maxima)?\s*(de|del|a)?\s*(\d+(?:[.,]\d+)?)\s*%/)))acts.push({type:'set',key:'caida_max',value:parseFloat(m[4].replace(',','.'))});
 if((m=t.match(/seccion\s*(minima)?\s*(de)?\s*(\d+(?:[.,]\d+)?)\s*mm/)))acts.push({type:'set',key:'sec_min',value:parseFloat(m[3].replace(',','.'))});
 if((m=t.match(/velocidad\s*(maxima)?\s*(de)?\s*(\d+(?:[.,]\d+)?)\s*m\/s/)))acts.push({type:'set',key:'v_max',value:parseFloat(m[3].replace(',','.'))});
 if(/(sin|quita|no (uses|pongas)) (los )?rociadores/.test(t))acts.push({type:'set',key:'rociadores',value:false});else if(/(pon|agrega|usa|incluye|con|anade) (los )?rociadores/.test(t))acts.push({type:'set',key:'rociadores',value:true});
 if((m=t.match(/(ubica|pon|mueve|coloca|lleva|cambia)\s+(el |la )?(tablero|medidor|salida|ducto|shaft)\s+(en|al|a la|a|hacia|cerca de|junto a|dentro de)\s+(.+)/))){const pt=m[3]==='shaft'?'ducto':m[3];const rs=roomsIn(m[5]);if(rs.length)acts.push({type:'move_point',point:pt,room:rs[0]})}
 if(/(recalcula|vuelve a calcular|calcula de nuevo|^calcula)/.test(t))acts.push({type:'calc'});
 return acts}
const KEY_SYS={dmin:null,pend:'drain',material:null,cable:'power',presion:'water',max_tomas:'power',max_luz:'power',caida_max:'power',sec_min:'power',v_max:'water',rociadores:'fire'};
const KEY_TXT={dmin:'diámetro mínimo',pend:'pendiente',material:'material',cable:'conductor',presion:'presión de red',max_tomas:'tomas por circuito',max_luz:'luces por circuito',caida_max:'caída de tensión máxima',sec_min:'sección mínima',v_max:'velocidad máxima',rociadores:'rociadores'};
const KEY_U={dmin:' mm',pend:' %',presion:' m.c.a.',caida_max:' %',sec_min:' mm²',v_max:' m/s'};
function applyActs(ag,acts){const P=ST.P;P.agents=P.agents||{};const out=[];let calc=false,changed=false;
 const cfg=a=>P.agents[a]||(P.agents[a]={});const targets=k=>{if(ag!=='coord')return [ag];const s=KEY_SYS[k];return s?[s]:['drain','water','power','vent','fire']};
 for(const a of acts){
  if(a.type==='reset'){if(ag==='coord'){P.agents={};delete P.params.presion}else delete P.agents[ag];out.push(ag==='coord'?'Borré las instrucciones de todos los agentes.':'Borré mis instrucciones; vuelvo a los valores de la normativa.');changed=true}
  if(a.type==='status')out.push(statusTxt(ag));
  if(a.type==='avoid'&&a.rooms&&a.rooms.length){(ag==='coord'?['drain','water','power','vent','fire']:[ag]).forEach(s=>{const c=cfg(s);c.avoid=[...new Set((c.avoid||[]).concat(a.rooms))]});out.push(`Evitaré pasar por: ${a.rooms.slice(0,8).join(', ')}${a.rooms.length>8?'…':''}. Si no hay otro camino, el recorrido igual puede cruzar, pero con mucho costo.`);changed=true}
  if(a.type==='allow'){(ag==='coord'?['drain','water','power','vent','fire']:[ag]).forEach(s=>{const c=cfg(s);c.avoid=a.rooms&&a.rooms.length?(c.avoid||[]).filter(n=>!a.rooms.includes(n)):[]});out.push(a.rooms&&a.rooms.length?`Ya puedo pasar por ${a.rooms.join(', ')}.`:'Quité las zonas a evitar.');changed=true}
  if(a.type==='set'){if(a.key==='presion'){P.params=P.params||{};P.params.presion=+a.value;out.push(`Presión de red: ${a.value} m.c.a.`);changed=true;continue}
   targets(a.key).forEach(s=>{cfg(s)[a.key]=a.value});const v=typeof a.value==='boolean'?(a.value?'sí':'no'):a.value+(KEY_U[a.key]||'');
   if(a.key==='pend'){const D=normById(P.normId).desague,p=+a.value,lo=[];if(p<D.pend_peq)lo.push(`Ø ≤ ${D.d_lim} mm (ramales) se quedan en ${D.pend_peq} %`);if(p<D.pend_gra)lo.push(`Ø > ${D.d_lim} mm (colector principal) se queda en ${D.pend_gra} %`);
    out.push(lo.length?`Pendiente ${p} %: la aplico donde la norma lo permite. No puedo bajar del mínimo de ${normById(P.normId).nombre}: ${lo.join(' y ')}.`:`Pendiente ${p} %: la aplico a todos los tubos de desagüe, ramales y colector principal.`)}
   else out.push(`${KEY_TXT[a.key]||a.key}: ${v}.`);changed=true}
  if(a.type==='move_point'){let done=false;for(const l of P.levels){const r=l.rooms.find(q=>q.name===a.room);if(!r)continue;const x=+((r.x0+r.x1)/2).toFixed(2),y=+((r.y0+r.y1)/2).toFixed(2);
    if(a.point==='ducto')P.points.ducto={x,y};else P.points[a.point]={lv:l.id,x,y};out.push(`Moví ${PTS[a.point==='ducto'?'ducto':a.point].toLowerCase()} a ${r.name} (${l.name}).`);done=changed=true;break}if(!done)out.push(`No encontré el ambiente «${a.room}».`)}
  if(a.type==='calc')calc=true}
 if(changed){markDirty();if(ST.view==='plano')drawEd()}return {out,calc,changed}}
function statusTxt(ag){const A=ST.P.agents||{};const list=(ag==='coord'?Object.keys(AGENTS).filter(k=>k!=='coord'):[ag]).map(k=>{const c=A[k];if(!c||!Object.keys(c).length)return null;
  return `${AGENTS[k].n}: ${Object.entries(c).map(([kk,v])=>kk==='avoid'?`evitar ${v.join(', ')}`:`${KEY_TXT[kk]||kk} ${typeof v==='boolean'?(v?'sí':'no'):v+(KEY_U[kk]||'')}`).join(' · ')}`}).filter(Boolean);
 const pr=ST.P.params&&ST.P.params.presion;return list.length||pr?list.concat(pr&&(ag==='coord'||ag==='water')?[`Presión de red: ${pr} m.c.a.`]:[]).join('\n'):'No tengo instrucciones especiales; trabajo con los valores de la normativa activa.'}
async function aiActs(ag,txt){const sample=ST.caps&&ST.caps.sample,cl=CLD();if(!sample&&!(cl&&window.TrazoCloud&&window.TrazoCloud.aiJSON))return null;
 const rooms=[...new Set(ST.P.levels.flatMap(l=>l.rooms.map(r=>r.name)))].slice(0,300);
 const prompt=`Eres el agente de ${AGENTS[ag].n} de un software de diseño de instalaciones (MEP). Convierte la instrucción del arquitecto en acciones JSON.
Acciones permitidas:
- {"type":"avoid","rooms":[nombres exactos]} no pasar redes por esos ambientes
- {"type":"allow","rooms":[nombres]} quitar la restricción
- {"type":"set","key":"dmin|pend|material|cable|presion|max_tomas|max_luz|caida_max|sec_min|v_max|rociadores","value":número, texto o booleano} (dmin en mm interiores, pend en %, presion en m.c.a., caida_max en %, sec_min en mm², v_max en m/s)
- {"type":"move_point","point":"tablero|medidor|salida|ducto","room":nombre exacto}
- {"type":"calc"} recalcular · {"type":"reset"} borrar instrucciones · {"type":"status"} contar las instrucciones
Ambientes del proyecto: ${rooms.join(' | ')}
Instrucciones actuales: ${JSON.stringify(ST.P.agents||{})}
Instrucción: «${txt}»
Responde SOLO un objeto JSON: {"actions":[...],"reply":"respuesta breve en español; si algo no se puede hacer explícalo"}`;
 try{const out=sample?await sample.json(prompt,{modelTier:'default'}):await cl.aiJSON(prompt);return out&&Array.isArray(out.actions)?out:null}catch(e){return null}}
async function sendChat(txt){txt=String(txt||'').trim();if(!txt||!ST.P)return;const ag=ST.chatAg;const P=ST.P;P.chat=P.chat||[];P.chat.push({a:ag,r:'u',t:txt,ts:Date.now()});renderChat();
 let acts=parseRules(ag,txt),reply='';if(!acts.length){const ai=await aiActs(ag,txt);if(ai){acts=ai.actions;reply=ai.reply||''}}
 if(!acts.length){P.chat.push({a:ag,r:'a',t:`No pude convertir eso en una regla. Prueba, por ejemplo: «${AG_SUG[ag][0]}».${aiAvail()?'':' (Con la cuenta conectada a IA entiendo instrucciones más libres.)'}`,ts:Date.now()});renderChat();return}
 const res=applyActs(ag,acts);P.chat.push({a:ag,r:'a',t:(reply?reply+'\n':'')+res.out.join('\n'),ts:Date.now()});
 const big=P.levels.reduce((a,l)=>a+l.rooms.length,0)>60;if(res.calc||(res.changed&&ST.R&&!big)){ST.chatPending=ag;P.chat.push({a:ag,r:'a',t:'Recalculando con las nuevas instrucciones…',ts:Date.now()});renderChat();setTimeout(()=>runCalc(),30)}
 else{if(res.changed&&ST.R)P.chat.push({a:ag,r:'a',t:'Pulsa «Calcular instalaciones» para ver el resultado con estas instrucciones.',ts:Date.now()});renderChat()}}
function chatAfterCalc(){const ag=ST.chatPending;if(!ag||!ST.R||!ST.P)return;ST.chatPending=null;const R=ST.R;const keys=ag==='coord'?['drain','water','power','vent','fire']:[ag];
 const ck=R.checks.filter(c=>keys.includes(c.sys)),f=ck.filter(c=>c.st==='fail').length,w=ck.filter(c=>c.st==='warn').length,ok=ck.filter(c=>c.st==='ok').length;
 const T=R.totals||{};const pc=((R.logs||[]).map(l=>(String(l.t).match(/Colector Ø\d+ a ([\d.,]+) %/)||[])[1]).find(Boolean));const tot=ag==='drain'&&T.drain?` · ${fmt(T.drain.len,0)} m de tubería, colector Ø${T.drain.dMain}${pc?` a ${pc} %`:''}`:ag==='water'&&T.water?` · ${fmt(T.water.lc+T.water.lh,0)} m, presión mínima ${fmt(T.water.pmin,1)} m.c.a.`:ag==='power'&&T.power?` · ${T.power.circ} circuitos`:'';
 const bad=ck.filter(c=>c.st==='fail').slice(0,3).map(c=>`✕ ${c.name}: ${c.val}${c.where?' ('+c.where+')':''}`);
 (ST.P.chat=ST.P.chat||[]).push({a:ag,r:"a",t:`Listo: ${ok} verificaciones cumplen, ${w} advertencias, ${f} no cumplen${tot}.${bad.length?'\n'+bad.join('\n'):''}`,ts:Date.now()});renderChat()}
{const _r2=runCalc2;runCalc2=function(){_r2();setTimeout(chatAfterCalc,50)}}
function chatHTML(){const P=ST.P,ag=ST.chatAg,msgs=(P.chat||[]).filter(m=>m.a===ag).slice(-40);
 return `<div class="card chatcard" id="chatcard"><h3>Instrucciones a los agentes</h3>
 <div class="chips">${Object.entries(AGENTS).map(([k,v])=>`<button class="chip" type="button" data-chag="${k}" aria-pressed="${k===ag}"><span class="sw" style="background:var(${v.c})"></span>${v.n}${(P.agents&&P.agents[k]&&Object.keys(P.agents[k]).length)?' ●':''}</button>`).join('')}</div>
 <div class="chatlog" id="chatlog">${msgs.length?msgs.map(m=>`<div class="msg ${m.r==='u'?'me':'ag'}">${m.r==='a'?`<b style="color:var(${AGENTS[m.a].c})">${AGENTS[m.a].n}</b> `:''}${esc(m.t).replace(/\n/g,'<br>')}</div>`).join(''):`<p class="hint">Escribe al agente de ${AGENTS[ag].n.toLowerCase()} cómo quieres que trace su red. Sus reglas se guardan con el proyecto y se aplican en cada cálculo.</p>`}</div>
 <div class="chips sug">${AG_SUG[ag].map(s=>`<button class="chip" type="button" data-chsug="${esc(s)}">${esc(s)}</button>`).join('')}</div>
 <form class="chatin" id="chatform"><input id="chatIn" type="text" autocomplete="off" placeholder="Instrucción para ${esc(AGENTS[ag].n)}…" aria-label="Instrucción para el agente"><button class="btn primary" type="submit">Enviar</button></form></div>`}
function renderChat(){const el=$('#chatcard');if(!el)return;const had=document.activeElement&&document.activeElement.id==='chatIn';el.outerHTML=chatHTML();const lg=$('#chatlog');if(lg)lg.scrollTop=lg.scrollHeight;if(had)$('#chatIn').focus()}
function mountChat(){const box=$('#calc');if(!box||!ST.P)return;if($('#chatcard'))return;box.insertAdjacentHTML('afterbegin',chatHTML());const lg=$('#chatlog');if(lg)lg.scrollTop=lg.scrollHeight}
{const _rc=renderCalc;renderCalc=function(a){_rc(a);mountChat()}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-chag]');if(a){ST.chatAg=a.dataset.chag;renderChat();return}const s=e.target.closest('[data-chsug]');if(s){sendChat(s.dataset.chsug)}});
document.addEventListener('submit',e=>{if(e.target.id!=='chatform')return;e.preventDefault();const i=$('#chatIn');const v=i.value;i.value='';sendChat(v)});
