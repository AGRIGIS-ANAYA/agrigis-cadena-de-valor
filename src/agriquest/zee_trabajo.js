/* =====================================================================
   AGRIGIS · ZEE en equipo: gabinete → campo → revisión → aprobada
   · Gabinete: el coordinador elige el lugar y la app propone las zonas.
   · Campo: cada técnico verifica solo las zonas que le asignaron, con GPS,
     ficha y fotos. Funciona sin señal.
   · Revisión: el coordinador aprueba u observa zona por zona.
   · Aprobada: queda cerrada; se ve con un check en «Sectores».
   Las mismas reglas están en la base de datos (agrigis_zee_guardia).
===================================================================== */
(function(){
"use strict";
const I = AQM._I, {S,Z,$,$$,H,num,uid,yo,json,ponEls,ponMapa,ensuciar,nuevoEl,zonasDe} = I;
const ETAPA = {gabinete:"En gabinete",campo:"En campo",revision:"En revisión",aprobado:"Aprobada"};
const ESTADO = {pendiente:["Por verificar","#9e9e9e"],verificada:["Verificada","#43a047"],corregida:["Corregida en campo","#fb8c00"],observada:["Observada","#e53935"],aprobada:["Aprobada","#1b5e20"]};
const TEC = ["#e53935","#1e88e5","#43a047","#fb8c00","#8e24aa","#00897b","#6d4c41","#3949ab","#c0ca33","#d81b60","#00acc1","#5d4037"];
const cat = k=>Z.CATS.find(x=>x.k===k)||Z.CATS[0], est = e=>e.props.estado||"pendiente", fichas = ()=>S.els.filter(e=>e.props.zona_id);
const T = {ver:"zona", equipo:{}, apoyo:new Set(), capas:{}, yo:null, amb:"vraem", sel:null, filtro:""};
document.head.insertAdjacentHTML("beforeend", `<style>
.az-paso{display:flex;gap:4px;margin:8px 0 10px}.az-paso span{flex:1;text-align:center;font-size:11.5px;font-weight:600;padding:8px 2px;border-radius:8px;background:var(--gray-100);color:var(--gray-500)}.az-paso span.ya{background:var(--green-100);color:var(--green-900)}.az-paso span.on{background:var(--green-700);color:#fff}
.az-bar{display:flex;height:12px;border-radius:99px;overflow:hidden;background:var(--gray-100);margin:6px 0}.az-seg{display:flex;gap:5px;margin:8px 0}.az-seg button{flex:1;min-height:36px;font-size:12.5px;padding:6px;border-radius:9px}.az-seg button.on{background:var(--green-700);color:#fff;border-color:var(--green-700)}
.az-big{width:100%;min-height:50px;font-size:15px!important;margin:4px 0}.az-foto{width:100%;border-radius:8px;margin-top:5px}.az-pt{width:13px;height:13px;border-radius:50%;display:inline-block;flex:none}
</style>`);

/* ------------------------------------------------ permisos y equipo */
function gestor(m){ m = m||S.mapa; if(!m||!I.edita(m)) return false; if(m.visibilidad!=="org") return true; return m.created_by===yo() || ["responsable","supervisor"].includes((window.misRoles||{})[m.org_id]); }
const etapa = ()=>(S.mapa&&S.mapa.etapa)||"gabinete";
const puedeZona = e=>{ if(!I.edita(S.mapa)||etapa()==="aprobado") return false; return gestor() || (etapa()==="campo" && e.props.asignado===yo()); };
const marcaCampo = ()=>etapa()==="gabinete" ? {} : gestor() ? {estado:"corregida"} : {estado:"corregida",asignado:yo()};
async function cargarEquipo(){
  const m = S.mapa; if(!m||!m.org_id){ T.equipo = {[yo()]:{nombre:"Yo",rol:"responsable"}}; return; }
  const k = "equipo_"+m.org_id; if(navigator.onLine){ try{ const r = await sb.from("agrigis_org_miembros").select("user_id,nombre,correo,rol,activo").eq("org_id",m.org_id); if(!r.error) await I.meta(k, Object.fromEntries(r.data.map(x=>[x.user_id,{nombre:x.nombre||x.correo||"Técnico",rol:x.rol,activo:x.activo}]))); }catch(e){} }
  T.equipo = (await I.meta(k))||{};
}
const nom = u=>!u ? "Sin asignar" : u===yo() ? "Tú" : (T.equipo[u]||{}).nombre || "Otro usuario";
const colTec = u=>{ const k = Object.keys(T.equipo).sort(), i = k.indexOf(u); return i<0 ? "#bdbdbd" : TEC[i%TEC.length]; };

/* ------------------------------------------------ INICIO: elegir el lugar */
async function lugares(){
  const Lm = await json("limites.json"), s = T.sel||{};
  const op = (L1,v)=>L1.map(x=>`<option value="${H(x[0])}" ${x[0]===v?"selected":""}>${H(x[1])}</option>`).join("");
  if(T.amb==="vraem"){ const F = (await I.geoSector("distritos")).features.map(f=>f.properties).sort((a,b)=>a.Distrito.localeCompare(b.Distrito)); return `<label>Distrito del VRAEM<select id="iU"><option value="">Elige…</option>${op(F.map(p=>[p.Ubigeo,p.Distrito+" – "+p.Provincia]),s.u)}</select></label>`; }
  if(T.amb==="peru"){ let h = `<label>Región<select id="iD"><option value="">Elige…</option>${op(Lm.map(x=>[x.c,x.n]),s.dep)}</select></label>`; if(s.dep){ const F = (await json("limites/"+s.dep+".json")).features.map(f=>f.properties), pr = [...new Set(F.map(p=>p.p))].sort(); h += `<label>Provincia<select id="iP"><option value="">Toda la región</option>${op(pr.map(p=>[p,p]),s.prov)}</select></label><label>Distrito<select id="iU"><option value="">${s.prov?"Toda la provincia":"—"}</option>${op(F.filter(p=>p.p===s.prov).map(p=>[p.u,p.d]),s.u)}</select></label>`; } return h; }
  const A = getCurrentPredio()&&!S.org ? getAreas().filter(a=>a.puntos&&a.puntos.length>2) : []; return `<label>Mi predio<select id="iA"><option value="">Elige…</option>${op(A.map((a,i)=>[String(i),a.nombre+" ("+a.ha+" ha)"]),s.a)}</select></label>`;
}
const bonito = t=>t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(x,a,b)=>a+b.toUpperCase()).replace(/ (De|Del|La|El|Los|Las|Y) /g,x=>x.toLowerCase());
async function geomLugar(s){ /* límite con detalle de ~20 m */
  if(s.geom) return s; const F = (await json("limites/"+(s.dep||s.u.slice(0,2))+".json")).features, f = F.filter(x=>s.u?x.properties.u===s.u:s.prov?x.properties.p===s.prov:true); if(!f.length) return null;
  const p = f[0].properties; return Object.assign(s,{geom:f.length===1?f[0].geometry:{type:"MultiPolygon",coordinates:f.flatMap(x=>Z.poligonos(x.geometry))}, nombre:bonito(s.u?p.d:s.prov?"Provincia de "+p.p:"Región "+((await json("limites.json")).find(x=>x.c===s.dep)||{}).n), clave:s.u?"d:"+s.u:s.prov?"p:"+s.dep+":"+s.prov:"r:"+s.dep, ubic:s.u?bonito(p.d+", "+p.p):s.prov?bonito(p.p):""});
}
async function inicio(){
  if(S.tab!=="zee") return; const P = $("#aqmPanel"); let hL, M; try{ hL = await lugares(); }catch(e){ I.esperar("Necesitas internet la primera vez."); return; }
  M = (await I.leerMapas()).filter(m=>!m.eliminado&&m.tipo==="zee"&&(S.org?m.org_id===S.org.id||m.visibilidad==="vraem":true)); if(S.mapa||S.tab!=="zee") return;
  const s = T.sel&&T.sel.geom ? T.sel : null, hay = s ? M.filter(m=>(m.config||{}).zonaDe===s.clave) : [], of = s&&s.u==="080910", puede = I.puedeZee(), fila = m=>`<button class="aqm-fila" data-id="${m.id}"><span>${H(m.nombre)}<small>${H(I.visTxt(m))}${m.updated_at?" · "+fechaCorta(m.updated_at):""}${m._sucio?" · por subir":""}</small></span><span class="aqm-chip ${m.etapa==="aprobado"?"":"am"}">${ETAPA[m.etapa||"gabinete"]}</span></button>`;
  P.innerHTML = `<div class="card"><h3>¿De qué lugar es la ZEE?</h3><div class="az-seg">${[["vraem","VRAEM"],["peru","Por regiones"],["predio","Mi predio"],["dib","Dibujar"]].map(([k,t])=>`<button data-a="${k}" class="${T.amb===k?"on":""}">${t}</button>`).join("")}</div>${T.amb==="dib"?"":`<div class="aqm-f">${hL}</div>`}
    ${!s?`<p class="aqm-nota">Elige el lugar y te digo si ya tiene ZEE o si hay que hacerla.</p>`:`<div class="aqm-cri"><b style="font-size:15px">${H(s.nombre)}</b> · ${num(Z.areaHa(s.geom),0)} ha
      ${of?`<p class="aqm-nota"><b>Ya tiene ZEE</b> (estudio de Pichari, 30 temas). Puedes verla tal como está, o crear una versión para actualizarla en campo. El estudio original no se modifica.</p><button class="primary az-big" id="iVer">👁 Ver la ZEE existente</button>${puede?`<button class="az-big" id="iAct">🔄 Actualizarla: llevarla a campo</button>`:""}`:""}
      ${hay.length?`<p class="aqm-nota"><b>${hay.length===1?"Ya hay una zonificación":"Ya hay "+hay.length+" zonificaciones"} de este lugar:</b></p>${hay.map(fila).join("")}`:of?"":`<p class="aqm-nota"><b>Todavía no tiene ZEE en AGRIGIS.</b></p>`}
      ${puede?`<button class="${of||hay.length?"":"primary "}az-big" id="iAut">⚡ ${of||hay.length?"Hacer otra desde cero":"Hacer la ZEE de "+H(s.nombre)+" automática"}</button><button class="az-big" id="iMan">⚙️ Elegir yo los criterios y pesos</button>`:`<p class="aqm-nota">Para crear una ZEE pide el servicio a AGRIGIS.</p>`}</div>`}</div>
    <div class="card"><h3>Mis zonificaciones</h3>${M.length?M.sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(fila).join(""):`<p class="aqm-nota">Todavía no hay ninguna.</p>`}<p class="aqm-nota" id="aqmEst"></p></div>`;
  I.pintarEstado(); I.resaltar(s?s.geom:null);
  const cambia = async x=>{ T.sel = x; if(x&&(x.u||x.listo)){ try{ T.sel = await geomLugar(x); }catch(e){ aviso("No se pudo descargar el límite. Revisa tu internet."); } } else if(x&&T.amb==="peru"&&x.dep) T.sel = await geomLugar(x).catch(()=>x); if(T.sel&&T.sel.geom){ const b = Z.bbox(T.sel.geom); S.map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{padding:[15,15]}); } inicio(); };
  $$("[data-a]",P).forEach(b=>b.onclick = ()=>{ T.amb = b.dataset.a; T.sel = null; if(T.amb==="dib") I.trazar("Polygon","Toca el contorno de la zona",async g=>{ const r = await formulario("Nombre del lugar",[{id:"n",label:"Nombre",requerido:true,ph:"Ej.: Microcuenca Omaya"}],"Continuar"); if(r&&r.n){ T.sel = {geom:g,nombre:r.n,clave:"x:"+uid(),ubic:""}; } inicio(); }); inicio(); });
  if($("#iU")) $("#iU").onchange = e=>cambia(e.target.value?{u:e.target.value,dep:e.target.value.slice(0,2),prov:(T.sel||{}).prov}:T.amb==="peru"?{dep:T.sel.dep,prov:T.sel.prov}:null);
  if($("#iD")) $("#iD").onchange = e=>cambia(e.target.value?{dep:e.target.value}:null); if($("#iP")) $("#iP").onchange = e=>cambia({dep:T.sel.dep,prov:e.target.value});
  if($("#iA")) $("#iA").onchange = e=>{ const a = getAreas().filter(x=>x.puntos&&x.puntos.length>2)[+e.target.value]; if(e.target.value===""||!a) return cambia(null); const q = a.puntos.map(p=>[+p[1],+p[0]]); cambia({a:e.target.value,listo:1,geom:{type:"Polygon",coordinates:[[...q,q[0]]]},nombre:a.nombre,clave:"a:"+a.nombre,ubic:""}); };
  $$("[data-id]",P).forEach(b=>b.onclick = ()=>I.abrirMapa(b.dataset.id));
  if($("#iVer")) $("#iVer").onclick = ()=>{ I.fijarLugar({d:"CUSCO",p:"LA CONVENCION",u:"080910"}); S.tema = 1; S.encL = null; I.irA("sectores"); };
  if($("#iAct")) $("#iAct").onclick = ()=>versionOficial(s); if($("#iAut")) $("#iAut").onclick = ()=>crear(s,true); if($("#iMan")) $("#iMan").onclick = ()=>crear(s,false);
  if(!S.vistoZ){ S.vistoZ = true; I.sincronizar().then(async ()=>{ for(const m of (await I.leerMapas()).filter(x=>x._nube&&!x.eliminado&&x.tipo==="zee"&&x.etapa==="campo").slice(0,10)) await I.bajarEls(m.id).catch(()=>{}); /* listas para trabajar sin señal */ if(!S.mapa&&S.tab==="zee"&&!S.modo&&!$(".fm-fondo")) inicio(); }); }
}
async function crear(s, auto){
  const m = await I.nuevoMapa("zee",{nombre:"ZEE de "+s.nombre}); if(!m) return;
  const c = {zona:s.geom,zonaDe:s.clave,lugar:s.nombre,ubic:s.ubic,crit:{},reg:Object.assign({},I.REG,{minima:I.minimaDe(s.geom)})}; m.config = c; m.etapa = "gabinete"; await ponMapa(ensuciar(m)); S.mapa = m; S.els = [];
  if(!auto) return I.asistente();
  const P = $("#aqmPanel"), di = t=>{ const x = $("#zE"); if(x) x.textContent = t; }; P.innerHTML = `<div class="card"><h3>Haciendo la ZEE de ${H(s.nombre)}…</h3><p class="aqm-nota" id="zE">Revisando qué información hay…</p></div>`;
  try{ const {K} = await I.prepararCriterios(c); K.forEach(k=>c.crit[k.id] = {on:k.on}); await I.calcularZee(c,K,di); }catch(e){ console.error(e); di("No se pudo calcular: "+(e.message||"revisa tu internet")+"."); P.insertAdjacentHTML("beforeend",`<div class="aqm-b"><button id="rE">Volver</button></div>`); $("#rE").onclick = ()=>{ I.cerrarMapa(); inicio(); }; }
}
/* La ZEE de Pichari (30 temas) pasa a polígonos editables, guardando su clase original */
async function versionOficial(s){
  const m = await I.nuevoMapa("zee",{nombre:"ZEE de Pichari – actualización "+new Date().getFullYear()}); if(!m) return;
  $("#aqmPanel").innerHTML = `<div class="card"><h3>Preparando la ZEE de Pichari para editar…</h3><p class="aqm-nota">Toma unos segundos.</p></div>`; await new Promise(r=>setTimeout(r,60));
  const M = await json("zee.json"), px = await I.clasesZee(1), t = M.temas.find(x=>x.id===1), W = Math.floor(M.ancho/2), A = Math.floor(M.alto/2), c = new Uint8Array(W*A).fill(255); for(let r=0;r<A;r++) for(let x=0;x<W;x++){ const v = px[r*2*M.ancho+x*2]; if(v) c[r*W+x] = v; }
  const g = {x0:M.x0,y1:M.y1,res:M.res*2,W,H:A}, real = g.res*Math.cos(-12.35*Math.PI/180); Z.generalizar(c,g,Math.round(3/(real*real/1e4)));
  const aCat = x=>/recuperaci/i.test(x)?"recuperacion":/urban/i.test(x)?"urbana":/reserva comunal|para protecci/i.test(x)?"proteccion":/media/i.test(x)?"prod_media":/baja|pesca/i.test(x)?"prod_baja":"prod_media", tx = new Map(t.clases.map(k=>[k.v,k.t]));
  const P = Z.poligonizar(c,g,.75), E = P.map(p=>{ const o = tx.get(p.cat), k = cat(aCat(o)); return nuevoEl(m.id,p.geom,{categoria:k.k,zona:k.t,clase_original:o},"zee"); });
  m.config = {zonaDe:s.clave,lugar:"Pichari",ubic:"Pichari, La Convención",real,resumen:`Parte de la ZEE de Pichari (visor 2020), con ${P.length} zonas de 3 ha o más. Cada zona conserva su clase original. Lo que cambie en campo queda en el historial.`}; m.etapa = "gabinete"; await ponMapa(ensuciar(m)); await ponEls(E); I.resaltar(null); await I.abrirMapa(m.id); aviso(`✓ ${P.length} zonas listas para revisar y repartir.`);
}
async function versionNueva(){
  const o = S.mapa, E = zonasDe(), m = await I.nuevoMapa("zee",{nombre:o.nombre+" – nueva versión"}); if(!m) return; m.config = Object.assign({},o.config,{acta:null,publicada_de:null}); m.etapa = "gabinete"; await ponMapa(ensuciar(m));
  await ponEls(E.map(e=>{ const p = Object.assign({},e.props); ["estado","asignado","observacion","revisor","origen_id"].forEach(k=>delete p[k]); return nuevoEl(m.id,e.geom,p,"zee"); })); I.cerrarMapa(); await I.abrirMapa(m.id); I.sincronizar();
}
/* Información base del gabinete: el archivo queda como mapa y entra como criterio */
async function subirBase(f){
  aviso("Leyendo "+f.name+"…"); let F; try{ F = (await I.leerArchivo(f)).filter(x=>/Poly/.test(x.geom.type)); }catch(e){ aviso("No se pudo leer. Usa un shapefile en .zip (con .shp, .dbf, .shx y .prj), KML o GeoJSON."); return; } if(!F.length||F.length>20000){ aviso(F.length?"Tiene más de 20 000 polígonos. Simplifícalo en QGIS.":"El archivo no tiene polígonos."); return; }
  const b = Z.bbox({coordinates:F.map(x=>x.geom.coordinates)}), z = Z.bbox(S.cfgZ.zona); if(b[2]<z[0]||b[0]>z[2]||b[3]<z[1]||b[1]>z[3]){ aviso("Ese archivo no cae dentro de la zona. Revisa que tenga el .prj correcto."); return; }
  const r = await formulario("Información base",[{id:"n",label:"Nombre",valor:f.name.replace(/\.\w+$/,"").replace(/_/g," "),requerido:true},{id:"r",label:"¿Qué es?",tipo:"select",valor:"produce",opciones:[{v:"produce",t:"Suelos o capacidad de la tierra (aptitud para producir)"},{v:"protege",t:"Cobertura, bosques o valor ecológico"},{v:"riesgo",t:"Peligros (huaico, deslizamiento, inundación)"},{v:"conflicto",t:"Uso actual inadecuado"},{v:"fijo",t:"Define la zona (centros poblados, áreas protegidas)"}]}],"Subir"); if(!r) return;
  const o = S.mapa, ks = [...new Set(F.slice(0,300).flatMap(x=>Object.keys(x.props)))], n = {id:uid(),nombre:r.n,tipo:"mapa",visibilidad:o.visibilidad,org_id:o.org_id,orgs_permitidas:[],compartido_admin:false,sector:null,config:{campos:ks.slice(0,40).map(k=>({k,t:k.replace(/_/g," ")})),campo:"",etiqueta:"",color:"#ffeb3b",colores:{}},eliminado:false,created_by:yo()};
  await ponMapa(ensuciar(n)); await ponEls(F.map(x=>nuevoEl(n.id,x.geom,x.props,"archivo"))); I.propio(n.id,r.r); I.sincronizar();
}

/* ------------------------------------------------ dibujo de la ZEE */
const colorZ = e=>T.ver==="avance" ? ESTADO[est(e)][1] : T.ver==="tecnico" ? colTec(e.props.asignado) : cat(e.props.categoria).c;
function pintar(){
  if(S.capaM) S.map.removeLayer(S.capaM); const mia = e=>!gestor()&&etapa()==="campo"&&e.props.asignado===yo();
  S.capaM = L.layerGroup().addTo(S.map); const Zs = zonasDe(), tecnico = !gestor()&&etapa()==="campo"&&I.edita(S.mapa);
  L.geoJSON(Zs.map(e=>({type:"Feature",properties:{e},geometry:e.geom})),{interactive:false,style:f=>{ const e = f.properties.e, m = mia(e); return {renderer:S.rMio,color:m?"#fff":T.ver==="zona"&&e.props.bloque?colorZ(e):"#333",weight:m?2.5:.8,fillColor:colorZ(e),fillOpacity:tecnico&&!m?S.opac*.35:S.opac}; }}).addTo(S.capaM);
  fichas().forEach(e=>{ const c = e.geom.coordinates; L.circleMarker([c[1],c[0]],{renderer:S.rMio,radius:5,color:"#fff",weight:2,fillColor:e.props.coincide==="Sí"?"#2e7d32":"#ef6c00",fillOpacity:1,interactive:false}).addTo(S.capaM); });
}
/* Capas de apoyo: el VRAEM ya está hecho, solo se marca un check */
const APOYO = [["distritos","Límites de distritos"],["predios","Predios (catastro)"],["via_nacional","Red vial nacional"],["via_departamental","Red vial departamental"],["via_vecinal","Red vial vecinal"],["nativas","Comunidades nativas"],["campesinas","Comunidades campesinas"],["anp","Áreas naturales protegidas"],["cuencas","Cuencas"]];
async function apoyo(){
  for(const k in T.capas) if(!T.apoyo.has(k)){ S.map.removeLayer(T.capas[k]); delete T.capas[k]; }
  const m = S.mapa; for(const k of T.apoyo){ if(T.capas[k]) continue; try{ const u = ((m.config||{}).zonaDe||"").slice(2), C = (await json("sectores.json")).capas.find(c=>c.id===k)||{color:"#ffeb3b"}, F = k==="predios"?await I.prediosDe(u):(await I.geoSector(k)).features; if(S.mapa!==m||!T.apoyo.has(k)||T.capas[k]) continue; T.capas[k] = L.geoJSON({type:"FeatureCollection",features:F},{interactive:false,renderer:S.rMio,style:{color:C.color,weight:C.grosor||(k==="predios"?1:2),fill:false}}).addTo(S.map); }catch(e){ T.apoyo.delete(k); aviso("No se pudo abrir esa capa. Revisa tu internet."); } }
}
function limpiar(){ for(const k in T.capas) S.map.removeLayer(T.capas[k]); T.capas = {}; T.apoyo.clear(); T.ver = "zona"; T.filtro = ""; }

/* ------------------------------------------------ PANEL */
async function panel(){
  const m = S.mapa, c = m.config||{}, g = gestor(), et = etapa(), Zs = zonasDe(), ed = I.edita(m)&&et!=="aprobado"; await cargarEquipo(); if(S.mapa!==m) return;
  const tot = Zs.reduce((s,e)=>s+Z.areaHa(e.geom),0)||1, porC = {}, porE = {}; Zs.forEach(e=>{ const h = Z.areaHa(e.geom), x = est(e); porC[e.props.categoria] = (porC[e.props.categoria]||0)+h; (porE[x]=porE[x]||[0,0]); porE[x][0]++; porE[x][1]+=h; });
  const pc = await I.conCatastro((c.zonaDe||"").slice(2)), ix = Object.keys(ETAPA).indexOf(et), asig = Zs.filter(e=>e.props.asignado), mias = asig.filter(e=>e.props.asignado===yo()), hechas = Zs.filter(e=>["verificada","corregida","aprobada"].includes(est(e))).length;
  const P = $("#aqmPanel"); if(S.tab!=="zee") return;
  P.innerHTML = `<div class="card"><div class="aqm-b"><button id="mV">← Zonificaciones</button></div><h3>${H(m.nombre)} <span class="aqm-chip ${et==="aprobado"?"":"am"}">${et==="aprobado"?(c.acta&&c.acta.doc?"Aprobada · "+H(c.acta.doc):"Aprobada por el equipo técnico"):"Propuesta – no oficial"}</span></h3><p class="aqm-nota">${H(I.visTxt(m))} · <span id="aqmEst"></span></p>
    <div class="az-paso">${Object.values(ETAPA).map((t,i)=>`<span class="${i===ix?"on":i<ix?"ya":""}">${i+1}. ${["Gabinete","Campo","Revisión","Aprobada"][i]}</span>`).join("")}</div>${guia(g,et,Zs,mias,hechas)}</div>
    ${!g&&et==="campo"&&mias.length?listaZonas(mias,"Mis zonas"):""}
    <div class="card"><div class="az-seg">${[["zona","Zonas"],["avance","Avance"],["tecnico","Técnicos"]].map(([k,t])=>`<button data-v="${k}" class="${T.ver===k?"on":""}">${t}</button>`).join("")}</div>
      ${T.ver==="zona"?Z.CATS.slice(1).concat(Z.CATS[0]).filter(k=>porC[k.k]).map(k=>ley(k.c,k.t,`${num(porC[k.k])} ha · ${num(porC[k.k]/tot*100,1)} %`)).join("")+ley("transparent","<b>Total</b>",num(tot)+" ha")
      :T.ver==="avance"?`<div class="az-bar">${Object.keys(ESTADO).filter(k=>porE[k]).map(k=>`<i style="width:${porE[k][0]/Zs.length*100}%;background:${ESTADO[k][1]}"></i>`).join("")}</div>`+Object.keys(ESTADO).filter(k=>porE[k]).map(k=>ley(ESTADO[k][1],ESTADO[k][0],`${porE[k][0]} zonas · ${num(porE[k][1],0)} ha`)).join("")
      :[...new Set(Zs.map(e=>e.props.asignado||""))].map(u=>{ const q = Zs.filter(e=>(e.props.asignado||"")===u), h = q.filter(e=>["verificada","corregida","aprobada"].includes(est(e))).length; return ley(colTec(u),H(nom(u)),`${u?h+" de ":""}${q.length} zonas`); }).join("")}
      <div class="aqm-rng">Transparencia<input type="range" id="zO" min="0.15" max="1" step="0.05" value="${S.opac}"></div>
      <details><summary class="aqm-nota"><b>Ver encima otras capas</b></summary>${c.fuera?`<p class="aqm-nota">Estas capas son del VRAEM; fuera de él solo verás las que alcancen la zona.</p>`:""}${APOYO.filter(a=>a[0]!=="predios"||pc).map(([k,t])=>`<label class="aqm-c" style="padding:7px 0"><input type="checkbox" data-ap="${k}" ${T.apoyo.has(k)?"checked":""}><span>${t}</span></label>`).join("")}</details></div>
    ${g&&(et==="revision"||et==="campo")?listaZonas(Zs.filter(e=>et==="revision"?est(e)!=="aprobada":est(e)!=="pendiente"),et==="revision"?"Zonas por revisar":"Lo que ya reportó el equipo"):""}
    ${c.resumen?`<div class="card"><h3>Cómo se calculó</h3><p class="aqm-nota">${H(c.resumen)}</p>${c.coincide?`<p class="aqm-nota">${H(c.coincide)}</p>`:""}</div>`:""}
    <div class="card"><h3>Mapa y datos</h3><div class="aqm-b"><button class="primary" id="xP">🖨 Lámina para imprimir</button><button id="xG">GeoJSON (QGIS)</button><button id="xK">KML</button><button id="xX">Excel con fichas</button></div>${g?`<div class="aqm-b"><button id="mH">Historial</button><button id="mO">Nombre y acceso</button>${et==="aprobado"?"":`<button id="mB" class="danger">Eliminar</button>`}</div>`:""}</div>`;
  I.pintarEstado(); I.exportes(); $("#mV").onclick = ()=>{ I.cerrarMapa(); inicio(); };
  $$("[data-v]",P).forEach(b=>b.onclick = ()=>{ T.ver = b.dataset.v; pintar(); panel(); }); $("#zO").onchange = e=>{ S.opac = +e.target.value; pintar(); }; $$("[data-ap]",P).forEach(i=>i.onchange = ()=>{ i.checked?T.apoyo.add(i.dataset.ap):T.apoyo.delete(i.dataset.ap); apoyo(); });
  $$("[data-z]",P).forEach(b=>b.onclick = ()=>{ const e = S.els.find(x=>x.id===b.dataset.z); if(e){ const q = Z.bbox(e.geom); I.resaltar(e.geom); S.map.fitBounds([[q[1],q[0]],[q[3],q[2]]],{maxZoom:17,padding:[35,35]}); S.map.getContainer().scrollIntoView({block:"center",behavior:"smooth"}); const d = dentroDe(e.geom); setTimeout(()=>abrir(e,L.latLng(d[1],d[0])),350); } });
  const on = (q,f)=>{ const b = $(q); if(b) b.onclick = f; };
  on("#gP",I.pintarZona); on("#gC",aCampo); on("#gR",()=>{ if(!Zs.some(e=>e.props.ajuste)||confirm("Recalcular reemplaza las zonas, incluidas las que corregiste a mano. Quedan en el historial. ¿Continuar?")){ S.cfgZ = JSON.parse(JSON.stringify(c)); I.asistente(); } }); on("#gRe",aCampo); on("#gV",()=>mover("revision","La ZEE pasa a revisión. Los técnicos ya no podrán modificarla.")); on("#gF",()=>mover("campo","La ZEE vuelve a campo para que corrijan lo observado.")); on("#gA",aprobarTodas); on("#gX",cerrar); on("#gAb",()=>mover("revision","La ZEE se reabre y deja de estar aprobada.")); on("#gN",versionNueva); on("#gPub",publicar); on("#tU",()=>ubicarme()); on("#mH",I.historial); on("#mB",()=>I.borrarMapa(m)); on("#mO",()=>I.acceso(m,async f=>{ f(); await ponMapa(ensuciar(m)); panel(); I.sincronizar(); }));
}
const ley = (c,t,v)=>`<div class="aqm-l"><i class="aqm-m" style="background:${c}${c==="transparent"?";border:0":""}"></i><span>${t}</span><b>${v}</b></div>`;
function guia(g, et, Zs, mias, hechas){
  const pf = mias.filter(e=>["pendiente","observada"].includes(est(e))).length;
  if(et==="aprobado"){ const a = (S.mapa.config||{}).acta||{}; return `<p class="aqm-nota">Cerrada el ${H(fechaCorta(a.fecha||""))}${a.resp?" por "+H(a.resp):""}. ${a.zonas?`<b>${a.aprobadas} de ${a.zonas} zonas</b> se verificaron y aprobaron en campo${a.aprobadas<a.zonas?"; el resto queda como propuesta de gabinete":""}. `:""}Ya no se modifica.</p>${g?`<div class="aqm-b">${window.esAdmin&&S.mapa.visibilidad!=="vraem"&&S.mapa.visibilidad!=="servicio"?`<button class="primary" id="gPub">👁 Hacerla visible en Sectores</button>`:""}<button id="gN">Crear nueva versión</button><button id="gAb">Reabrir</button></div>`:""}`; }
  if(!g) return et==="campo" ? (mias.length?`<p class="aqm-nota"><b>Te faltan ${pf} de ${mias.length} zonas.</b> Tus zonas tienen borde blanco. Toca una, llena la ficha en el lugar y corrige el límite si hace falta.</p><button class="primary az-big" id="tU">📍 ¿En qué zona estoy?</button>`:`<p class="aqm-nota">No tienes zonas asignadas en esta ZEE.</p>`) : `<p class="aqm-nota">${et==="gabinete"?"El coordinador la está preparando. Te aparecerán tus zonas cuando pase a campo.":"En revisión. Si algo se observa, volverá a tus zonas."}</p>`;
  if(et==="gabinete") return `<p class="aqm-nota">Revisa la propuesta, corrige lo evidente y envíala a tus técnicos para certificarla en campo.</p><button class="primary az-big" id="gC">🚶 Enviar a campo y repartir zonas</button><div class="aqm-b"><button id="gP">🖌 Pintar una zona</button>${(S.mapa.config||{}).zona?`<button id="gR">Criterios e información base</button>`:""}</div>`;
  if(et==="campo") return `<p class="aqm-nota"><b>${hechas} de ${Zs.filter(e=>e.props.asignado).length} zonas asignadas ya tienen trabajo de campo.</b></p><div class="aqm-b"><button class="primary" id="gV">Pasar a revisión</button><button id="gRe">Repartir de nuevo lo pendiente</button><button id="gP">🖌 Pintar</button><button id="tU">📍 ¿En qué zona estoy?</button></div>`;
  return `<p class="aqm-nota">Abre cada zona, mira su ficha y fotos, y apruébala u obsérvala.</p><div class="aqm-b"><button class="primary" id="gA">✔ Aprobar todas las verificadas</button><button class="primary" id="gX">Cerrar y aprobar la ZEE</button><button id="gF">Devolver a campo</button><button id="gP">🖌 Pintar</button></div>`;
}
function listaZonas(L1, t){
  const p = T.pos, d = e=>{ if(!p) return 0; const q = dentroDe(e.geom); return distKm(p.lat,p.lng,q[1],q[0]); }, or = gestor() ? {corregida:0,verificada:1,observada:2,pendiente:3,aprobada:4} : {observada:0,pendiente:1,corregida:2,verificada:3,aprobada:4}; const L2 = L1.slice().sort((a,b)=>or[est(a)]-or[est(b)]||d(a)-d(b)||Z.areaHa(b.geom)-Z.areaHa(a.geom));
  return `<div class="card"><h3>${t} (${L1.length})</h3>${L2.slice(0,80).map(e=>`<button class="aqm-fila" data-z="${e.id}"><i class="az-pt" style="background:${ESTADO[est(e)][1]}"></i><span style="flex:1">${H(cat(e.props.categoria).t)}<small>${ESTADO[est(e)][0]} · ${H(nom(e.props.asignado))}${p?" · a "+num(d(e),1)+" km":""}${e.props.observacion?" · "+H(e.props.observacion):""}</small></span><b style="font-size:12.5px">${num(Z.areaHa(e.geom),1)} ha</b></button>`).join("")||`<p class="aqm-nota">Nada por ahora.</p>`}${L2.length>80?`<p class="aqm-nota">Se listan 80 de ${L2.length}; todas están en el mapa.</p>`:""}</div>`;
}
/* Un punto bien adentro de la zona (para llegar y para el globo) */
const _in = new WeakMap();
function dentroDe(g){ if(_in.has(g)) return _in.get(g); const b = Z.bbox(g); let m = [b[0],b[1]], best = -1; const N = 14, ins = []; for(let i=0;i<N;i++) for(let j=0;j<N;j++){ const x = b[0]+(i+.5)/N*(b[2]-b[0]), y = b[1]+(j+.5)/N*(b[3]-b[1]); ins.push(Z.dentro(g,x,y)); } for(let i=0;i<N;i++) for(let j=0;j<N;j++){ if(!ins[i*N+j]) continue; let r = 0; for(;r<N;r++){ let ok = true; for(let a=-r-1;a<=r+1&&ok;a++) for(const [u,v] of [[i+a,j-r-1],[i+a,j+r+1],[i-r-1,j+a],[i+r+1,j+a]]) if(u<0||v<0||u>=N||v>=N||!ins[u*N+v]){ ok = false; break; } if(!ok) break; } if(r>best){ best = r; m = [b[0]+(i+.5)/N*(b[2]-b[0]),b[1]+(j+.5)/N*(b[3]-b[1])]; } } if(best<0) m = Z.poligonos(g)[0][0][0]; _in.set(g,m); return m; }

/* ------------------------------------------------ etapas */
async function etapaA(x, extra){ const m = S.mapa; m.etapa = x; if(extra) m.config = Object.assign({},m.config,extra); await ponMapa(ensuciar(m)); await I.recargarMapa(); await I.sincronizar(); }
async function mover(x, t){ if(!confirm(t+" ¿Continuar?")) return; await I.sincronizar(); await etapaA(x); aviso("✓ "+ETAPA[x]); }
async function aCampo(){
  const m = S.mapa, rep = etapa()==="campo", eq = Object.entries(T.equipo).filter(([u,x])=>x.activo!==false), Z0 = zonasDe().filter(e=>rep?["pendiente","observada"].includes(est(e)):true); let Zs = Z0; if(!Zs.length){ aviso("No hay zonas pendientes."); return; }
  const c = []; if(m.org_id) eq.sort((a,b)=>a[1].nombre.localeCompare(b[1].nombre)).forEach(([u,x])=>c.push({id:"u_"+u,label:x.nombre+(x.rol==="tecnico"?"":" ("+x.rol+")"),tipo:"select",valor:x.rol==="tecnico"?"si":"no",opciones:[{v:"si",t:"Sí, le tocan zonas"},{v:"no",t:"No"}]}));
  c.push({id:"blo",label:"Dividir las zonas grandes en bloques de hasta (ha)",tipo:"number",valor:rep?0:sugerido(Zs,Math.max(1,eq.filter(x=>x[1].rol==="tecnico").length))},{id:"min",label:"Verificar solo zonas desde (ha)",tipo:"number",valor:0},{id:"cats",label:"¿Qué zonas van a campo?",tipo:"select",valor:"todas",opciones:[{v:"todas",t:"Todas"},{v:"sinprot",t:"Todas menos las de protección"},{v:"prod",t:"Solo las productivas y de recuperación"}]});
  const r = await formulario(m.org_id?"Repartir zonas entre tu equipo":"Trabajo de campo", c, rep?"Repartir":"Enviar a campo"); if(!r) return;
  const us = m.org_id ? eq.map(x=>x[0]).filter(u=>r["u_"+u]==="si") : [yo()]; if(!us.length){ aviso("Elige al menos a una persona. Los técnicos se registran en Instituciones → Técnicos."); return; }
  if(+r.blo>0) Zs = await enBloques(Zs,+r.blo);
  const van = Zs.filter(e=>Z.areaHa(e.geom)>=(+r.min||0)&&(r.cats==="todas"||(r.cats==="sinprot"?e.props.categoria!=="proteccion":/^prod|recup/.test(e.props.categoria)))); if(!van.length){ aviso("Con ese filtro no queda ninguna zona."); return; }
  /* reparto por cercanía y carga pareja: se corta el territorio en franjas de trabajo equivalente */
  const pz = e=>1+Math.sqrt(Z.areaHa(e.geom))/12, parte = (L1,U1)=>{ if(U1.length===1||!L1.length){ L1.forEach(e=>A.set(e.id,U1[0])); return; } const q = L1.map(e=>dentroDe(e.geom)), dx = Math.max(...q.map(x=>x[0]))-Math.min(...q.map(x=>x[0])), dy = Math.max(...q.map(x=>x[1]))-Math.min(...q.map(x=>x[1])), k = dx>dy?0:1, o = L1.slice().sort((a,b)=>dentroDe(a.geom)[k]-dentroDe(b.geom)[k]), h = Math.floor(U1.length/2), meta = o.reduce((s,e)=>s+pz(e),0)*h/U1.length; let s = 0, i = 0; while(i<o.length&&s+pz(o[i])/2<meta) s += pz(o[i++]); parte(o.slice(0,i),U1.slice(0,h)); parte(o.slice(i),U1.slice(h)); }, A = new Map(); parte(van,us);
  await ponEls(Zs.map(e=>{ const u = A.get(e.id), p = Object.assign({},e.props); if(u){ p.asignado = u; p.estado = est(e); } else delete p.asignado; e.props = p; return ensuciar(e); })); T.ver = "tecnico";
  if(rep){ await I.recargarMapa(); I.sincronizar(); } else await etapaA("campo"); aviso(`✓ ${van.length} zonas repartidas entre ${us.length} ${us.length===1?"persona":"personas"}.`);
}
/* Nadie verifica 15 000 ha en una visita: las zonas grandes se cortan en bloques de trabajo */
const sugerido = (L1,n)=>{ const t = L1.reduce((s,e)=>s+Z.areaHa(e.geom),0), v = t/(n*25); return [1,2,5,10,25,50,100,200,300,500,1000,2000].find(x=>x>=v)||2000; };
async function enBloques(L1, max){
  const gr = L1.filter(e=>Z.areaHa(e.geom)>max*1.5); if(!gr.length) return L1; aviso("Dividiendo las zonas grandes…"); await new Promise(r=>setTimeout(r,30)); const N = [], W = [];
  for(const e of gr){ const h = Z.areaHa(e.geom), g = Z.malla(e.geom,Math.max(1,Math.min((S.mapa.config||{}).real||60,Math.sqrt(max*1e4)/10))), lado = Math.max(3,Math.round(Math.sqrt(max*1e4)/g.real)), nc = Math.ceil(g.W/lado); let P = [];
    /* hasta 250 bloques por pasada */
    const tot = nc*Math.ceil(g.H/lado); for(let k=0;k<tot;k+=250){ const c = new Uint8Array(g.W*g.H).fill(255); let hay = false; for(let i=0;i<c.length;i++){ if(!g.mask[i]) continue; const b = Math.floor(Math.floor(i/g.W)/lado)*nc+Math.floor((i%g.W)/lado); if(b>=k&&b<k+250){ c[i] = b-k; hay = true; } } if(hay) P = P.concat(Z.poligonizar(c,g,.75)); }
    /* los retazos pequeños quedan como bloque propio solo si valen la visita */
    P.forEach(p=>N.push(nuevoEl(S.mapa.id,p.geom,Object.assign({},e.props,{bloque:1}),"zee"))); e.eliminado = true; W.push(ensuciar(e)); }
  await ponEls(W.concat(N)); S.els = S.els.filter(e=>!e.eliminado).concat(N); return L1.filter(e=>!e.eliminado).concat(N);
}
async function aprobarTodas(){ const L1 = zonasDe().filter(e=>["verificada","corregida"].includes(est(e))); if(!L1.length){ aviso("No hay zonas verificadas por aprobar."); return; } if(!confirm(`¿Aprobar ${L1.length} zona(s) verificadas o corregidas en campo?`)) return; L1.forEach(e=>{ e.props = Object.assign({},e.props,{estado:"aprobada",revisor:yo()}); ensuciar(e); }); await ponEls(L1); await I.recargarMapa(); I.sincronizar(); }
async function cerrar(){
  if(!navigator.onLine){ aviso("Para cerrar la ZEE necesitas internet."); return; } const Zs = zonasDe(), f = Zs.filter(e=>est(e)!=="aprobada"), as = f.filter(e=>e.props.asignado).length; if(as&&!confirm(`Quedan ${as} zona(s) asignadas sin aprobar. ¿Cerrar de todos modos?`)) return;
  const r = await formulario("Cerrar y aprobar la ZEE",[{id:"resp",label:"Responsable técnico",valor:(window.perfilApp||{}).nombre||"",requerido:true},{id:"cip",label:"Colegiatura o cargo"},{id:"doc",label:"Ordenanza o resolución que la aprueba (si ya existe)",ph:"Déjalo vacío si aún no es oficial"}],"Cerrar ZEE"); if(!r) return;
  await I.sincronizar(); if((await I.leerEls(S.mapa.id)).some(e=>e._sucio)){ if(S.nube!==false){ aviso("Hay cambios que no se pudieron subir. Revisa tu conexión e intenta otra vez."); return; } }
  await etapaA("aprobado",{acta:{fecha:todayISO(),resp:r.resp,cip:r.cip,doc:r.doc,zonas:Zs.length,aprobadas:Zs.length-f.length,fichas:fichas().length}}); aviso(r.doc?"✓ ZEE aprobada.":"✓ ZEE aprobada por el equipo técnico. Aún no es oficial: falta la norma que la apruebe.");
}
/* Copia limpia (sin técnicos, fichas ni fotos) que se ve con un check en Sectores */
async function publicar(){
  const m = S.mapa; if(!S.nube){ aviso("Para publicarla necesitas conexión con la nube."); return; } const r = await formulario("Hacerla visible en Sectores",[{id:"v",label:"¿Quién la podrá ver?",tipo:"select",valor:"vraem",opciones:[{v:"vraem",t:"Todos los usuarios de AGRIGIS"},{v:"servicio",t:"Solo instituciones que elija"}]},{id:"n",label:"Nombre",valor:m.nombre,requerido:true}],"Publicar"); if(!r) return; let orgs = []; if(r.v==="servicio"){ orgs = await I.elegirOrgs([]); if(!orgs) return; }
  aviso("Publicando…"); const id = uid(), c = m.config||{}, k = {zonaDe:c.zonaDe,lugar:c.lugar,acta:c.acta?{fecha:c.acta.fecha,doc:c.acta.doc,resp:c.acta.resp}:null,resumen:c.resumen,real:c.real,publicada_de:m.id,fuente:"AGRIGIS"}; let e = (await sb.from("agrigis_mapas").insert({id,nombre:r.n,tipo:"zee",visibilidad:r.v,orgs_permitidas:orgs,config:k})).error; const L1 = zonasDe().map(x=>({id:uid(),mapa_id:id,geom:x.geom,props:Object.fromEntries(["categoria","zona","clase_original","motivo"].filter(q=>x.props[q]).map(q=>[q,x.props[q]])),origen:"zee"}));
  for(let i=0;i<L1.length&&!e;i+=150) e = (await sb.from("agrigis_mapa_elementos").insert(L1.slice(i,i+150))).error; if(!e) e = (await sb.from("agrigis_mapas").update({etapa:"aprobado"}).eq("id",id)).error;
  if(e){ await sb.from("agrigis_mapas").update({eliminado:true}).eq("id",id); aviso("No se pudo publicar: "+e.message); return; }
  for(const v of (await I.leerMapas()).filter(x=>!x.eliminado&&x.id!==id&&(x.config||{}).publicada_de===m.id)) await sb.from("agrigis_mapas").update({eliminado:true}).eq("id",v.id);
  await I.sincronizar(); aviso("✓ Ya aparece en Sectores → Zonificaciones (ZEE). Se activa con un check.");
}

/* ------------------------------------------------ zona: globo, ficha y revisión */
function abrir(e0, ll){
  const c0 = e0.geom.coordinates, e = e0.props.zona_id ? S.els.find(x=>x.id===e0.props.zona_id)||zonasDe().find(x=>Z.dentro(x.geom,c0[0],c0[1])) : e0; if(!e) return; const g = gestor(), et = etapa(), p = e.props, k = cat(p.categoria), mia = puedeZona(e), F = fichasDe(e).sort((a,b)=>String(b.props.fecha).localeCompare(a.props.fecha)), q = dentroDe(e.geom); I.resaltar(e.geom);
  I.globo(ll,`<h4><i class="aqm-m" style="background:${k.c};vertical-align:-3px"></i> ${H(k.t)}</h4>${p.clase_original?`<p class="aqm-nota">Original: ${H(p.clase_original)}</p>`:""}<div class="k"><span>Área</span><b>${num(Z.areaHa(e.geom))} ha</b></div><div class="k"><span>Estado</span><b style="color:${ESTADO[est(e)][1]}">${ESTADO[est(e)][0]}</b></div>${p.asignado?`<div class="k"><span>Técnico</span><b>${H(nom(p.asignado))}</b></div>`:""}${p.motivo?`<div class="k"><span>Motivo</span><b>${H(p.motivo)}</b></div>`:""}${p.observacion?`<div class="k"><span>Observación</span><b style="color:#c62828">${H(p.observacion)}</b></div>`:""}
    <div class="aqm-b">${mia&&et==="campo"?`<button class="primary" id="bF">📋 Ficha de campo</button>`:""}${et==="revision"&&g?`<button class="primary" id="bA">✔ Aprobar</button><button id="bO">Observar</button>`:""}${mia?`<button id="bC">Cambiar zona</button><button id="bL">✂️ Corregir límite</button>`:""}${F.length?`<button id="bV">Ver fichas (${F.length})</button>`:""}<a class="aqm-nota" style="align-self:center" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${q[1].toFixed(6)},${q[0].toFixed(6)}">Cómo llegar</a>${g&&et==="campo"&&S.mapa.org_id?`<button id="bR">Cambiar técnico</button>`:""}<button id="bI">Datos del lugar</button></div>`,
  [["#bF",()=>fichaCampo(e)],["#bC",()=>I.cambiarZona(e)],["#bL",I.pintarZona],["#bV",()=>verFichas(e,F)],["#bA",()=>revisar(e,"aprobada")],["#bO",()=>revisar(e,"observada")],["#bR",()=>reasignar(e)],["#bI",()=>{ const d = document.createElement("div"); d.className = "card"; $("#aqmPanel").prepend(d); I.ficha(e.geom,k.t,[],d); d.scrollIntoView({block:"start",behavior:"smooth"}); }]]);
}
async function guardar(e, p){ e.props = Object.assign({},e.props,p); await ponEls([ensuciar(e)]); await I.recargarMapa(); I.sincronizar(); }
async function revisar(e, x){ if(x==="aprobada"){ await guardar(e,{estado:x,observacion:"",revisor:yo()}); return; } const r = await formulario("Observar la zona",[{id:"o",label:"¿Qué debe corregir el técnico?",tipo:"area",requerido:true,valor:e.props.observacion||""}],"Observar"); if(r&&r.o){ await guardar(e,{estado:x,observacion:r.o,revisor:yo()}); aviso("Observada. Usa «Devolver a campo» para que la corrija."); } }
async function reasignar(e){ const r = await formulario("Cambiar técnico",[{id:"u",label:"Técnico",tipo:"select",valor:e.props.asignado||"",opciones:Object.entries(T.equipo).filter(x=>x[1].activo!==false).map(([v,x])=>({v,t:x.nombre}))}],"Asignar"); if(r&&r.u) guardar(e,{asignado:r.u}); }
const posicion = ()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude,pre:Math.round(p.coords.accuracy)}),no,{enableHighAccuracy:true,timeout:25000,maximumAge:5000}):no(new Error("sin GPS")));
async function ubicarme(){ aviso("Buscando tu posición…"); try{ T.pos = await posicion(); }catch(x){ aviso("No se pudo usar el GPS. Actívalo y permite la ubicación."); return; } const p = T.pos, e = zonasDe().find(x=>Z.dentro(x.geom,p.lng,p.lat)); S.map.setView([p.lat,p.lng],17); await panel(); if(T.mPos) S.map.removeLayer(T.mPos); T.mPos = L.circleMarker([p.lat,p.lng],{radius:8,color:"#fff",weight:3,fillColor:"#2979ff",fillOpacity:1,interactive:false}).addTo(S.map); if(e) abrir(e,L.latLng(p.lat,p.lng)); else aviso("Estás fuera de la zona de esta ZEE. La lista ya está ordenada por cercanía."); }
function metrosA(g, p){ if(Z.dentro(g,p.lng,p.lat)) return 0; const kx = 111320*Math.cos(p.lat*Math.PI/180); let m = 1e9; Z.poligonos(g).flat().forEach(a=>{ for(let i=1;i<a.length;i++) m = Math.min(m,L.LineUtil.pointToSegmentDistance(L.point(0,0),L.point((a[i-1][0]-p.lng)*kx,(a[i-1][1]-p.lat)*110600),L.point((a[i][0]-p.lng)*kx,(a[i][1]-p.lat)*110600))); }); return Math.round(m); }
/* Si la zona se cortó al corregirla, sus fichas siguen valiendo por el lugar donde se tomaron */
const fichasDe = e=>{ const vivas = new Set(zonasDe().map(x=>x.id)); return fichas().filter(x=>x.props.zona_id===e.id||x.props.zona_id===e.props.origen_id||(!vivas.has(x.props.zona_id)&&Z.dentro(e.geom,x.geom.coordinates[0],x.geom.coordinates[1]))); };
const S1 = L1=>[{v:"",t:"—"},...L1];
async function fichaCampo(e){
  let pos = null; aviso("Tomando tu posición GPS…"); try{ pos = await posicion(); }catch(x){ if(!confirm("No se pudo leer el GPS. La ficha quedará sin posición comprobada. ¿Seguir?")) return; }
  const fuera = pos ? metrosA(e.geom,pos) : null; if(fuera>Math.max(30,pos.pre) && !confirm(`Estás a ${fuera} m de esta zona. Lo normal es llenar la ficha dentro de ella. ¿Seguir?`)) return;
  const r = await formulario("Ficha de campo · "+cat(e.props.categoria).t,[
    {id:"coincide",label:"¿La zona propuesta coincide con lo que ves?",tipo:"select",valor:"Sí",opciones:["Sí","En parte","No"]},
    {id:"nueva",label:"Si no coincide, ¿qué zona es?",tipo:"select",valor:"",opciones:S1(Z.CATS.slice(1).map(k=>({v:k.k,t:k.t})))},
    {id:"uso",label:"Uso actual",tipo:"select",valor:"",opciones:S1(["Cultivo permanente","Cultivo temporal","Pastos","Bosque primario","Bosque secundario o purma","Suelo desnudo","Centro poblado","Agua o humedal","Extracción minera"])},
    {id:"cultivo",label:"Cultivo principal o especie",ph:"Cacao, café, coca…"},
    {id:"pendiente",label:"Pendiente observada",tipo:"select",valor:"",opciones:S1(["0–4 %","4–8 %","8–15 %","15–25 %","25–50 %","50–75 %","Más de 75 %"])},
    {id:"textura",label:"Textura del suelo (al tacto)",tipo:"select",valor:"",opciones:S1(["Arenosa","Franco arenosa","Franca","Franco limosa","Franco arcillosa","Arcillosa"])},
    {id:"profundidad",label:"Profundidad efectiva",tipo:"select",valor:"",opciones:S1(["Menos de 25 cm","25–50 cm","50–100 cm","Más de 100 cm"])},
    {id:"drenaje",label:"Drenaje",tipo:"select",valor:"",opciones:S1(["Bueno","Moderado","Imperfecto","Pobre o encharcado"])},
    {id:"pedregosidad",label:"Piedras en superficie",tipo:"select",valor:"",opciones:S1(["Sin piedras","Pocas","Abundantes"])},
    {id:"ph",label:"pH medido (si llevas equipo)",tipo:"number"},
    {id:"erosion",label:"Erosión",tipo:"select",valor:"",opciones:S1(["Sin erosión","Ligera","Moderada","Severa (cárcavas)"])},
    {id:"peligro",label:"Señales de peligro",tipo:"select",valor:"",opciones:S1(["Ninguna","Deslizamiento","Huaico","Inundación","Erosión de ribera","Incendio"])},
    {id:"nota",label:"Observaciones",tipo:"area"},{id:"foto1",label:"Foto del paisaje",tipo:"foto"},{id:"foto2",label:"Foto del suelo o evidencia",tipo:"foto"}],"Guardar ficha"); if(!r) return;
  if(r.coincide==="No"&&!r.nueva){ aviso("Elige qué zona es, porque marcaste que no coincide."); return fichaCampo(e); }
  const q = pos?[+pos.lng.toFixed(7),+pos.lat.toFixed(7)]:dentroDe(e.geom), p = {nombre:"Ficha de campo",zona_id:e.id,asignado:e.props.asignado||yo(),fecha:new Date().toISOString(),zona_propuesta:cat(e.props.categoria).t}; ["coincide","uso","cultivo","pendiente","textura","profundidad","drenaje","pedregosidad","ph","erosion","peligro","nota"].forEach(k=>{ if(r[k]) p[k] = r[k]; }); if(pos) Object.assign(p,{gps_precision_m:pos.pre,gps_fuera_m:fuera}); else p.gps = "Sin GPS";
  const f = nuevoEl(S.mapa.id,{type:"Point",coordinates:q},p,"app"), fo = []; for(const k of ["foto1","foto2"]) if(r[k]){ try{ fo.push(await comprimir(r[k])); }catch(x){ aviso("No se pudo leer una foto."); } } f.props.fotos = fo.length; await ponEls([f]);
  if(fo.length){ const c = (await I.meta("fotos"))||[]; fo.forEach(d=>c.push({id:uid(),mapa_id:S.mapa.id,elemento_id:f.id,foto:d,lat:pos?pos.lat:null,lng:pos?pos.lng:null,tomada_en:p.fecha})); await I.meta("fotos",c); }
  const cambia = r.nueva&&r.nueva!==e.props.categoria, k = cat(cambia?r.nueva:e.props.categoria); await guardar(e,{categoria:k.k,zona:k.t,estado:cambia||r.coincide!=="Sí"?"corregida":"verificada",observacion:"",...(cambia?{ajuste:"Campo",motivo:r.nota||"Verificado en campo"}:{})});
  aviso(r.coincide==="En parte"?"✓ Ficha guardada. Ahora usa «Corregir límite» para pintar la parte que cambia.":"✓ Ficha guardada"+(navigator.onLine?".":" en el celular; subirá cuando haya señal."));
}
function comprimir(f){ return new Promise((ok,no)=>{ const u = URL.createObjectURL(f), i = new Image(); i.onload = ()=>{ let w = 1100, d; for(const q of [.72,.6,.5,.42]){ const k = Math.min(1,w/Math.max(i.width,i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width*k); c.height = Math.round(i.height*k); c.getContext("2d").drawImage(i,0,0,c.width,c.height); d = c.toDataURL("image/jpeg",q); if(d.length<190000) break; w *= .82; } URL.revokeObjectURL(u); ok(d); }; i.onerror = no; i.src = u; }); }
async function subirFotos(){ const c = (await I.meta("fotos"))||[]; if(!c.length) return; const q = []; for(const f of c){ const r = await sb.from("agrigis_mapa_fotos").insert(f); if(r.error&&r.error.code!=="23505") q.push(f); } await I.meta("fotos",q); }
async function verFichas(e, F){
  const d = document.createElement("div"); d.className = "card"; d.innerHTML = `<div class="aqm-b"><button id="vC">✖ Cerrar fichas</button></div>${F.map(f=>`<h3>${new Date(f.props.fecha).toLocaleString("es-PE")} · ${H(nom(f.props.asignado))}</h3><table class="aqm-t">${Object.entries(f.props).filter(([k,v])=>!/^(nombre|zona_id|asignado|fecha|fotos)$/.test(k)&&v!==""&&v!=null).map(([k,v])=>`<tr><td>${H(k.replace(/_/g," "))}</td><td>${H(v)}</td></tr>`).join("")}</table><div data-f="${f.id}">${f.props.fotos?"Cargando fotos…":""}</div>`).join("")}`; $("#aqmPanel").prepend(d); $("#vC").onclick = ()=>d.remove(); d.scrollIntoView({block:"start",behavior:"smooth"});
  const loc = (await I.meta("fotos"))||[]; for(const f of F.filter(x=>x.props.fotos)){ let fo = loc.filter(x=>x.elemento_id===f.id).map(x=>x.foto); if(navigator.onLine&&S.nube){ const r = await sb.from("agrigis_mapa_fotos").select("foto").eq("elemento_id",f.id); if(!r.error) fo = fo.concat(r.data.map(x=>x.foto)); } const c = $(`[data-f="${f.id}"]`,d); if(c) c.innerHTML = fo.filter(x=>/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)).map(x=>`<img class="az-foto" alt="Foto de campo" src="${x}">`).join("")||"Las fotos se verán con internet."; }
}
const filasFichas = ()=>fichas().map(f=>{ const z = S.els.find(x=>x.id===f.props.zona_id), c = f.geom.coordinates, o = {fecha:f.props.fecha,tecnico:nom(f.props.asignado),zona_actual:z?cat(z.props.categoria).t:"",estado_zona:z?ESTADO[est(z)][0]:"",latitud:c[1],longitud:c[0],utm:I.utm(c[1],c[0])}; Object.entries(f.props).forEach(([k,v])=>{ if(!/^(nombre|zona_id|asignado|fecha)$/.test(k)) o[k] = v; }); return o; });

/* ------------------------------------------------ mapa con rótulo */
async function pdf(){
  const m = S.mapa, c = m.config||{}, ro = c.rotulo||{}, o = m.org_id?orgPorId(m.org_id):null, pe = window.perfilApp||{};
  const r = await formulario("Mapa en PDF",[{id:"titulo",label:"Título",valor:ro.titulo||"Zonificación Ecológica y Económica – "+(c.lugar||m.nombre),requerido:true},{id:"institucion",label:"Institución",valor:ro.institucion||(o?o.nombre:"AGRIGIS Consultores & Constructores S.A.C.")},{id:"elaborado",label:"Elaborado por",valor:ro.elaborado||pe.nombre||""},{id:"revisado",label:"Revisado por",valor:ro.revisado||""},{id:"ubicacion",label:"Ubicación",valor:ro.ubicacion||c.ubic||""},{id:"lamina",label:"N.º de lámina",valor:ro.lamina||"Z-01"},{id:"papel",label:"Papel",tipo:"select",valor:ro.papel||"a4",opciones:[{v:"a4",t:"A4 horizontal"},{v:"a3",t:"A3 horizontal"}]}],"Crear PDF"); if(!r) return;
  if(gestor()&&etapa()!=="aprobado"){ m.config = Object.assign({},c,{rotulo:r}); await ponMapa(ensuciar(m)); I.sincronizar(); }
  const Zs = zonasDe(), le = {}; Zs.forEach(e=>{ const k = cat(e.props.categoria); (le[k.t]=le[k.t]||{c:k.c,n:0,ha:0}); le[k.t].n++; le[k.t].ha += Z.areaHa(e.geom); }); const fi = fichas().length, ve = Zs.filter(e=>["verificada","corregida","aprobada"].includes(est(e))).length, ap = etapa()==="aprobado", a = c.acta||{};
  let logo = null; if(o&&o.logo_url){ try{ const i = new Image(); i.crossOrigin = "anonymous"; i.src = o.logo_url; await i.decode(); const k = document.createElement("canvas"); k.width = k.height = 240; const q = Math.min(240/i.width,240/i.height); k.getContext("2d").drawImage(i,(240-i.width*q)/2,(240-i.height*q)/2,i.width*q,i.height*q); logo = k.toDataURL("image/png"); }catch(e){} }
  await I.plano({titulo:r.titulo,sub:ap?(a.doc?"Aprobada: "+a.doc:"Aprobada por el equipo técnico – sin norma de aprobación"):"Propuesta de zonificación – no oficial",F:Zs.map(e=>({geom:e.geom,color:cat(e.props.categoria).c,op:.6,borde:e.props.bloque?cat(e.props.categoria).c:"#333"})),leyenda:Object.entries(le).sort((x,y)=>y[1].ha-x[1].ha),rotulo:Object.assign({},r,{estado:ETAPA[etapa()]}),logo,
    tabla:[["Trabajo de campo",`${ve} de ${Zs.length} zonas verificadas; ${fi} ficha(s)`],...(ap?[["Responsable técnico",[a.resp,a.cip].filter(Boolean).join(" · ")]]:[]),["Método",c.resumen||"—"]],
    nota:a.doc&&ap?"Elaborado con AGRIGIS.":"Propuesta técnica elaborada con AGRIGIS. No es una ZEE oficial mientras no la apruebe la autoridad competente."});
}
window.AQMZ = {ETAPA,inicio,panel,pintar,abrir,limpiar,gestor,puedeZona,marcaCampo,subirFotos,subirBase,filasFichas,pdf,_T:T};
})();
