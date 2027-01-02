/* =====================================================================
   AGRIGIS · AgriQuest v40 — Sectores del VRAEM, Catastro, Mapas editables
   y «Hacer ZEE». Se apoya en index.html (sb, sbUser, formulario, aviso…).
   · Todo funciona sin señal (IndexedDB) y se sincroniza al volver internet.
   · La nube (Supabase) decide quién ve cada mapa; QGIS usa las mismas tablas.
===================================================================== */
(function(){
"use strict";
const Z = window.ZEEMotor, DATOS = "datos/", MIGA = "src/agriquest/";
const $ = (q,e)=>(e||document).querySelector(q), $$ = (q,e)=>[...(e||document).querySelectorAll(q)];
const H = v=>escHtml(v), num = (v,d=2)=>Number(v||0).toLocaleString("es-PE",{minimumFractionDigits:d,maximumFractionDigits:d});
const uid = ()=>crypto.randomUUID ? crypto.randomUUID() : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
const yo = ()=>sbUser ? sbUser.id : "local";
const S = {map:null, org:null, tab:"predio", vis:new Set(), capas:{}, tema:null, opac:.65, lugar:(()=>{ try{ return JSON.parse(localStorage.getItem("ui_aqm_lugar"))||{}; }catch(e){ return {}; } })(), mapa:null, els:[], modo:null, nube:null, cfgZ:null};

/* ------------------------------------------------ estilos */
document.head.insertAdjacentHTML("beforeend", `<style>
.aqm-tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;margin-bottom:4px;scrollbar-width:none}
.aqm-tabs button{flex:none;border-radius:99px;padding:9px 15px;font-weight:600;font-size:13px;border:1px solid var(--border,#dde);background:#fff;color:var(--gray-700);min-height:40px}
.aqm-tabs button.on{background:var(--green-700);border-color:var(--green-700);color:#fff}
.aqm-p{margin-top:12px}.aqm-p h3{margin:0 0 6px;font-size:15px}.aqm-nota{font-size:12px;color:var(--gray-700);line-height:1.45;margin:4px 0}
.aqm-f{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin:8px 0}.aqm-f label{flex:1 1 130px;font-size:11.5px;color:var(--gray-700)}
.aqm-f select,.aqm-f input{width:100%;min-height:40px;font-size:14px;padding:7px 9px;border:1px solid var(--gray-300);border-radius:9px;background:#fff;box-sizing:border-box}
.aqm-b{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0}.aqm-b button,.aqm-pop button{min-height:38px;border-radius:9px;padding:7px 12px;font-size:13px}
.aqm-g{border:1px solid var(--border,#dde);border-radius:11px;margin:7px 0;background:#fff;overflow:hidden}.aqm-g>summary{padding:11px 13px;font-weight:700;font-size:13.5px;cursor:pointer}
.aqm-c{display:flex;gap:10px;align-items:center;padding:8px 13px;border-top:1px solid var(--gray-100);font-size:13px;cursor:pointer;min-height:26px}.aqm-c input{width:19px;height:19px;flex:none}.aqm-c small{color:var(--gray-500);display:block;font-size:11px}
.aqm-m{width:15px;height:15px;border-radius:4px;flex:none;display:inline-block;border:1px solid rgba(0,0,0,.25)}
.aqm-l{display:flex;gap:7px;align-items:center;font-size:12px;padding:2px 0}.aqm-l span:nth-child(2){flex:1}.aqm-l b{font-variant-numeric:tabular-nums;font-weight:600}
.aqm-fila{display:flex;gap:10px;align-items:center;padding:11px 4px;border-bottom:1px solid var(--gray-100);width:100%;background:none;border-width:0 0 1px;text-align:left;border-radius:0;cursor:pointer}.aqm-fila>span:first-child{flex:1;font-size:13.5px;min-width:0}.aqm-fila small{display:block;color:var(--gray-500);font-size:11.5px}
.aqm-chip{font-size:10.5px;border-radius:99px;padding:2px 8px;background:var(--green-100);color:var(--green-900);white-space:nowrap}.aqm-chip.am{background:#fff3cd;color:#6b4e00}
.aqm-t{width:100%;border-collapse:collapse;font-size:12.5px}.aqm-t td,.aqm-t th{white-space:normal!important;overflow:visible;max-width:none;overflow-wrap:anywhere;vertical-align:top;padding:6px 7px;border-bottom:1px solid var(--gray-100);text-align:left;position:static;background:none}.aqm-t td:last-child:not(:first-child){font-weight:600}.aqm-t td:first-child{width:38%;color:var(--gray-700)}
.aqm-pop{font-size:12.5px;max-height:300px;overflow:auto;min-width:210px}.aqm-pop h4{margin:7px 0 3px;font-size:13px;color:var(--green-900)}.aqm-pop h4:first-child{margin-top:0}.aqm-pop div.k{display:flex;gap:6px}.aqm-pop div.k span{color:var(--gray-500);flex:0 0 42%}.aqm-pop .aqm-b{margin:6px 0 2px}.aqm-pop button{min-height:34px;padding:5px 10px;font-size:12px}
.aqm-activo .leaflet-interactive{pointer-events:none!important}.aqm-activo .leaflet-interactive.aqm-h{pointer-events:auto!important}
.aqm-v{width:20px!important;height:20px!important;border-radius:50%;background:#fff;border:3px solid #d32f2f;box-shadow:0 1px 4px rgba(0,0,0,.5);box-sizing:border-box}.aqm-v.med{width:14px!important;height:14px!important;border-width:2px;opacity:.85;background:#ffcdd2}
.aqm-barra{position:sticky;top:0;z-index:60;background:var(--green-900);color:#fff;border-radius:11px;padding:10px;margin:8px 0;display:flex;gap:7px;flex-wrap:wrap;align-items:center;font-size:12.5px}.aqm-barra span{flex:1 1 170px}.aqm-barra button{border:0;border-radius:8px;min-height:38px;padding:7px 12px;font-weight:600;background:rgba(255,255,255,.18);color:#fff}.aqm-barra button.ok{background:#fff;color:var(--green-900)}
.aqm-rng{display:flex;gap:9px;align-items:center;font-size:12.5px;margin:7px 0}.aqm-rng input{flex:1}.aqm-rng b{min-width:30px;text-align:right}
.aqm-cri{border:1px solid var(--gray-100);border-radius:10px;padding:9px 11px;margin:7px 0}.aqm-cri header{all:unset;display:flex;gap:9px;align-items:center;font-size:13px;font-weight:600}.aqm-cri header span{flex:1}.aqm-cri header input{width:19px;height:19px}.aqm-cri .det{display:grid;grid-template-columns:1fr auto;gap:5px 9px;font-size:12px;margin-top:8px;align-items:center}.aqm-cri select{width:auto!important;min-width:0;max-width:150px;flex:none;font-size:12.5px;padding:5px;border-radius:7px;border:1px solid var(--gray-300);background:#fff}
.leaflet-tooltip.aqm-tt{background:rgba(20,30,24,.72);color:#fff;border:0;font-size:11px;font-weight:600;box-shadow:none;padding:1px 6px}.leaflet-tooltip.aqm-tt:before{display:none}
</style>`);

/* ------------------------------------------------ almacén del equipo (funciona sin señal) */
let _db = null;
function db(){ return _db || (_db = new Promise((ok,no)=>{ const r = indexedDB.open("agrigis_mapas",1);
  r.onupgradeneeded = ()=>{ const d = r.result; d.createObjectStore("mapas",{keyPath:"id"}); d.createObjectStore("els",{keyPath:"id"}).createIndex("mapa","mapa_id"); d.createObjectStore("meta",{keyPath:"k"}); };
  r.onsuccess = ()=>ok(r.result); r.onerror = ()=>no(r.error); })); }
async function tx(t, modo, f){ const d = await db(); return new Promise((ok,no)=>{ const x = d.transaction(t,modo), r = f(x.objectStore(t)); x.oncomplete = ()=>ok(r && "result" in r ? r.result : r); x.onerror = ()=>no(x.error); }); }
const todos = (t, idx, v)=>tx(t,"readonly",s=>idx ? s.index(idx).getAll(v) : s.getAll());
const guardarVarios = (t, L)=>tx(t,"readwrite",s=>{ L.forEach(o=>s.put(o)); });
const meta = async (k, v)=> v===undefined ? ((await tx("meta","readonly",s=>s.get(yo()+"|"+k)))||{}).v : tx("meta","readwrite",s=>s.put({k:yo()+"|"+k, v}));
/* Cada usuario del mismo celular ve solo lo suyo */
const clave = id=>yo()+"|"+id;
const aFila = (o,t)=>Object.assign({}, o, {_id:o._id||o.id, id:clave(o._id||o.id)}, t==="els" ? {mapa_id:clave(o._mapa||o.mapa_id), _mapa:o._mapa||o.mapa_id} : {});
const deFila = (o,t)=>Object.assign({}, o, {id:o._id}, t==="els" ? {mapa_id:o._mapa} : {});
const leerMapas = async ()=>(await todos("mapas")).filter(o=>o.id.startsWith(yo()+"|")).map(o=>deFila(o,"mapas"));
const leerEls = async id=>(await todos("els","mapa",clave(id))).map(o=>deFila(o,"els"));
const ponMapa = m=>guardarVarios("mapas",[aFila(m,"mapas")]);
const ponEls = L=>guardarVarios("els",L.map(o=>aFila(o,"els")));
const ensuciar = o=>{ o._sucio = (o._sucio||0)+1; delete o._error; return o; };

/* ------------------------------------------------ nube */
const faltaTabla = e=>e && (/PGRST205|42P01/.test(e.code||"") || /could not find the table|does not exist/i.test(e.message||""));
const CM = ["id","nombre","tipo","visibilidad","org_id","orgs_permitidas","compartido_admin","sector","config","eliminado","etapa"], CE = ["id","mapa_id","geom","props","origen","eliminado"];
const solo = (o,c)=>{ const r = {}; c.forEach(k=>{ if(o[k]!==undefined) r[k] = o[k]; }); return r; };
let sincronizando = null;
function sincronizar(){ return sincronizando || (sincronizando = _sinc().catch(e=>{ console.warn("mapas:", e); return false; }).finally(()=>{ sincronizando = null; pintarEstado(); })); }
async function _sinc(){
  if(!sbUser || !navigator.onLine) return false;
  /* 1. subir mapas */
  const loc = await leerMapas();
  for(const m of loc.filter(m=>m._sucio && !m._error)){
    const v = m._sucio, f = solo(m, CM); let r;
    if(m._nube){ const c = solo(m,["nombre","config","etapa","eliminado","visibilidad","orgs_permitidas","compartido_admin","sector"]); r = await sb.from("agrigis_mapas").update(c).eq("id", m.id); }
    else { r = await sb.from("agrigis_mapas").insert(f); if(r.error && r.error.code==="23505") r = {error:null}; }
    if(r.error){ if(faltaTabla(r.error)){ S.nube = false; return false; } if(/fetch|network/i.test(r.error.message||"")) return false; m._error = r.error.message; await ponMapa(m); continue; }
    const a = (await leerMapas()).find(x=>x.id===m.id) || m; a._nube = true; if(a._sucio===v) delete a._sucio; await ponMapa(a);
  }
  /* 2. bajar la lista de mapas que puedo ver */
  const r = await sb.from("agrigis_mapas").select("*").order("updated_at",{ascending:false}).limit(1000);
  if(r.error){ if(faltaTabla(r.error)) S.nube = false; return false; }
  S.nube = true;
  const act = await leerMapas(), aqui = new Map(act.map(m=>[m.id,m])), serv = new Set();
  for(const m of r.data){ serv.add(m.id); const l = aqui.get(m.id); if(!l || !l._sucio) await ponMapa(Object.assign({}, m, {_nube:true})); }
  for(const m of act) if(m._nube && !serv.has(m.id)) await quitarLocal(m.id);   /* ya no tengo acceso */
  /* 3. elementos: subir todo lo pendiente; bajar los del mapa abierto */
  const ok = new Set((await leerMapas()).filter(m=>m._nube).map(m=>m.id));
  for(const id of ok) await subirEls(id);
  if(window.AQMZ) await AQMZ.subirFotos();
  if(S.mapa && ok.has(S.mapa.id)){ const cambio = await bajarEls(S.mapa.id); const m = (await leerMapas()).find(x=>x.id===S.mapa.id);
    if(m){ const otra = JSON.stringify(m.config)!==JSON.stringify(S.mapa.config) || m.nombre!==S.mapa.nombre; S.mapa = m; if((cambio||otra) && !S.modo) await recargarMapa(); } }
  return true;
}
async function quitarLocal(id){ const e = await leerEls(id); await tx("els","readwrite",s=>{ e.forEach(x=>s.delete(clave(x.id))); }); await tx("mapas","readwrite",s=>{ s.delete(clave(id)); }); await meta("cur_"+id, null); }
async function subirEls(id){
  const P = (await leerEls(id)).filter(e=>e._sucio && !e._error);
  for(let i=0;i<P.length;i+=150){
    const L = P.slice(i,i+150), v = new Map(L.map(e=>[e.id,e._sucio]));
    let r = await sb.from("agrigis_mapa_elementos").upsert(L.map(e=>solo(e,CE)), {onConflict:"id"});
    if(r.error && /fetch|network/i.test(r.error.message||"")) return;
    const malos = new Map(); if(r.error && L.length>1){ for(const e of L){ const u = await sb.from("agrigis_mapa_elementos").upsert([solo(e,CE)],{onConflict:"id"}); if(u.error){ if(/fetch|network/i.test(u.error.message||"")) return; malos.set(e.id,u.error.message); } } } else if(r.error) malos.set(L[0].id,r.error.message);
    const a = new Map((await leerEls(id)).map(e=>[e.id,e])), W = [];
    L.forEach(e=>{ const x = a.get(e.id); if(!x) return; if(malos.has(e.id)) x._error = malos.get(e.id); else if(x._sucio===v.get(e.id)) delete x._sucio; W.push(x); });
    await ponEls(W);
  }
}
async function bajarEls(id){
  const cur = await meta("cur_"+id); let desde = cur ? new Date(Date.parse(cur)-20000).toISOString() : null, ult = cur, n = 0, off = 0;
  const loc = new Map((await leerEls(id)).map(e=>[e.id,e]));
  for(;;){
    let q = sb.from("agrigis_mapa_elementos").select("*").eq("mapa_id", id).order("updated_at").order("id").range(off, off+999);
    if(desde) q = q.gte("updated_at", desde);
    const r = await q; if(r.error) return n>0;
    const W = []; r.data.forEach(e=>{ if(!ult || e.updated_at>ult) ult = e.updated_at; const l = loc.get(e.id); if(l && (l._sucio || l.updated_at===e.updated_at)) return; W.push(e); });
    if(W.length){ await ponEls(W); n += W.length; }
    if(r.data.length<1000) break; off += 1000;
  }
  if(ult) await meta("cur_"+id, ult);
  return n>0;
}
setInterval(()=>{ if(S.map && document.visibilityState==="visible" && $("#aqmPanel")) sincronizar(); }, 30000);
window.addEventListener("online", ()=>sincronizar());

/* ------------------------------------------------ permisos */
const orgTiene = (o,m)=>o && o.estado==="activo" && (o.modulos||[]).includes(m);
const misOrgsReales = ()=>(window.misOrgs||[]).filter(o=>(window.misRoles||{})[o.id]);
function puedeZee(){ if(S.org) return orgTiene(S.org,"zee"); return !!window.esAdmin || ((window.perfilApp||{}).modulos||[]).includes("zee") || misOrgsReales().some(o=>orgTiene(o,"zee")); }
function edita(m){ if(!m) return false; if(m.visibilidad==="vraem"||m.visibilidad==="servicio") return !!window.esAdmin; if(m.visibilidad==="org") return !!(window.misRoles||{})[m.org_id] || (m.compartido_admin && window.esAdmin); return m.created_by===undefined || m.created_by===yo() || (m.compartido_admin && window.esAdmin); }
const visTxt = m=>m.visibilidad==="org" ? ((orgPorId(m.org_id)||{}).nombre||"Institución") : m.visibilidad==="vraem" ? "Todo el VRAEM" : m.visibilidad==="servicio" ? "Por servicio" : (m.created_by && m.created_by!==yo() ? "Compartido contigo" : "Solo tú");

/* ------------------------------------------------ archivos de datos */
const _js = {};
const json = u=>_js[u] || (_js[u] = fetch(DATOS+u).then(r=>{ if(!r.ok) throw new Error("No se pudo descargar "+u); return r.json(); }).catch(e=>{ delete _js[u]; throw e; }));
const catalogo = ()=>json("sectores.json");
const geoSector = id=>id.startsWith("n:") ? geoNube(id.slice(2)) : json("sectores/"+id+".json");
async function geoNube(id){ await bajarEls(id).catch(()=>{}); return {type:"FeatureCollection", features:(await leerEls(id)).filter(e=>!e.eliminado&&!e.props.zona_id).map(e=>({type:"Feature", id:e.id, properties:e.props, geometry:e.geom}))}; }
const _pix = {};
/* Lee la imagen de clases tal cual (cada pixel gris = número de clase) */
function clasesZee(id){ return _pix[id] || (_pix[id] = (async ()=>{ const M = await json("zee.json"), im = new Image(); im.src = DATOS+"zee/t"+id+".png"; await im.decode();
  const c = document.createElement("canvas"); c.width = M.ancho; c.height = M.alto; const x = c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0); const d = x.getImageData(0,0,M.ancho,M.alto).data, o = new Uint8Array(M.ancho*M.alto); for(let i=0;i<o.length;i++) o[i] = d[i*4]; return o; })().catch(e=>{ delete _pix[id]; throw e; })); }
function claseEn(M, px, lng, lat){ const m = Z.merc(lng,lat), c = Math.floor((m[0]-M.x0)/M.res), r = Math.floor((M.y1-m[1])/M.res); return c<0||r<0||c>=M.ancho||r>=M.alto ? 0 : px[r*M.ancho+c]; }

/* ------------------------------------------------ montaje */
const TABS = [["predio","📍 Mi predio"],["sectores","🗺 Sectores VRAEM"],["catastro","🔎 Catastro"],["mapas","✏️ Mis mapas"],["zee","🧩 Hacer ZEE"],["laminas","🖨 Modelos de mapa"]];
function montar(main){ /* AgriQuest personal */
  S.org = null; S.map = null;
  const head = $(".module-head", main), mapa = $(".aq-mapwrap", main);
  if(!head || !mapa) return;
  [...main.children].forEach(e=>{ if(e!==head && e!==mapa) e.classList.add("aqm-predio"); });
  head.insertAdjacentHTML("afterend", `<div class="aqm-tabs" role="tablist"></div><div id="aqmBarra"></div>`);
  mapa.insertAdjacentHTML("afterend", `<div id="aqmPanel" class="aqm-p" hidden></div>`);
  const tb = $("#btnAqBrujula", main); if(tb){ tb.insertAdjacentHTML("afterend",`<button id="btnAqPlano">🖨 Plano de mi predio</button>`); $("#btnAqPlano").onclick = ()=>{ irA("laminas"); AQML.elegir("perimetrico"); }; }
  const p = $(".module-head p", main); if(p) p.textContent = "Tus parcelas, los sectores del VRAEM, el catastro, tus mapas y la zonificación, en un solo mapa.";
}
function mapaListo(map){ S.map = map; S.capas = {}; S.capaM = null; S.mTema = null; S.resal = null; prepararMapa(); irA(S.tab, true); sincronizar(); }
/* Espacio de una institución: mismos módulos, solo con sus mapas */
function montarOrg(body, o){
  S.org = o; S.mapa = null; S.capas = {}; S.capaM = null; S.mTema = null; S.resal = null; if(S.tab==="predio") S.tab = "sectores";
  body.innerHTML = `<div class="aqm-tabs" role="tablist"></div><div id="aqmBarra"></div><div id="aqmMapaOrg" class="org-mapa" style="height:460px"></div><div id="aqmPanel" class="aqm-p"></div>`;
  S.map = mapaOrg("aqmMapaOrg"); prepararMapa(); irA(S.tab, true); sincronizar();
}
function prepararMapa(){
  const m = S.map; [["aqmRas",300],["aqmVec",392],["aqmMio",396]].forEach(([n,z])=>{ if(!m.getPane(n)){ m.createPane(n).style.zIndex = z; m.getPane(n).style.pointerEvents = "none"; } });
  S.rVec = L.canvas({pane:"aqmVec", padding:.3}); S.rMio = L.canvas({pane:"aqmMio", padding:.3});
  m.on("click", alTocar);
}
function irA(t, igual){
  if(S.modo) terminarModo();
  if(t!==S.tab && !igual && S.map) S.map.closePopup();
  if(S.tab==="laminas"&&t!=="laminas"&&window.AQML) AQML.verMapa(true);
  S.tab = t;
  const T = $(".aqm-tabs"); if(!T) return;
  T.innerHTML = TABS.filter(x=>!(S.org && x[0]==="predio")).map(([k,n])=>`<button role="tab" aria-selected="${k===t}" class="${k===t?"on":""}" data-k="${k}">${k==="mapas"&&S.org?"✏️ Mapas de la institución":n}</button>`).join("");
  $$("button",T).forEach(b=>b.onclick = ()=>irA(b.dataset.k));
  const P = $("#aqmPanel"); $$(".aqm-predio").forEach(e=>e.hidden = t!=="predio"); $$(".aq-toolbar.aqm-predio").forEach(e=>e.style.display = t==="predio" ? "" : "none");
  P.hidden = t==="predio";
  S.map.getContainer().classList.toggle("aqm-activo", t!=="predio");
  const D = S.map._distritos; if(D){ if(t==="predio") D.addTo(S.map); else S.map.removeLayer(D); }
  if(t!=="mapas" && t!=="zee") cerrarMapa();
  ({predio:()=>{ limpiarSectores(); }, sectores:pSectores, catastro:pCatastro, mapas:()=>{ limpiarSectores(); pMapas("mapa"); }, zee:()=>{ limpiarSectores(); pMapas("zee"); }, laminas:()=>{ limpiarSectores(); AQML.inicio(); }})[t]();
  setTimeout(()=>S.map && S.map.invalidateSize(), 60);
}
const esperar = t=>{ $("#aqmPanel").innerHTML = `<div class="card aqm-nota">${t||"Cargando…"}</div>`; };
function resaltar(g){ if(S.resal) S.map.removeLayer(S.resal); S.resal = g ? L.geoJSON(g,{pane:"aqmMio", interactive:false, style:{color:"#00e5ff", weight:4, fill:false}, pointToLayer:(f,l)=>L.circleMarker(l,{pane:"aqmMio",radius:11,color:"#00e5ff",weight:4,fill:false,interactive:false})}).addTo(S.map) : null; }

/* ------------------------------------------------ SECTORES DEL VRAEM */
function limpiarSectores(){ if(S.base){ S.map.removeLayer(S.base); S.base = null; } Object.values(S.capas).forEach(c=>{ if(c && c.l) S.map.removeLayer(c.l); }); S.capas = {}; if(S.mTema){ S.map.removeLayer(S.mTema.l); S.mTema = null; } resaltar(null); }
const PALETA = ["#1f78b4","#33a02c","#e31a1c","#ff7f00","#6a3d9a","#b15928","#a6cee3","#b2df8a","#fb9a99","#fdbf6f","#cab2d6","#ffd92f","#17becf","#e377c2","#7f7f7f","#bcbd22"];
async function listaSectores(){
  const C = (await catalogo()).capas.slice(), nub = (await leerMapas()).filter(m=>!m.eliminado && (m.visibilidad==="vraem"||m.visibilidad==="servicio"||m.tipo==="zee"));
  nub.forEach(m=>{ const c = {id:"n:"+m.id, sector:(m.config||{}).grupo||"Publicado por AGRIGIS", nombre:m.nombre, color:(m.config||{}).color||"#00897b", titulo:((m.config||{}).etiqueta)||"nombre", tipo:"", fuente:(m.config||{}).fuente||"AGRIGIS", fecha:String(m.updated_at||"").slice(0,10), nube:m}; if(m.tipo==="zee") Object.assign(c,{zee:1,sector:"Zonificaciones (ZEE)",titulo:"zona",color:"#1f78b4",fuente:(AQMZ.ETAPA[m.etapa]||"Propuesta")+" · "+visTxt(m)});
    const i = m.sector ? C.findIndex(x=>x.id===m.sector) : -1; if(i>=0) C[i] = Object.assign({}, C[i], c, {sector:C[i].sector, color:C[i].color, titulo:C[i].titulo}); else C.push(c); });
  return C;
}
/* Nada se descarga hasta que la persona activa un sector: así abre rápido aunque haya poca señal */
const haySector = ()=>!!(S.lugar.t||S.lugar.d||S.lugar.p||S.lugar.u);
function fijarLugar(l){ S.lugar = Object.assign({d:"",p:"",u:""},l); localStorage.setItem("ui_aqm_lugar", JSON.stringify(S.lugar)); }
const conCatastro = async u=>(await json("catastro.json").catch(()=>({archivos:[]}))).archivos.find(a=>a.id===u);
async function htmlLugar(){
  const D = await geoSector("distritos"), I = await json("catastro.json").catch(()=>({archivos:[]})), con = new Map(I.archivos.map(a=>[a.id,a.n])), q = S.lugar, P = D.features.map(f=>f.properties), uq = (k,L1)=>[...new Set(L1.map(x=>x[k]))].sort((a,b)=>a.localeCompare(b)), op = (L1,v)=>L1.map(x=>`<option ${x===v?"selected":""}>${H(x)}</option>`).join("");
  const ds = P.filter(x=>(!q.d||x.Departamento===q.d)&&(!q.p||x.Provincia===q.p)).sort((a,b)=>a.Distrito.localeCompare(b.Distrito));
  return `<div class="aqm-f"><label>Departamento<select id="lD"><option value="">Elige…</option>${op(uq("Departamento",P),q.d)}<option value="*" ${q.t?"selected":""}>Todo el VRAEM (más lento)</option></select></label><label>Provincia<select id="lP"><option value="">Todas</option>${op(uq("Provincia",P.filter(x=>!q.d||x.Departamento===q.d)),q.p)}</select></label><label>Distrito<select id="lU"><option value="">Todos</option>${ds.map(x=>`<option value="${x.Ubigeo}" ${x.Ubigeo===q.u?"selected":""}>${H(x.Distrito)}${con.has(x.Ubigeo)?` · ${con.get(x.Ubigeo).toLocaleString("es-PE")} predios`:""}</option>`).join("")}</select></label></div>`;
}
async function usarLugar(alCambiar){
  const P = (await geoSector("distritos")).features.map(f=>f.properties), L0 = l=>{ fijarLugar(l); alCambiar(); };
  if(!$("#lD")) return;
  $("#lD").onchange = e=>L0(e.target.value==="*"?{t:1}:{d:e.target.value});
  $("#lP").onchange = e=>L0({d:S.lugar.d||(P.find(x=>x.Provincia===e.target.value)||{}).Departamento||"",p:e.target.value});
  $("#lU").onchange = e=>{ const x = P.find(y=>y.Ubigeo===e.target.value); L0(x?{d:x.Departamento,p:x.Provincia,u:x.Ubigeo}:{d:S.lugar.d,p:S.lugar.p}); };
}
async function nombreLugar(){ const q = S.lugar; if(q.u){ const f = (await geoSector("distritos")).features.find(x=>x.properties.Ubigeo===q.u); return f?f.properties.Distrito:""; } return q.p||q.d||(q.t?"Todo el VRAEM":""); }
const marcoDe = F=>L.geoJSON({type:"FeatureCollection",features:F}).getBounds();
/* Contorno de los distritos: base para elegir tocando, y marco del sector activo */
async function pintarBase(){
  if(S.base){ S.map.removeLayer(S.base); S.base = null; }
  const D = await geoSector("distritos"), sel = haySector()&&!S.lugar.t ? await distritosSel() : null, F = sel||D.features;
  if(S.base) S.map.removeLayer(S.base);
  S.base = L.geoJSON({type:"FeatureCollection",features:F},{interactive:false,renderer:S.rVec,style:f=>{ const c = colorDe({id:"distritos"},f); return {color:c,weight:sel?3:1.5,fillColor:c,fillOpacity:sel?0:.12}; },onEachFeature:(f,l)=>{ if(F.length<30&&F.length>1) l.bindTooltip(f.properties.Distrito,{permanent:true,direction:"center",className:"aqm-tt"}); }}).addTo(S.map);
  return F;
}
async function encuadrarLugar(una){ const k = JSON.stringify(S.lugar); if(una&&S.encL===k) return; S.encL = k; S.map.fitBounds(marcoDe(await distritosSel()),{padding:[12,12]}); }
async function pSectores(){
  esperar();
  let C, ZM; try{ C = await listaSectores(); ZM = await json("zee.json"); await geoSector("distritos"); }catch(e){ esperar("Necesitas internet la primera vez que abres los sectores. "+H(e.message)); return; }
  const q = S.lugar, act = haySector(), np = await conCatastro(q.u), hL = await htmlLugar(), nom = await nombreLugar(); if(S.tab!=="sectores") return;
  C = C.filter(c=>c.id!=="distritos"); if(!np) S.vis.delete("predios");
  C.unshift({id:"predios",sector:"Predios – catastro rural",nombre:"Predios de "+nom,color:"#ffeb3b",titulo:"n",n:np?np.n:0,fuente:"MIDAGRI – SICAR, vía GEO GPS Perú",no:np?"":q.u?"Este distrito aún no tiene catastro rural publicado. Puedes dibujar el predio o recorrerlo con GPS.":"Elige un distrito para activar sus predios."}); C.unshift({id:"zeeof",sector:"Zonificaciones (ZEE)",nombre:"ZEE de Pichari (estudio existente)",color:"#38a800",fuente:"Visor ZEE Pichari, 2020"}); C.sort((a,b)=>(b.id==="predios")-(a.id==="predios")||(b.sector==="Zonificaciones (ZEE)")-(a.sector==="Zonificaciones (ZEE)")); S.cat = C; if(S.tema===1) S.vis.add("zeeof"); else S.vis.delete("zeeof");
  const sec = [...new Set(C.map(c=>c.sector))];
  $("#aqmPanel").innerHTML = `<div class="card"><h3>${act?"Sector activo: "+H(nom):"1. Activa tu sector"}</h3>${act?"":`<p class="aqm-nota">Elige el lugar en la lista o <b>toca un distrito en el mapa</b>. Solo se descarga lo que actives.</p>`}${hL}${act?`<div class="aqm-b"><button class="primary" id="sMap">✏️ Hacer mi mapa aquí</button><button id="sOff">Cambiar de sector</button></div>`:""}</div>${!act?"":`
    <p class="aqm-nota" style="margin:10px 4px 0"><b>2. Marca lo que quieres ver</b> y toca el mapa para leer los datos.</p>${sec.map(x=>{ const L1 = C.filter(c=>c.sector===x), on = x===sec[0]||L1.some(c=>S.vis.has(c.id)); return `<details class="aqm-g" ${on?"open":""}><summary>${H(x)}</summary>${L1.map(c=>c.no?`<p class="aqm-nota" style="padding:0 13px 10px">${c.no}</p>`:`<label class="aqm-c"><input type="checkbox" value="${H(c.id)}" ${S.vis.has(c.id)?"checked":""}><i class="aqm-m" style="background:${c.color}"></i><span>${H(c.nombre)}<small>${c.id==="predios"?c.n.toLocaleString("es-PE")+" predios · ":""}${H(c.fuente||"")}${c.fecha?" · dato "+H(c.fecha):""}</small></span></label>`).join("")}</details>`; }).join("")}
    <details class="aqm-g" ${S.tema?"open":""}><summary>ZEE de Pichari – 30 temas</summary><div style="padding:0 13px 12px"><div class="aqm-f"><label>Tema<select id="zT"><option value="">Ninguno</option>${[...new Set(ZM.temas.map(t=>t.grupo))].map(g=>`<optgroup label="${H(g)}">${ZM.temas.filter(t=>t.grupo===g).map(t=>`<option value="${t.id}" ${S.tema===t.id?"selected":""}>${H(t.nombre)}</option>`).join("")}</optgroup>`).join("")}</select></label></div><div class="aqm-rng">Transparencia<input type="range" id="zO" min="0.15" max="1" step="0.05" value="${S.opac}"></div><div id="zL"></div></div></details>`}`;
  const cambia = ()=>{ limpiarSectores(); return pSectores(); };
  usarLugar(cambia); await pintarBase(); encuadrarLugar(true);
  if(!act) return;
  $("#sMap").onclick = mapaAqui; $("#sOff").onclick = ()=>{ S.vis.clear(); S.tema = null; fijarLugar({}); cambia(); };
  $$(".aqm-c input").forEach(i=>i.onchange = ()=>{ i.checked ? S.vis.add(i.value) : S.vis.delete(i.value); if(i.value==="zeeof"){ S.tema = i.checked?1:null; $("#zT").value = S.tema||""; pintarTema(i.checked); } else pintarSectores(); });
  $("#zT").onchange = e=>{ S.tema = +e.target.value||null; pintarTema(true); }; $("#zO").oninput = e=>{ S.opac = +e.target.value; if(S.mTema) S.mTema.l.setOpacity(S.opac); };
  await pintarSectores(); pintarTema();
}
/* Mapa propio sobre el sector activo, con sus predios de fondo */
async function mapaAqui(){
  const n = await nombreLugar(), m = await nuevoMapa("mapa",{nombre:"Mapa de "+n.charAt(0)+n.slice(1).toLowerCase()}); if(!m) return;
  irA("mapas",true); S.fondo = true; await abrirMapa(m.id); encuadrarLugar(); sincronizar();
}
async function distritosSel(){ const D = await geoSector("distritos"), q = S.lugar; return D.features.filter(f=>{ const p = f.properties; return (!q.d||p.Departamento===q.d)&&(!q.p||p.Provincia===q.p)&&(!q.u||p.Ubigeo===q.u); }); }
const tocaZona = (g, F)=>{ const b = Z.bbox(g), m = [(b[0]+b[2])/2,(b[1]+b[3])/2]; return F.some(f=>{ const c = f._b||(f._b=Z.bbox(f.geometry)); if(b[2]<c[0]||b[0]>c[2]||b[3]<c[1]||b[1]>c[3]) return false; if(Z.dentro(f.geometry,m[0],m[1])) return true; let t=false; (function r(x){ if(t) return; if(typeof x[0]==="number") t = Z.dentro(f.geometry,x[0],x[1]); else for(const y of x) r(y); })(g.coordinates); if(t) return true; const cx=(c[0]+c[2])/2, cy=(c[1]+c[3])/2; return Z.dentro(g,cx,cy); }); };
async function pintarSectores(){
  const filtro = S.lugar.d||S.lugar.p||S.lugar.u ? await distritosSel() : null;
  for(const c of S.cat){
    if(c.id==="zeeof") continue; const on = S.vis.has(c.id), k = JSON.stringify(S.lugar), a = S.capas[c.id];
    if(a && (!on || a.k!==k)){ S.map.removeLayer(a.l); delete S.capas[c.id]; }
    if(!on || S.capas[c.id]) continue;
    try{
      const G = c.id==="predios" ? {features:await prediosDe(S.lugar.u)} : await geoSector(c.id); if(S.tab!=="sectores"||!S.vis.has(c.id)||S.capas[c.id]) continue;
      const F = filtro && c.id!=="predios" ? G.features.filter(f=>tocaZona(f.geometry,filtro)) : G.features;
      const et = c.etiquetar && F.length<140;
      const l = L.geoJSON({type:"FeatureCollection",features:F},{interactive:false, renderer:S.rVec, style:f=>({color:colorDe(c,f), weight:c.grosor||(c.id==="predios"?1:2), fillColor:colorDe(c,f), fillOpacity:/Poly/.test(f.geometry.type)?(c.zee?.55:c.id==="predios"?.06:.28):0}),
        pointToLayer:(f,ll)=>L.circleMarker(ll,{renderer:S.rVec,radius:7,color:"#fff",weight:2,fillColor:c.color,fillOpacity:1,interactive:false}),
        onEachFeature:(f,y)=>{ if(et) y.bindTooltip(String(f.properties[c.titulo]||""),{permanent:true,direction:"center",className:"aqm-tt"+(c.id==="distritos"?" dist-lbl":"")}); }}).addTo(S.map);
      S.capas[c.id] = {l, F, c, k};
    }catch(e){ aviso("No se pudo abrir «"+c.nombre+"». Revisa tu internet."); }
  }
}
const colorDe = (c,f)=>c.zee ? (Z.CATS.find(x=>x.k===f.properties.categoria)||Z.CATS[0]).c : c.id==="distritos" ? (/directa/i.test(f.properties["Ámbito"]||"") ? "#ff7043" : "#ffd54f") : c.color;
async function pintarTema(ver){
  if(S.mTema){ S.map.removeLayer(S.mTema.l); S.mTema = null; } const zl = $("#zL"); if(zl) zl.innerHTML = ""; if(!S.tema) return;
  const M = await json("zee.json"), t = M.temas.find(x=>x.id===S.tema), px = await clasesZee(t.id).catch(()=>null); if(!px){ aviso("No se pudo abrir el tema. Revisa tu internet."); return; }
  const pal = new Uint32Array(256); t.clases.forEach(c=>{ const h = parseInt(c.color.slice(1),16); pal[c.v] = (255<<24)|((h&255)<<16)|(h&0xff00)|(h>>16); });
  const c = document.createElement("canvas"); c.width = M.ancho; c.height = M.alto; const x = c.getContext("2d"), im = x.createImageData(M.ancho,M.alto), u = new Uint32Array(im.data.buffer); for(let i=0;i<px.length;i++) u[i] = pal[px[i]]; x.putImageData(im,0,0);
  if(S.tab!=="sectores"||S.tema!==t.id) return;
  const a = Z.geo(M.x0,M.y1), b = Z.geo(M.x0+M.ancho*M.res,M.y1-M.alto*M.res), bo = L.latLngBounds([b[1],a[0]],[a[1],b[0]]);
  S.mTema = {t, px, M, l:L.imageOverlay(c.toDataURL(),bo,{pane:"aqmRas",opacity:S.opac,interactive:false}).addTo(S.map)}; if(ver) S.map.fitBounds(bo);
  const tot = t.clases.reduce((s,k)=>s+k.ha,0);
  if($("#zL")) $("#zL").innerHTML = t.clases.map(k=>`<div class="aqm-l"><i class="aqm-m" style="background:${k.color}"></i><span>${H(k.t)}</span><b>${k.ha.toLocaleString("es-PE")} ha</b></div>`).join("")+`<p class="aqm-nota">${tot.toLocaleString("es-PE")} ha · Fuente: ZEE Pichari (visor 2020).</p>`;
}

/* ------------------------------------------------ un toque en el mapa */
function cerca(g, ll, tol){ /* píxeles */
  const P = S.map.latLngToContainerPoint(ll), a = q=>S.map.latLngToContainerPoint([q[1],q[0]]);
  if(/Point/.test(g.type)) return (g.type==="Point"?[g.coordinates]:g.coordinates).some(q=>a(q).distanceTo(P)<=tol+5);
  const ls = g.type==="LineString"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates:[];
  return ls.some(l=>{ for(let i=1;i<l.length;i++) if(L.LineUtil.pointToSegmentDistance(P,a(l[i-1]),a(l[i]))<=tol) return true; return false; });
}
const golpe = (g,ll)=>/Poly|Coll/.test(g.type) ? Z.dentro(g,ll.lng,ll.lat) : cerca(g,ll,12);
const filas = (p)=>Object.entries(p).filter(([k,v])=>v!==""&&v!=null&&typeof v!=="object"&&!/^(asignado|zona_id|categoria|revisor|bloque|estado|origen_id)$/.test(k)).map(([k,v])=>`<div class="k"><span>${H(k.replace(/_/g," "))}</span><b>${H(typeof v==="number"&&!Number.isInteger(v)?num(v):v)}</b></div>`).join("");
function globo(ll, html, botones){ const d = document.createElement("div"); d.className = "aqm-pop"; d.innerHTML = html; (botones||[]).forEach(([sel,f])=>{ const b = $(sel,d); if(b) b.onclick = ()=>{ S.map.closePopup(); f(); }; }); L.popup({maxWidth:Math.min(310,S.map.getSize().x-46), autoPanPadding:[8,8]}).setLatLng(ll).setContent(d).openOn(S.map); return d; }
async function alTocar(e){
  if(S.tab==="predio") return;
  if(S.modo){ if(S.modo.toque) S.modo.toque(e.latlng); return; }
  const ll = e.latlng;
  if(S.tab==="sectores") return tocarSectores(ll);
  if(S.tab==="catastro") return tocarCatastro(ll);
  if(S.mapa){ const E = S.els.filter(x=>golpe(x.geom,ll)).sort((a,b)=>(/Poly/.test(a.geom.type)-/Poly/.test(b.geom.type))||(Z.areaHa(a.geom)-Z.areaHa(b.geom)))[0]; if(E) abrirElemento(E, ll); }
}
async function distritoEn(ll){ const f = (await geoSector("distritos")).features.find(x=>Z.dentro(x.geometry,ll.lng,ll.lat)); if(!f) aviso("Ese punto está fuera del VRAEM."); return f; }
async function tocarSectores(ll){
  if(!haySector()){ const f = await distritoEn(ll); if(!f) return; const p = f.properties, a = await conCatastro(p.Ubigeo); globo(ll,`<h4>${H(p.Distrito)}</h4><div class="k"><span>Provincia</span><b>${H(p.Provincia)}</b></div><div class="k"><span>Departamento</span><b>${H(p.Departamento)}</b></div><div class="k"><span>Predios</span><b>${a?a.n.toLocaleString("es-PE"):"Sin catastro publicado"}</b></div><div class="aqm-b"><button class="primary" id="bA">Activar este sector</button></div>`,[["#bA",()=>{ fijarLugar({d:p.Departamento,p:p.Provincia,u:p.Ubigeo}); if(a) S.vis.add("predios"); limpiarSectores(); pSectores(); }]]); return; }
  const R0 = []; for(const k in S.capas) S.capas[k].F.forEach(f=>{ if(golpe(f.geometry,ll)) R0.push([S.capas[k].c,f]); });
  let h = "", B = [];
  if(S.mTema){ const v = claseEn(S.mTema.M,S.mTema.px,ll.lng,ll.lat), c = S.mTema.t.clases.find(x=>x.v===v); if(c){ h += `<h4>${H(S.mTema.t.nombre)}</h4><div class="aqm-l"><i class="aqm-m" style="background:${c.color}"></i><span>${H(c.t)}</span></div><div class="aqm-b"><button id="bZ">Copiar esta zona y editar</button></div>`; B.push(["#bZ",()=>copiarClase(ll)]); } }
  R0.sort((a,b)=>(b[0].id==="predios")-(a[0].id==="predios"));
  R0.slice(0,8).forEach(([c,f],i)=>{ if(c.id==="predios"){ h += `<h4>Predio U.C. ${H(f.properties.n)}</h4>${filas(datosPredio(f.properties))}<div class="aqm-b"><button id="bP${i}">Ver ficha</button><button id="bC${i}">Copiar a mi mapa</button></div>`; B.push(["#bP"+i,()=>{ S.verP = f; irA("catastro"); }],["#bC"+i,()=>copiarPredio(f)]); return; } h += `<h4>${H(c.nombre.replace(/ \(80\)/,""))}</h4>${filas(f.properties)}<div class="aqm-b"><button id="bC${i}">Copiar a mi mapa y editar</button></div>`; B.push(["#bC"+i,()=>copiarElemento(f.geometry,Object.assign({nombre:f.properties[c.titulo]||c.nombre, origen_sector:c.nombre},f.properties),"app")]); });
  if(!h) h = `<h4>Sin datos en este punto</h4><p class="aqm-nota">No hay elementos de los sectores que tienes marcados.</p>`;
  h += `<p class="aqm-nota">${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)} · ${utm(ll.lat,ll.lng)}</p>`;
  globo(ll,h,B);
}
function utm(lat,lng){ const z = Math.floor((lng+180)/6)+1, a=6378137, e2=0.00669437999014, r=Math.PI/180, k0=.9996, f=lat*r, l=(lng-(z*6-183))*r, ep=e2/(1-e2), N=a/Math.sqrt(1-e2*Math.sin(f)**2), T=Math.tan(f)**2, C=ep*Math.cos(f)**2, A=Math.cos(f)*l, M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*f-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*f)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*f)-(35*e2**3/3072)*Math.sin(6*f));
  const x=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)+5e5; let y=k0*(M+N*Math.tan(f)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720)); if(lat<0) y+=1e7; return `UTM ${z}${lat<0?"S":"N"} ${Math.round(x)} E, ${Math.round(y)} N`; }
/* Zona completa de un tema de la ZEE alrededor del punto tocado → polígono editable */
async function copiarClase(ll){
  const {M,px,t} = S.mTema, m = Z.merc(ll.lng,ll.lat), c0 = Math.floor((m[0]-M.x0)/M.res), r0 = Math.floor((M.y1-m[1])/M.res), v = px[r0*M.ancho+c0], cat = new Uint8Array(px.length).fill(255), pila = [r0*M.ancho+c0];
  while(pila.length){ const i = pila.pop(); if(cat[i]!==255||px[i]!==v) continue; cat[i]=1; const c=i%M.ancho; if(c) pila.push(i-1); if(c<M.ancho-1) pila.push(i+1); if(i>=M.ancho) pila.push(i-M.ancho); if(i+M.ancho<px.length) pila.push(i+M.ancho); }
  const P = Z.poligonizar(cat,{x0:M.x0,y1:M.y1,res:M.res,W:M.ancho,H:M.alto},0.8)[0], k = t.clases.find(x=>x.v===v);
  copiarElemento(P.geom,{nombre:k.t, tema:t.nombre, origen_sector:"ZEE Pichari"},"app");
}
async function copiarElemento(geom, props, origen){
  const L1 = (await leerMapas()).filter(m=>!m.eliminado && m.tipo==="mapa" && edita(m) && (S.org?m.org_id===S.org.id:true));
  const r = await formulario("Copiar y editar", [{id:"m",label:"¿En qué mapa?",tipo:"select",valor:L1[0]?L1[0].id:"",opciones:L1.map(m=>({v:m.id,t:m.nombre+" · "+visTxt(m)})).concat([{v:"",t:"➕ Crear un mapa nuevo"}])},{id:"n",label:"Nombre del elemento",valor:props.nombre||""}], "Copiar");
  if(!r) return; let m = L1.find(x=>x.id===r.m);
  if(!m){ m = await nuevoMapa("mapa"); if(!m) return; }
  const E = nuevoEl(m.id, geom, Object.assign({}, props, {nombre:r.n}), origen); await ponEls([E]);
  irA("mapas", true); await abrirMapa(m.id); enfocarEl(E); aviso("✓ Copiado. El dato original no cambia; esta copia sí la puedes editar."); sincronizar();
}

/* ------------------------------------------------ CATASTRO */
const limpia = s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const datosPredio = p=>({"Código":p.c,"Área oficial ha":p.ha,"Levantamiento":(p.o||"—")+(p.f?" · "+p.f:"")});
const propsPredio = p=>({nombre:"Predio "+p.n,codigo_catastral:p.c,unidad_catastral:p.n,area_oficial_ha:p.ha});
const copiarPredio = f=>copiarElemento(f.geometry,propsPredio(f.properties),"catastro");
/* Predios de un distrito. Archivo compacto: enteros en diferencias, 1e-6 grados */
const _pr = {};
function prediosDe(u){ return _pr[u] || (_pr[u] = json("catastro/"+u+".json").then(j=>j.p.map(a=>{
  const po = a[5].map(pp=>pp.map(an=>{ let x=0,y=0; const o=[]; for(let i=0;i<an.length;i+=2){ x+=an[i]; y+=an[i+1]; o.push([x/1e6,y/1e6]); } o.push(o[0]); return o; }));
  const f = {type:"Feature",properties:{c:a[0],n:a[1],ha:a[2],o:a[3],f:a[4],u},geometry:po.length===1?{type:"Polygon",coordinates:po[0]}:{type:"MultiPolygon",coordinates:po}}; f._b = Z.bbox(f.geometry); return f; })).catch(e=>{ delete _pr[u]; throw e; })); }
const predioEn = (F,ll)=>F.find(x=>ll.lng>=x._b[0]&&ll.lng<=x._b[2]&&ll.lat>=x._b[1]&&ll.lat<=x._b[3]&&Z.dentro(x.geometry,ll.lng,ll.lat));
async function pCatastro(){
  limpiarSectores(); let hL, I; try{ hL = await htmlLugar(); I = await json("catastro.json"); }catch(e){ esperar("Necesitas internet la primera vez."); return; }
  const a = await conCatastro(S.lugar.u), nom = await nombreLugar(); if(S.tab!=="catastro") return;
  $("#aqmPanel").innerHTML = `<div class="card"><h3>Busca tu predio por su código</h3><form class="aqm-f" id="cF"><label>Código o unidad catastral (U.C.)<input id="cQ" inputmode="text" placeholder="Ej.: 128540 o 8_6358600_128540" value="${H(S.cq||"")}"></label><button class="primary" style="min-height:40px">Buscar</button></form><p class="aqm-nota">Busca en todos los distritos del VRAEM con catastro.</p><div id="cR"></div></div>
    <div class="card"><h3>O búscalo en el mapa</h3>${hL}${a?`<p class="aqm-nota"><b>${H(nom)}: ${a.n.toLocaleString("es-PE")} predios activos.</b> Toca el tuyo en el mapa.</p>`:S.lugar.u?`<p class="aqm-nota"><b>${H(nom)} aún no tiene catastro rural publicado.</b> Dibuja el predio o recórrelo con GPS en «Mis mapas».</p>`:`<p class="aqm-nota">Elige o toca un distrito para activar sus predios.</p>`}
    <p class="aqm-nota">${I.total.toLocaleString("es-PE")} predios en ${I.archivos.length} de los 80 distritos. Fuente: catastro rural del MIDAGRI (SICAR), vía GEO GPS Perú. No incluye titulares. Para trámites, pide la información vigente a tu Dirección Regional Agraria.</p></div>`;
  $("#cF").onsubmit = e=>{ e.preventDefault(); buscarCat($("#cQ").value); }; usarLugar(pCatastro); await pintarBase();
  if(!S.verP) encuadrarLugar(true); if(a) await pintarCat(); if(S.verP){ const f = S.verP; S.verP = null; verPredio(f); }
}
async function pintarCat(){
  if(S.capas.cat){ S.map.removeLayer(S.capas.cat.l); delete S.capas.cat; } const u = S.lugar.u; if(!u) return;
  try{ const F = await prediosDe(u); if(!(S.tab==="catastro"||(S.mapa&&S.fondo))||S.lugar.u!==u||S.capas.cat) return;
    S.capas.cat = {c:{id:"cat"},F:[],l:L.geoJSON({type:"FeatureCollection",features:F},{interactive:false,renderer:S.rVec,style:{color:"#ffeb3b",weight:1,fillColor:"#ffeb3b",fillOpacity:.05}}).addTo(S.map)}; }
  catch(e){ aviso("No se pudo descargar el catastro de este distrito. Revisa tu internet."); }
}
async function buscarCat(q){
  const k = limpia(q); S.cq = q; if(k.length<3){ aviso("Escribe al menos 3 números del código."); return; }
  $("#cR").innerHTML = `<p class="aqm-nota">Buscando…</p>`; let R0 = []; const ig = f=>limpia(f.properties.c)===k||limpia(f.properties.n)===k;
  /* un índice pequeño dice en qué distritos está el código; solo se descargan esos */
  try{ const I = await json("catastro.json"), ix = await json("catastro/i/"+k.slice(-2).padStart(2,"0")+".json").catch(e=>{ if(!navigator.onLine) throw e; return {}; }); for(const i of ix[k]||[]) R0 = R0.concat((await prediosDe(I.distritos[i])).filter(ig)); }catch(e){ $("#cR").innerHTML = `<p class="aqm-nota">Necesitas internet para buscar.</p>`; return; }
  const ex = R0.length; R0.sort((a,b)=>(b.properties.u===S.lugar.u)-(a.properties.u===S.lugar.u)); if(!ex && await conCatastro(S.lugar.u)) R0 = (await prediosDe(S.lugar.u).catch(()=>[])).filter(f=>limpia(f.properties.c).includes(k));
  const D = new Map((await geoSector("distritos")).features.map(f=>[f.properties.Ubigeo,f.properties]));
  $("#cR").innerHTML = R0.length ? (ex>1?`<p class="aqm-nota">Ese número existe en ${ex} predios. Elige el tuyo:</p>`:ex?"":`<p class="aqm-nota">No hay un código igual. Parecidos en tu distrito:</p>`)+R0.slice(0,25).map((f,i)=>{ const d = D.get(f.properties.u)||{}; return `<button class="aqm-fila" data-i="${i}"><span>U.C. ${H(f.properties.n)}<small>${H(d.Distrito)}, ${H(d.Provincia)} · ${H(f.properties.c)}</small></span><b>${num(f.properties.ha)} ha</b></button>`; }).join("")+(R0.length>25?`<p class="aqm-nota">Hay ${R0.length}. Escribe más números para precisar.</p>`:"") : `<p class="aqm-nota"><b>No encontré el código «${H(q)}».</b> Revisa que esté completo. Si tu distrito no tiene catastro publicado, dibuja el predio en «Mis mapas».</p>`;
  $$("#cR .aqm-fila").forEach(b=>b.onclick = ()=>verPredio(R0[+b.dataset.i])); if(ex===1) verPredio(R0[0]);
}
async function tocarCatastro(ll){
  if(!S.lugar.u){ const f = await distritoEn(ll); if(f){ const p = f.properties; fijarLugar({d:p.Departamento,p:p.Provincia,u:p.Ubigeo}); pCatastro(); } return; }
  const f = await conCatastro(S.lugar.u) ? predioEn(await prediosDe(S.lugar.u).catch(()=>[]),ll) : null; if(f) verPredio(f,true); else aviso("No hay un predio registrado en ese punto.");
}
async function verPredio(f, quieto){
  const dd = (await geoSector("distritos")).features.find(x=>x.properties.Ubigeo===f.properties.u), lug = dd?dd.properties.Distrito+", "+dd.properties.Provincia:f.properties.u; if(S.tab!=="catastro") return;
  const p = f.properties, b = Z.bbox(f.geometry), ll = L.latLng((b[1]+b[3])/2,(b[0]+b[2])/2); resaltar(f.geometry); if(!quieto) S.map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{maxZoom:18,padding:[40,40]});
  const P = $("#cR"); P.innerHTML = `<div class="aqm-cri"><b>Predio U.C. ${H(p.n)}</b><table class="aqm-t"><tr><td>Código catastral</td><td>${H(p.c)}</td></tr><tr><td>Distrito</td><td>${H(lug)}</td></tr><tr><td>Área oficial</td><td>${num(p.ha,4)} ha</td></tr><tr><td>Levantamiento</td><td>${H(p.o||"—")}${p.f?" · "+H(p.f):""}</td></tr></table>
    <div class="aqm-b">${S.org?"":`<button class="primary" id="pMio">Este es mi predio</button>`}<button id="pCop">Copiar a un mapa</button><button id="pFic">Ficha completa</button><button id="pPla">🖨 Plano del predio</button></div><div id="pDet"></div></div>`;
  if($("#pMio")) $("#pMio").onclick = ()=>adoptar(f);
  $("#pPla").onclick = ()=>AQML.predio({geom:f.geometry,nombre:"Predio "+p.n,uc:p.n});
  $("#pCop").onclick = ()=>copiarPredio(f);
  $("#pFic").onclick = ()=>ficha(f.geometry,"Predio U.C. "+p.n,[["Código catastral",p.c],["Unidad catastral",p.n],["Área oficial",num(p.ha,4)+" ha"],["Levantamiento",(p.o||"—")+(p.f?" · "+p.f:"")]],$("#pDet"));
  $("#aqmPanel").scrollIntoView({block:"nearest",behavior:"smooth"});
}
async function adoptar(f){
  if(!getCurrentPredio()){ aviso("Primero registra tu finca en «Campo» o copia el predio a un mapa."); return; }
  const p = f.properties, A = getAreas(); if(A.some(a=>a.catastro&&a.catastro.codigo===p.c)){ aviso("Este predio ya está en «Mi predio»."); irA("predio"); return; }
  const r = await formulario("Agregar a mi predio", [{id:"nombre",label:"Nombre",valor:"Predio "+p.n,requerido:true},{id:"titular",label:"Titular (solo lo ves tú)",valor:(getPredioProfile(getCurrentPredio())||{}).nombre||""},{id:"proyecto",label:"Cultivo o uso principal",valor:"Cacao"},{id:"conf",label:"¿Eres el titular o tienes permiso para registrarlo?",tipo:"select",valor:"",opciones:[{v:"",t:"Elige…"},{v:"titular",t:"Sí, soy el titular"},{v:"permiso",t:"Sí, tengo permiso"},{v:"no",t:"No"}]}], "Agregar");
  if(!r) return; if(r.conf!=="titular"&&r.conf!=="permiso"){ aviso("Solo el titular o alguien con su permiso puede agregarlo. Puedes copiarlo a un mapa."); return; }
  const pol = Z.poligonos(f.geometry).map(x=>x[0]); pol.forEach((an,i)=>{ const pts = an.slice(0,-1).map(c=>[c[1],c[0]]); A.push({nombre:r.nombre+(pol.length>1?` (${i+1})`:""), ha:calcPolygonHa(pts).toFixed(2), puntos:pts, fecha:todayISO(), institucion:"", proyecto:r.proyecto, lat:(pts.reduce((s,q)=>s+q[0],0)/pts.length).toFixed(6), lng:(pts.reduce((s,q)=>s+q[1],0)/pts.length).toFixed(6), origen:"catastro", catastro:{codigo:p.c, uc:p.n, ha_oficial:p.ha, titular:r.titular, vinculo:r.conf}}); });
  setAreasAQ(A); irA("predio"); renderAqLists(); drawSavedAreas(); const b = Z.bbox(f.geometry); S.map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{padding:[40,40]}); aviso("✓ Agregado a «Mi predio». Puedes corregir sus esquinas con «Editar»; también llega a tu QGIS.");
}

/* ------------------------------------------------ FICHA: todo lo que se sabe de un polígono */
async function terreno(g){ /* altitud y pendiente desde el modelo de elevación abierto (Terrain Tiles) */
  const q = Math.cos((Z.geo(g.x0,g.y1)[1])*Math.PI/180); let z = 13; const mpp = z=>40075016.686/256/2**z; while(z>7 && (mpp(z)*q<g.real*0.7 || (g.W*g.res/mpp(z)/256+2)*(g.H*g.res/mpp(z)/256+2)>48)) z--;
  const m = mpp(z), o = 20037508.342789, X = x=>(x+o)/m, Y = y=>(o-y)/m, tx0 = Math.floor((X(g.x0)-2)/256), tx1 = Math.floor((X(g.x0+g.W*g.res)+2)/256), ty0 = Math.floor((Y(g.y1)-2)/256), ty1 = Math.floor((Y(g.y1-g.H*g.res)+2)/256), W = (tx1-tx0+1)*256, HH = (ty1-ty0+1)*256, D = new Float32Array(W*HH).fill(NaN), P = [];
  for(let x=tx0;x<=tx1;x++) for(let y=ty0;y<=ty1;y++) P.push((async ()=>{ const im = new Image(); im.crossOrigin = "anonymous"; im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`; await im.decode(); const c = document.createElement("canvas"); c.width = c.height = 256; const k = c.getContext("2d",{willReadFrequently:true}); k.drawImage(im,0,0); const d = k.getImageData(0,0,256,256).data; for(let i=0;i<65536;i++) D[((y-ty0)*256+(i>>8))*W+(x-tx0)*256+(i&255)] = d[i*4]*256+d[i*4+1]+d[i*4+2]/256-32768; })());
  const rs = await Promise.allSettled(P); if(rs.every(x=>x.status==="rejected")) throw new Error("sin relieve");
  const alt = new Float32Array(g.W*g.H).fill(NaN), pen = new Float32Array(g.W*g.H).fill(NaN), real = m*q;
  for(let r=0;r<g.H;r++) for(let c=0;c<g.W;c++){ const i = r*g.W+c; if(!g.mask[i]) continue; const x = Math.floor(X(g.x0+(c+.5)*g.res)-tx0*256), y = Math.floor(Y(g.y1-(r+.5)*g.res)-ty0*256), v = (a,b)=>D[(y+b)*W+x+a]; alt[i] = v(0,0);
    const dx = ((v(1,-1)+2*v(1,0)+v(1,1))-(v(-1,-1)+2*v(-1,0)+v(-1,1)))/(8*real), dy = ((v(-1,1)+2*v(0,1)+v(1,1))-(v(-1,-1)+2*v(0,-1)+v(1,-1)))/(8*real); pen[i] = Math.hypot(dx,dy)*100; }
  return {alt, pen};
}
const PEND = [[4,"Plano o casi plano (0–4 %)"],[8,"Ligeramente inclinado (4–8 %)"],[15,"Moderadamente inclinado (8–15 %)"],[25,"Fuertemente inclinado (15–25 %)"],[50,"Empinado (25–50 %)"],[75,"Muy empinado (50–75 %)"],[1e9,"Extremadamente empinado (más de 75 %)"]];
async function ficha(geom, titulo, extra, caja){
  caja.innerHTML = `<p class="aqm-nota">Reuniendo los datos del predio…</p>`;
  const pol = /Poly/.test(geom.type), b = Z.bbox(geom), cx = (b[0]+b[2])/2, cy = (b[1]+b[3])/2, F = [...(extra||[])], g = Z.malla(pol?geom:{type:"Polygon",coordinates:[[[cx-.0005,cy-.0005],[cx+.0005,cy-.0005],[cx+.0005,cy+.0005],[cx-.0005,cy+.0005],[cx-.0005,cy-.0005]]]},null,2500), n = g.mask.reduce((a,x)=>a+x,0)||1;
  if(pol) F.push(["Área calculada",num(Z.areaHa(geom),4)+" ha"]); F.push(["Centro",`${cy.toFixed(6)}, ${cx.toFixed(6)}`],["Centro UTM",utm(cy,cx)]);
  const sobre = async (id, k, et)=>{ try{ const G = await geoSector(id), R1 = []; for(const f of G.features){ const c = f._b||(f._b=Z.bbox(f.geometry)); if(b[2]<c[0]||b[0]>c[2]||b[3]<c[1]||b[1]>c[3]) continue; const t = new Uint8Array(g.mask.length); Z.rasterizar(f.geometry,g,1,t); let s=0; for(let i=0;i<t.length;i++) s += t[i]&g.mask[i]; if(s) R1.push([f.properties[k],s/n]); } R1.sort((x,y)=>y[1]-x[1]); return R1.map(([v,s])=>`${v}${s<.985?` (${Math.round(s*100)||"<1"} %)`:""}`).join("; "); }catch(e){ return null; } };
  const pon = (et,v,no)=>{ if(v===null) F.push([et,"Sin conexión"]); else if(v||no) F.push([et,v||no]); };
  const D = await sobre("distritos","Distrito"); pon("Distrito (límite INEI)",D,"Fuera del VRAEM");
  pon("Cuenca",await sobre("cuencas","Cuenca")); pon("Autoridad del agua",await sobre("ala","ALA"));
  pon("Área natural protegida",await sobre("anp","Nombre"),"No"); pon("Zona de amortiguamiento",await sobre("amortiguamiento","Nombre"),"No"); pon("Reserva de biosfera",await sobre("biosfera","Nombre"),"No"); pon("Comunidad nativa",await sobre("nativas","Comunidad"),"No"); pon("Comunidad campesina",await sobre("campesinas","Comunidad"),"No"); pon("Concesión minera",await sobre("mineria","Concesión"),"No"); pon("Lote de gas o petróleo",await sobre("lotes","Lote"),"No");
  try{ let m = [1e9]; (await geoSector("estaciones")).features.forEach(f=>{ const c = f.geometry.coordinates, q = Array.isArray(c[0])?c[0]:c, d = distKm(cy,cx,q[1],q[0]); if(d<m[0]) m=[d,f.properties]; }); if(m[1]) F.push(["Estación SENAMHI más cercana",`${m[1]["Estación"]} (${num(m[0],1)} km)`]); }catch(e){}
  try{ let m = [1e9]; for(const id of ["via_nacional","via_departamental","via_vecinal"]) (await geoSector(id)).features.forEach(f=>{ const ls = f.geometry.type==="LineString"?[f.geometry.coordinates]:f.geometry.coordinates; ls.forEach(l=>{ for(let i=1;i<l.length;i++){ const kx = 111.32*Math.cos(cy*Math.PI/180), P0 = L.point(0,0), A = L.point((l[i-1][0]-cx)*kx,(l[i-1][1]-cy)*110.6), B = L.point((l[i][0]-cx)*kx,(l[i][1]-cy)*110.6), d = L.LineUtil.pointToSegmentDistance(P0,A,B); if(d<m[0]) m=[d,f.properties]; } }); }); if(m[1]) F.push(["Carretera más cercana",`${m[1].Ruta||"Vía"} (${num(m[0],1)} km en línea recta)`]); }catch(e){}
  try{ const T = await terreno(g), a=[], p=[]; g.mask.forEach((x,i)=>{ if(x&&T.alt[i]===T.alt[i]){ a.push(T.alt[i]); p.push(T.pen[i]); } }); if(a.length){ a.sort((x,y)=>x-y); const pm = p.reduce((s,x)=>s+x,0)/p.length; F.push(["Altitud aproximada",a[0]===a[a.length-1]?Math.round(a[0])+" m s. n. m.":`${Math.round(a[0])} a ${Math.round(a[a.length-1])} m s. n. m.`],["Pendiente media aproximada",`${Math.round(pm)} % · ${PEND.find(x=>pm<=x[0])[1]}`]); } }catch(e){ F.push(["Altitud y pendiente","Sin conexión"]); }
  try{ const M = await json("zee.json"); let hay = false; for(const id of [1,18,11,12,14,16,34,35]){ const px = await clasesZee(id), t = M.temas.find(x=>x.id===id), k = {}; let s=0; g.mask.forEach((x,i)=>{ if(!x) return; const q = Z.geo(g.x0+(i%g.W+.5)*g.res,g.y1-(Math.floor(i/g.W)+.5)*g.res), v = claseEn(M,px,q[0],q[1]); if(v){ k[v]=(k[v]||0)+1; s++; } }); if(!s) break; hay = true; F.push(["ZEE · "+t.nombre.charAt(0)+t.nombre.slice(1).toLowerCase(),Object.entries(k).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([v,c])=>`${t.clases.find(x=>x.v==v).t}${c/s<.985?` (${Math.round(c/s*100)} %)`:""}`).join("; ")]); } if(!hay) F.push(["ZEE","Todavía no hay una ZEE cargada para este lugar"]); }catch(e){}
  caja.innerHTML = `<table class="aqm-t">${F.map(([k,v])=>`<tr><td>${H(k)}</td><td>${H(v)}</td></tr>`).join("")}</table><p class="aqm-nota">Cruce de mapas oficiales a distinta escala: sirve para orientar, no reemplaza un certificado ni un estudio de suelos.</p><div class="aqm-b"><button class="primary" id="fPdf">Descargar ficha en PDF</button></div>`;
  $("#fPdf",caja).onclick = ()=>plano({titulo, sub:"Ficha del predio", F:[{geom,color:"#ffeb3b",op:.12}], tabla:F, nota:"Documento informativo elaborado con AGRIGIS. No es un certificado catastral ni un documento de propiedad."});
}

/* ------------------------------------------------ MIS MAPAS */
const PLANT = {
  predios:{t:"Predios y productores", campos:[{k:"nombre",t:"Nombre"},{k:"productor",t:"Productor"},{k:"cultivo",t:"Cultivo",op:["Cacao","Café","Coca","Plátano","Cítricos","Piña","Pastos","Otro"]},{k:"estado",t:"Estado",op:["En producción","En crecimiento","Por renovar","Abandonado"]},{k:"nota",t:"Nota"}], campo:"cultivo"},
  uso:{t:"Uso del suelo", campos:[{k:"nombre",t:"Nombre"},{k:"uso",t:"Uso",op:["Cultivo permanente","Cultivo temporal","Bosque","Purma","Pastos","Agua","Centro poblado","Suelo degradado"]},{k:"nota",t:"Nota"}], campo:"uso"},
  riesgo:{t:"Peligros y riesgos", campos:[{k:"nombre",t:"Nombre"},{k:"peligro",t:"Peligro",op:["Huaico","Deslizamiento","Inundación","Erosión","Incendio"]},{k:"nivel",t:"Nivel",op:["Muy alto","Alto","Medio","Bajo"]},{k:"nota",t:"Nota"}], campo:"nivel"},
  libre:{t:"Mapa libre", campos:[{k:"nombre",t:"Nombre"},{k:"tipo",t:"Tipo"},{k:"nota",t:"Nota"}], campo:"tipo"}
};
const nuevoEl = (mapa, geom, props, origen)=>ensuciar({id:uid(), mapa_id:mapa, geom, props, origen:origen||"app", eliminado:false});
function opcionesVis(tipo){ const mod = tipo==="zee"?"zee":"mapas", L1 = []; if(S.org) return orgTiene(S.org,mod)&&(window.misRoles||{})[S.org.id] ? [{v:"org:"+S.org.id,t:"Solo "+S.org.nombre}] : [];
  if(tipo!=="zee"||window.esAdmin||((window.perfilApp||{}).modulos||[]).includes("zee")) L1.push({v:"privado",t:"Solo yo"});
  misOrgsReales().filter(o=>orgTiene(o,mod)&&orgTiene(o,"mapas")).forEach(o=>L1.push({v:"org:"+o.id,t:"Solo "+o.nombre})); if(window.esAdmin) L1.push({v:"vraem",t:"Publicar a todos en Sectores"},{v:"servicio",t:"Publicar solo a instituciones que elija"}); return L1; }
async function elegirOrgs(ya){ const O = (window.todasOrgs||[]).filter(o=>orgTiene(o,"mapas")); if(!O.length){ aviso("Ninguna institución tiene activo el módulo «Mapas». Actívalo en Instituciones → Ajustes."); return null; } const r = await formulario("¿Qué instituciones lo verán?", O.map(o=>({id:o.id,label:o.nombre,tipo:"select",valor:(ya||[]).includes(o.id)?"si":"no",opciones:[{v:"no",t:"No"},{v:"si",t:"Sí, darle acceso"}]})), "Dar acceso"); return r ? O.filter(o=>r[o.id]==="si").map(o=>o.id) : null; }
async function nuevoMapa(tipo, fijo){
  const V = opcionesVis(tipo); if(!V.length){ aviso(S.org?"Tu institución no tiene activo este servicio. Solicítalo a AGRIGIS.":"La ZEE es un servicio de AGRIGIS. Solicita el acceso."); return null; }
  const c = [{id:"nombre",label:tipo==="zee"?"Nombre de la zonificación":"Nombre del mapa",requerido:true,valor:fijo&&fijo.nombre||""}]; if(tipo==="mapa"&&!(fijo&&fijo.config)) c.push({id:"pl",label:"¿Qué vas a mapear?",tipo:"select",valor:"predios",opciones:Object.entries(PLANT).map(([v,p])=>({v,t:p.t}))}); c.push({id:"vis",label:"¿Quién lo verá?",tipo:"select",valor:V[0].v,opciones:V});
  const r = await formulario(tipo==="zee"?"Nueva zonificación":"Nuevo mapa", c, "Crear"); if(!r||!r.nombre) return null;
  const P = PLANT[r.pl], [vis,org] = r.vis.split(":"), m = {id:uid(), nombre:r.nombre, tipo, visibilidad:vis, org_id:org||null, orgs_permitidas:[], compartido_admin:false, sector:null, config:(fijo&&fijo.config)||(P?{campos:P.campos,campo:P.campo,color:"#ffeb3b",etiqueta:"nombre",colores:{}}:{}), eliminado:false, created_by:yo()};
  if(vis==="servicio"){ const o = await elegirOrgs([]); if(!o) return null; m.orgs_permitidas = o; }
  await ponMapa(ensuciar(m)); return m;
}
function pintarEstado(){ const e = $("#aqmEst"); if(!e) return; Promise.all([leerMapas(),S.mapa?leerEls(S.mapa.id):[]]).then(([M,E])=>{ const p = M.filter(x=>x._sucio).length+E.filter(x=>x._sucio).length, er = [...M,...E].find(x=>x._error); e.textContent = er?"No se pudo subir un cambio: "+er._error : S.nube===false?"Guardado en este equipo. La sincronización aún no está activada en la base de datos." : !navigator.onLine?`Sin señal: guardado en este equipo${p?` (${p} por subir)`:""}.` : p?`${p} cambio(s) por subir…` : S.nube?"Sincronizado con la nube y QGIS ✓":"Conectando…"; }); }
async function pMapas(tipo){
  if(S.mapa && S.mapa.tipo===tipo){ await recargarMapa(); return; } cerrarMapa(); esperar();
  const T = tipo==="zee"; if(T && (puedeZee()||misOrgsReales().length)) return AQMZ.inicio(); if(T && !puedeZee()){ $("#aqmPanel").innerHTML = `<div class="card"><h3>Hacer una ZEE</h3><p class="aqm-nota">Este es un servicio de AGRIGIS. Con él eliges una zona, los criterios y sus pesos, y la app propone la zonificación, que luego puedes editar. Pide el acceso a AGRIGIS para tu cuenta o institución. Mientras tanto puedes ver la ZEE de Pichari en «Sectores VRAEM».</p></div>`; return; }
  const M = (await leerMapas()).filter(m=>!m.eliminado && m.tipo===tipo && m.visibilidad!=="vraem" && m.visibilidad!=="servicio" && (S.org ? m.org_id===S.org.id : true)).concat(window.esAdmin&&!S.org ? (await leerMapas()).filter(m=>!m.eliminado&&m.tipo===tipo&&(m.visibilidad==="vraem"||m.visibilidad==="servicio")) : []).sort((a,b)=>a.nombre.localeCompare(b.nombre));
  if(S.mapa||S.tab!==(T?"zee":"mapas")) return;
  $("#aqmPanel").innerHTML = `<div class="card"><h3>${T?"Zonificaciones":S.org?"Mapas de "+H(S.org.nombre):"Mis mapas"}</h3><p class="aqm-nota">${T?"Elige una zona y los criterios; la app propone las zonas y tú las corriges. El resultado es una propuesta técnica, no una ZEE oficial.":"Dibuja o importa polígonos, líneas y puntos, edítalos y píntalos por tema. Funciona sin señal."}</p>
    <div class="aqm-b"><button class="primary" id="mN">${T?"➕ Nueva zonificación":"➕ Nuevo mapa"}</button>${T?"":`<button id="mI">Importar archivo</button><input type="file" id="mF" hidden accept=".zip,.kml,.geojson,.json,.gpx">`}</div><p class="aqm-nota" id="aqmEst"></p>
    ${M.length?M.map(m=>`<button class="aqm-fila" data-id="${m.id}"><span>${H(m.nombre)}<small>${m.updated_at?"Actualizado "+fechaCorta(m.updated_at):"Nuevo"}${m._sucio?" · por subir":""}</small></span><span class="aqm-chip">${H(visTxt(m))}</span></button>`).join(""):`<p class="aqm-nota">Todavía no hay ninguno.</p>`}</div>`;
  $("#mN").onclick = async ()=>{ const m = await nuevoMapa(tipo); if(m){ await abrirMapa(m.id); sincronizar(); } };
  if(!T){ $("#mI").onclick = ()=>$("#mF").click(); $("#mF").onchange = e=>{ if(e.target.files[0]) importar(e.target.files[0]); e.target.value = ""; }; }
  $$("#aqmPanel .aqm-fila").forEach(b=>b.onclick = ()=>abrirMapa(b.dataset.id)); pintarEstado();
  if(!S.visto) { S.visto = true; sincronizar().then(()=>{ if(!S.mapa && S.tab===(T?"zee":"mapas") && !$(".fm-fondo")) pMapas(tipo); }); }
}
/* Tocar un predio del catastro lo agrega al mapa; tocarlo otra vez lo quita */
async function tomarPredios(){
  const m = S.mapa, I = await json("catastro.json").catch(()=>null); if(!I){ aviso("Necesitas internet la primera vez."); return; }
  const D = (await geoSector("distritos")).features.map(f=>f.properties).filter(p=>I.distritos.includes(p.Ubigeo)).sort((a,b)=>a.Distrito.localeCompare(b.Distrito));
  if(!I.distritos.includes(S.lugar.u)){ const q = await formulario("¿De qué distrito?",[{id:"u",label:"Distritos con catastro publicado",tipo:"select",valor:"",opciones:[{v:"",t:"Elige…"},...D.map(p=>({v:p.Ubigeo,t:p.Distrito+" – "+p.Provincia}))]}],"Activar"); if(!q||!q.u) return; const p = D.find(x=>x.Ubigeo===q.u); fijarLugar({d:p.Departamento,p:p.Provincia,u:p.Ubigeo}); }
  S.fondo = true; await pintarFondo(); if(!S.els.length) encuadrarLugar(true); const F = await prediosDe(S.lugar.u).catch(()=>[]); terminarModo();
  let n = 0, cola = Promise.resolve(); const M = S.modo = {capa:L.layerGroup().addTo(S.map)}, t = ()=>{ const x = $("#bT"); if(x) x.textContent = n?`${S.els.length} elemento(s) en tu mapa. Sigue tocando o termina.`:"Acércate y toca los predios que quieres en tu mapa"; };
  M.toque = ll=>{ cola = cola.then(async ()=>{ const f = predioEn(F,ll); if(!f){ aviso("No hay un predio registrado en ese punto."); return; } const ya = S.els.find(e=>e.origen==="catastro"&&e.props.codigo_catastral===f.properties.c); if(ya) ya.eliminado = true; await ponEls([ya?ensuciar(ya):nuevoEl(m.id,f.geometry,propsPredio(f.properties),"catastro")]); n++; S.els = (await leerEls(m.id)).filter(e=>!e.eliminado); pintarMapa(); t(); }); };
  barra("",[["✔ Terminar",async ()=>{ await cola; terminarModo(); await recargarMapa(); sincronizar(); },1]]); t();
}
async function pintarFondo(){ if(!S.mapa||S.mapa.tipo!=="mapa"||!S.fondo) return; await pintarBase(); await pintarCat(); }
function quitarFondo(){ if(S.capas.cat){ S.map.removeLayer(S.capas.cat.l); delete S.capas.cat; } if(S.base){ S.map.removeLayer(S.base); S.base = null; } S.fondo = false; }
function cerrarMapa(){ if(S.mapa&&S.map){ quitarFondo(); if(window.AQMZ) AQMZ.limpiar(); } if(S.capaM){ S.map.removeLayer(S.capaM); S.capaM = null; } S.mapa = null; S.els = []; S.cfgZ = null; resaltar(null); }
async function abrirMapa(id){ S.mapa = (await leerMapas()).find(m=>m.id===id); S.cfgZ = null; if(!S.mapa) return; if(S.mapa._nube&&navigator.onLine&&!(await leerEls(id)).length){ esperar("Descargando los polígonos de este mapa…"); await bajarEls(id).catch(()=>{}); if(!S.mapa||S.mapa.id!==id) return; } await recargarMapa(true); pintarFondo(); sincronizar().then(()=>{ if(S.mapa&&S.mapa.id===id&&!S.encuadrado){ encuadrar(); } }); }
async function recargarMapa(enc){ S.els = (await leerEls(S.mapa.id)).filter(e=>!e.eliminado); pintarMapa(); if(enc) encuadrar(); S.mapa.tipo==="zee" ? panelZee() : panelMapa(); }
function encuadrar(){ S.encuadrado = S.els.length>0; if(!S.els.length) return; const b = S.els.map(e=>Z.bbox(e.geom)); S.map.fitBounds([[Math.min(...b.map(x=>x[1])),Math.min(...b.map(x=>x[0]))],[Math.max(...b.map(x=>x[3])),Math.max(...b.map(x=>x[2]))]],{padding:[20,20],maxZoom:18}); }
function colores(m, E){ const c = m.config||{}, k = c.campo, o = {}; if(!k) return o; [...new Set(E.map(e=>String(e.props[k]??"")).filter(Boolean))].sort().forEach((v,i)=>{ o[v] = (c.colores||{})[v]||PALETA[i%PALETA.length]; }); return o; }
const colorEl = (m,C,e)=>m.tipo==="zee" ? ((Z.CATS.find(x=>x.k===e.props.categoria)||Z.CATS[0]).c) : (C[String(e.props[(m.config||{}).campo]??"")]||(m.config||{}).color||"#ffeb3b");
function pintarMapa(){
  if(S.mapa.tipo==="zee"){ AQMZ.pintar(); return; }
  if(S.capaM) S.map.removeLayer(S.capaM); const m = S.mapa, C = colores(m,S.els), et = (m.config||{}).etiqueta;
  S.capaM = L.geoJSON(S.els.map(e=>({type:"Feature",properties:{e},geometry:e.geom})),{interactive:false,style:f=>{ const e = f.properties.e, c = colorEl(m,C,e); return {renderer:S.rMio,color:m.tipo==="zee"?"#333":c,weight:m.tipo==="zee"?.8:/Line/.test(f.geometry.type)?4:2.5,fillColor:c,fillOpacity:/Poly/.test(f.geometry.type)?(m.tipo==="zee"?S.opac:.3):0}; },
    pointToLayer:(f,ll)=>L.circleMarker(ll,{renderer:S.rMio,radius:8,color:"#fff",weight:2,fillColor:colorEl(m,C,f.properties.e),fillOpacity:1,interactive:false}),
    onEachFeature:(f,l)=>{ const v = f.properties.e.props[et]; if(et&&v&&S.els.length<=150) l.bindTooltip(String(v),{permanent:true,direction:"center",className:"aqm-tt"}); }}).addTo(S.map);
}
const medida = g=>/Poly/.test(g.type) ? Z.areaHa(g) : 0;
function km(g){ let s=0; const ls = g.type==="LineString"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates:[]; ls.forEach(l=>{ for(let i=1;i<l.length;i++) s += distKm(l[i-1][1],l[i-1][0],l[i][1],l[i][0]); }); return s; }
const tam = g=>/Poly/.test(g.type)?num(Z.areaHa(g))+" ha":/Line/.test(g.type)?num(km(g))+" km":"Punto";
function panelMapa(){
  const m = S.mapa, c = m.config||{}, ed = edita(m), C = colores(m,S.els), g = {}; S.els.forEach(e=>{ const v = String(e.props[c.campo]??"")||"Sin clasificar"; (g[v]=g[v]||[0,0,0]); g[v][0]++; g[v][1]+=medida(e.geom); });
  const campos = camposDe(m);
  $("#aqmPanel").innerHTML = `<div class="card"><div class="aqm-b"><button id="mV">← Mapas</button></div><h3>${H(m.nombre)} <span class="aqm-chip">${H(visTxt(m))}</span></h3><p class="aqm-nota" id="aqmEst"></p>
    ${ed?`<div class="aqm-b"><button class="primary" data-d="Polygon">⬠ Polígono</button><button data-d="LineString">〰 Línea</button><button data-d="Point">● Punto</button><button id="mTom">🧲 Tomar predios</button><button id="mImp">Importar aquí</button><input type="file" id="mF" hidden accept=".zip,.kml,.geojson,.json,.gpx"></div>`:`<p class="aqm-nota">Solo lectura. Toca un elemento para copiarlo a un mapa tuyo.</p>`}
    <div class="aqm-f"><label>Pintar por<select id="mC"><option value="">Un solo color</option>${campos.map(x=>`<option value="${H(x.k)}" ${x.k===c.campo?"selected":""}>${H(x.t)}</option>`).join("")}</select></label><label>Etiqueta<select id="mE"><option value="">Sin etiqueta</option>${campos.map(x=>`<option value="${H(x.k)}" ${x.k===c.etiqueta?"selected":""}>${H(x.t)}</option>`).join("")}</select></label></div>
    ${Object.entries(g).sort((a,b)=>b[1][1]-a[1][1]).slice(0,40).map(([v,x])=>`<label class="aqm-l"><input type="color" data-v="${H(v)}" value="${C[v]||c.color||"#ffeb3b"}" ${ed?"":"disabled"} style="width:26px;height:24px;padding:0;border:0;background:none"><span>${H(c.campo?v:"Todos")} (${x[0]})</span><b>${x[1]?num(x[1])+" ha":""}</b></label>`).join("")}</div>
    <div class="card"><h3>Elementos (${S.els.length})</h3>${S.els.slice(0,200).map(e=>`<button class="aqm-fila" data-e="${e.id}"><span>${H(e.props.nombre||e.props[c.etiqueta]||"Sin nombre")}<small>${H(c.campo&&e.props[c.campo]||"")}${e.origen==="qgis"?" · desde QGIS":""}</small></span><b style="font-size:12.5px">${tam(e.geom)}</b></button>`).join("")||`<p class="aqm-nota">Empieza dibujando un polígono o importando un archivo.</p>`}${S.els.length>200?`<p class="aqm-nota">Se listan 200; todos están en el mapa.</p>`:""}</div>
    <div class="card"><h3>Compartir y administrar</h3><div class="aqm-b"><button class="primary" id="xP">🖨 Lámina para imprimir</button><button id="xG">GeoJSON (QGIS)</button><button id="xK">KML (Google Earth)</button><button id="xX">Tabla en Excel</button></div>${ed?`<div class="aqm-b"><button id="mCa">Campos del mapa</button><button id="mH">Historial</button><button id="mO">Nombre y acceso</button><button id="mB" class="danger">Eliminar mapa</button></div>`:""}</div>`;
  $("#mV").onclick = ()=>{ const t = m.tipo; cerrarMapa(); pMapas(t); };
  const gc = async f=>{ f(); await ponMapa(ensuciar(m)); pintarMapa(); panelMapa(); sincronizar(); };
  if(ed){ $$("[data-d]").forEach(b=>b.onclick = ()=>dibujar(b.dataset.d)); $("#mImp").onclick = ()=>$("#mF").click(); $("#mF").onchange = e=>{ if(e.target.files[0]) importar(e.target.files[0], m); e.target.value=""; };
    $("#mTom").onclick = tomarPredios;
    $$("input[type=color]").forEach(i=>i.onchange = ()=>gc(()=>{ m.config = Object.assign({},c); if(c.campo&&i.dataset.v!=="Sin clasificar") m.config.colores = Object.assign({},c.colores,{[i.dataset.v]:i.value}); else m.config.color = i.value; }));
    $("#mCa").onclick = ()=>campoNuevo(m,gc); $("#mH").onclick = historial; $("#mO").onclick = ()=>acceso(m,gc); $("#mB").onclick = ()=>borrarMapa(m); }
  $("#mC").onchange = e=>{ const v = e.target.value; if(ed) gc(()=>{ m.config = Object.assign({},c,{campo:v}); }); else { m.config = Object.assign({},c,{campo:v}); pintarMapa(); panelMapa(); } };
  $("#mE").onchange = e=>{ const v = e.target.value; if(ed) gc(()=>{ m.config = Object.assign({},c,{etiqueta:v}); }); else { m.config = Object.assign({},c,{etiqueta:v}); pintarMapa(); } };
  $$("[data-e]").forEach(b=>b.onclick = ()=>{ const e = S.els.find(x=>x.id===b.dataset.e); enfocarEl(e,true); });
  exportes(); pintarEstado();
}
function exportes(){ const m = S.mapa, nom = "AGRIGIS_"+slug(m.nombre)+"_"+todayISO();
  const fc = ()=>({type:"FeatureCollection",name:m.nombre,features:(m.tipo==="zee"?zonasDe():S.els).map(e=>({type:"Feature",id:e.id,properties:Object.assign({},e.props,/Poly/.test(e.geom.type)?{area_ha:+medida(e.geom).toFixed(4)}:{}),geometry:e.geom}))});
  $("#xG").onclick = ()=>bajar(JSON.stringify(fc()),nom+".geojson","application/geo+json");
  $("#xK").onclick = ()=>{ const co = l=>l.map(c=>c[0]+","+c[1]+",0").join(" "), gk = g=>g.type==="Point"?`<Point><coordinates>${co([g.coordinates])}</coordinates></Point>`:g.type==="LineString"?`<LineString><coordinates>${co(g.coordinates)}</coordinates></LineString>`:g.type==="Polygon"?`<Polygon>${g.coordinates.map((r,i)=>`<${i?"inner":"outer"}BoundaryIs><LinearRing><coordinates>${co(r)}</coordinates></LinearRing></${i?"inner":"outer"}BoundaryIs>`).join("")}</Polygon>`:`<MultiGeometry>${g.coordinates.map(c=>gk({type:g.type.slice(5),coordinates:c})).join("")}</MultiGeometry>`, C = colores(m,S.els), kc = h=>"ff"+h.slice(5,7)+h.slice(3,5)+h.slice(1,3);
    bajar(`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEsc(m.nombre)}</name>${S.els.map(e=>{ const k = kc(colorEl(m,C,e)); return `<Placemark><name>${xmlEsc(e.props.nombre||e.props.zona||"")}</name><Style><LineStyle><color>${k}</color><width>2</width></LineStyle><PolyStyle><color>66${k.slice(2)}</color></PolyStyle></Style><ExtendedData>${Object.entries(e.props).filter(x=>typeof x[1]!=="object").map(([a,v])=>`<Data name="${xmlEsc(a)}"><value>${xmlEsc(v)}</value></Data>`).join("")}</ExtendedData>${gk(e.geom)}</Placemark>`; }).join("")}</Document></kml>`,nom+".kml","application/vnd.google-earth.kml+xml"); };
  $("#xX").onclick = ()=>{ if(!window.XLSX){ aviso("Necesitas internet para crear el Excel."); return; } const ws = XLSX.utils.json_to_sheet((m.tipo==="zee"?zonasDe():S.els).map(e=>Object.assign({},...Object.entries(e.props).filter(x=>typeof x[1]!=="object").map(([a,v])=>({[a]:v})),{area_ha:+medida(e.geom).toFixed(4)}))), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,"Datos"); const fi = m.tipo==="zee"?AQMZ.filasFichas():[]; if(fi.length) XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(fi),"Fichas de campo"); XLSX.writeFile(wb,nom+".xlsx"); };
  $("#xP").onclick = ()=>{ if(m.tipo==="zee") return AQML.zee(m.id); return AQML.mapa(m.id); const C = colores(m,S.els), z = m.tipo==="zee", le = {}; S.els.forEach(e=>{ const k = z?(Z.CATS.find(x=>x.k===e.props.categoria)||Z.CATS[0]).t:String(e.props[(m.config||{}).campo]??"")||"Elementos"; (le[k]=le[k]||{c:colorEl(m,C,e),n:0,ha:0}); le[k].n++; le[k].ha+=medida(e.geom); });
    plano({titulo:m.nombre,sub:z?"Propuesta de zonificación – no oficial":"Mapa temático",F:S.els.map(e=>({geom:e.geom,color:colorEl(m,C,e),op:z?.6:.3,borde:z?"#333":null})),leyenda:Object.entries(le).sort((a,b)=>b[1].ha-a[1].ha),nota:z?"Propuesta técnica elaborada con AGRIGIS. No es una ZEE aprobada: requiere trabajo de campo, participación y aprobación según la normativa vigente.":"Elaborado con AGRIGIS."}); };
}
function bajar(t,n,mime){ const a = document.createElement("a"); a.href = URL.createObjectURL(t instanceof Blob?t:new Blob([t],{type:mime})); a.download = n; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },2000); aviso("✓ Descargado: "+n); }
function camposDe(m){ const c = ((m.config||{}).campos||[]).slice(), ya = new Set(c.map(x=>x.k)); S.els.slice(0,300).forEach(e=>Object.keys(e.props).forEach(k=>{ if(!ya.has(k)&&typeof e.props[k]!=="object"){ ya.add(k); c.push({k,t:k.replace(/_/g," ")}); } })); return c; }
async function campoNuevo(m,gc){ const r = await formulario("Agregar un campo", [{id:"t",label:"Nombre del campo",requerido:true,ph:"Ej.: Variedad"},{id:"o",label:"Opciones separadas por comas (opcional)",ph:"CCN-51, VRAE-99, Nativo"}], "Agregar"); if(!r||!r.t) return; const k = slug(r.t); if(!k||camposDe(m).some(x=>x.k===k)){ aviso("Ya existe un campo con ese nombre."); return; } const o = r.o.split(",").map(x=>x.trim()).filter(Boolean); gc(()=>{ m.config = Object.assign({},m.config,{campos:[...((m.config||{}).campos||[]),Object.assign({k,t:r.t},o.length?{op:o}:{})]}); }); }
async function acceso(m,gc){
  const C = [{id:"n",label:"Nombre",valor:m.nombre,requerido:true}], mio = m.created_by===yo()||(window.misRoles||{})[m.org_id]==="responsable";
  if(window.esAdmin&&m.visibilidad!=="org"){ C.push({id:"v",label:"¿Quién lo ve?",tipo:"select",valor:m.visibilidad,opciones:[{v:"privado",t:"Solo yo"},{v:"vraem",t:"Todos, en Sectores VRAEM"},{v:"servicio",t:"Instituciones que elija"}]},{id:"g",label:"Sector donde aparece",valor:(m.config||{}).grupo||""},{id:"f",label:"Fuente del dato",valor:(m.config||{}).fuente||""}); }
  if(mio&&(m.org_id||!window.esAdmin)) C.push({id:"a",label:"¿Permitir que AGRIGIS lo vea y te dé soporte?",tipo:"select",valor:m.compartido_admin?"si":"no",opciones:[{v:"no",t:"No"},{v:"si",t:"Sí"}]});
  const r = await formulario("Nombre y acceso", C, "Guardar"); if(!r) return; let orgs = m.orgs_permitidas; if(r.v==="servicio"){ orgs = await elegirOrgs(m.orgs_permitidas); if(!orgs) return; }
  gc(()=>{ m.nombre = r.n||m.nombre; if(r.v) { m.visibilidad = r.v; m.orgs_permitidas = orgs||[]; m.config = Object.assign({},m.config,{grupo:r.g,fuente:r.f}); } if(r.a!==undefined) m.compartido_admin = r.a==="si"; });
}
async function borrarMapa(m){ if(!confirm(`¿Eliminar «${m.nombre}» con ${S.els.length} elemento(s)? También desaparecerá de QGIS y para quienes lo ven.`)) return; m.eliminado = true; await ponMapa(ensuciar(m)); const t = m.tipo; cerrarMapa(); pMapas(t); sincronizar(); }
async function historial(){
  if(!S.nube){ aviso("El historial necesita conexión con la nube."); return; } const r = await sb.from("agrigis_mapa_historial").select("*").eq("mapa_id",S.mapa.id).order("hecho_en",{ascending:false}).limit(60); if(r.error){ aviso("No se pudo leer el historial."); return; }
  $("#aqmPanel").innerHTML = `<div class="card"><div class="aqm-b"><button id="hV">← ${H(S.mapa.nombre)}</button></div><h3>Historial de cambios</h3><p class="aqm-nota">Cada fila guarda cómo estaba el elemento antes del cambio.</p>${r.data.map((h,i)=>`<div class="aqm-fila" style="cursor:default"><span>${H((h.props||{}).nombre||(h.props||{}).zona||"Elemento")}<small>${h.accion==="borrado"?"Eliminado":"Modificado"} · ${new Date(h.hecho_en).toLocaleString("es-PE")} · ${h.hecho_por===yo()?"Tú":"Otro usuario"}</small></span><button data-h="${i}">Recuperar</button></div>`).join("")||`<p class="aqm-nota">Aún no hay cambios.</p>`}</div>`;
  $("#hV").onclick = ()=>recargarMapa(); $$("[data-h]").forEach(b=>b.onclick = async ()=>{ const h = r.data[+b.dataset.h], E = (await leerEls(S.mapa.id)).find(x=>x.id===h.elemento_id)||{id:h.elemento_id,mapa_id:S.mapa.id,origen:h.origen}; Object.assign(E,{geom:h.geom,props:h.props,eliminado:false}); await ponEls([ensuciar(E)]); aviso("✓ Recuperado"); await recargarMapa(); sincronizar(); });
}

/* ------------------------------------------------ elementos */
function enfocarEl(e, abrir){ const b = Z.bbox(e.geom); resaltar(e.geom); S.map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{maxZoom:18,padding:[45,45]}); S.map.getContainer().scrollIntoView({block:"center",behavior:"smooth"}); if(abrir) abrirElemento(e,L.latLng((b[1]+b[3])/2,(b[0]+b[2])/2)); }
function abrirElemento(e, ll){
  if(S.mapa.tipo==="zee") return AQMZ.abrir(e,ll);
  const m = S.mapa, ed = edita(m), z = m.tipo==="zee", cz = z&&(Z.CATS.find(x=>x.k===e.props.categoria)||Z.CATS[0]); resaltar(e.geom);
  const et = {}; camposDe(m).forEach(c=>et[c.k]=c.t); const p = {}; Object.entries(e.props).forEach(([k,v])=>{ if(z?(k==="categoria"||k==="zona"):k==="nombre") return; p[et[k]||k] = v; });
  globo(ll, `<h4>${H(z?cz.t:e.props.nombre||"Elemento")}</h4>${filas(p)}<div class="k"><span>Medida</span><b>${tam(e.geom)}</b></div><div class="aqm-b">${ed?`${z?`<button id="eC">Cambiar zona</button>`:""}<button id="eD">Editar datos</button>${z?"":`<button id="eF">Editar forma</button>`}`:""}<button id="eI">Ficha</button><button id="eP">Copiar</button>${ed&&!z?`<button id="eB" class="danger">Eliminar</button>`:""}</div>`,
    [["#eD",()=>editarDatos(e)],["#eF",()=>editarForma(e)],["#eC",()=>cambiarZona(e)],["#eI",()=>{ const c = document.createElement("div"); c.className = "card"; $("#aqmPanel").prepend(c); ficha(e.geom,e.props.nombre||(z?cz.t:"Elemento"),[],c); c.scrollIntoView({block:"start",behavior:"smooth"}); }],["#eP",()=>copiarElemento(e.geom,Object.assign({nombre:z?cz.t:""},e.props),"app")],["#eB",async ()=>{ if(!confirm("¿Eliminar este elemento?")) return; e.eliminado = true; await ponEls([ensuciar(e)]); resaltar(null); await recargarMapa(); aviso("Eliminado. Puedes recuperarlo en «Historial»."); sincronizar(); }]]);
}
async function pedirDatos(titulo, m, p){ const C = camposDe(m).filter(c=>!["area_ha","ha"].includes(c.k)).slice(0,30); return formulario(titulo, C.map(c=>c.op?{id:c.k,label:c.t,tipo:"select",valor:p[c.k]??"",opciones:[{v:"",t:"—"},...new Set([...c.op,...(p[c.k]?[String(p[c.k])]:[])])]}:{id:c.k,label:c.t,valor:p[c.k]??""}), "Guardar"); }
async function editarDatos(e){ const r = await pedirDatos("Datos del elemento",S.mapa,e.props); if(!r) return; const p = Object.assign({},e.props); for(const k in r){ const a = e.props[k]; p[k] = typeof a==="number"&&r[k]!==""&&!isNaN(r[k])?+r[k]:r[k]; } e.props = p; await ponEls([ensuciar(e)]); await recargarMapa(); aviso("✓ Guardado"); sincronizar(); }

/* ------------------------------------------------ dibujar y editar formas */
function barra(txt, B){ const b = $("#aqmBarra"); b.innerHTML = `<div class="aqm-barra"><span id="bT">${txt}</span>${B.map(([t,f,ok],i)=>`<button data-i="${i}" class="${ok?"ok":""}">${t}</button>`).join("")}</div>`; $$("button",b).forEach(x=>x.onclick = ()=>B[+x.dataset.i][1](x)); S.map.getContainer().scrollIntoView({block:"center",behavior:"smooth"}); }
function terminarModo(){ const m = S.modo; S.modo = null; const b = $("#aqmBarra"); if(b) b.innerHTML = ""; if(m){ if(m.capa) S.map.removeLayer(m.capa); if(m.fin) m.fin(); } if(S.map) S.map.getContainer().style.cursor = ""; }
function trazar(tipo, texto, alFin){ /* tocar, GPS o recorrido caminando */
  terminarModo(); resaltar(null); S.map.closePopup(); S.map.getContainer().style.cursor = "crosshair"; const P = [], M = S.modo = {capa:L.layerGroup().addTo(S.map)}, min = {Polygon:3,LineString:2,Point:1}[tipo]; let reloj = null;
  const pinta = ()=>{ M.capa.clearLayers(); const q = P.map(c=>[c[1],c[0]]); if(q.length>1) (tipo==="Polygon"?L.polygon:L.polyline)(q,{color:"#ffeb3b",weight:3,dashArray:"6 4",fillOpacity:.2,interactive:false}).addTo(M.capa); q.forEach((x,i)=>L.circleMarker(x,{radius:5,color:"#fff",weight:2,fillColor:"#e53935",fillOpacity:1,interactive:false}).addTo(M.capa)); const t = $("#bT"); if(t) t.textContent = P.length<min?`${texto} ${P.length?`(${P.length})`:""}`:tipo==="Polygon"?`${P.length} puntos · ${num(Z.areaHa({type:"Polygon",coordinates:[[...P,P[0]]]}))} ha`:tipo==="LineString"?`${P.length} puntos · ${num(km({type:"LineString",coordinates:P}))} km`:""; };
  const mete = ll=>{ P.push([+ll.lng.toFixed(7),+ll.lat.toFixed(7)]); pinta(); if(tipo==="Point") acabar(); };
  const acabar = ()=>{ if(P.length<min){ aviso("Faltan puntos."); return; } const g = tipo==="Point"?{type:"Point",coordinates:P[0]}:tipo==="LineString"?{type:"LineString",coordinates:P}:{type:"Polygon",coordinates:[[...P,P[0]]]}; terminarModo(); if(tipo==="Polygon"&&Z.areaHa(g)<=0){ aviso("El polígono no tiene área."); return; } alFin(g); };
  M.toque = mete; M.fin = ()=>{ if(reloj!=null) navigator.geolocation.clearWatch(reloj); };
  const gps = ()=>navigator.geolocation ? navigator.geolocation.getCurrentPosition(p=>{ if(S.modo!==M) return; const ll = L.latLng(p.coords.latitude,p.coords.longitude); S.map.panTo(ll); mete(ll); aviso(`Precisión del GPS: ±${Math.round(p.coords.accuracy)} m`); },e=>aviso("No se pudo usar el GPS: "+e.message),{enableHighAccuracy:true,timeout:20000}) : aviso("Este equipo no tiene GPS.");
  const B = [["📍 GPS",gps]]; if(tipo!=="Point") B.push(["🚶 Recorrer",x=>{ if(!navigator.geolocation) return aviso("Este equipo no tiene GPS."); if(reloj!=null){ navigator.geolocation.clearWatch(reloj); reloj = null; x.textContent = "🚶 Recorrer"; return; } x.textContent = "⏸ Detener"; reloj = navigator.geolocation.watchPosition(p=>{ if(p.coords.accuracy>25) return; const u = P[P.length-1]; if(u&&distKm(u[1],u[0],p.coords.latitude,p.coords.longitude)<.005) return; const ll = L.latLng(p.coords.latitude,p.coords.longitude); S.map.panTo(ll); mete(ll); },()=>{},{enableHighAccuracy:true,maximumAge:0}); }],["↶",()=>{ P.pop(); pinta(); }],["✔ Terminar",acabar,1]); B.push(["✖",()=>terminarModo()]);
  barra(texto,B);
}
function dibujar(tipo){ const m = S.mapa; trazar(tipo, tipo==="Point"?"Toca el lugar del punto":"Toca cada esquina en el mapa", async g=>{ const r = await pedirDatos("Datos del elemento",m,{}); if(!r){ aviso("Dibujo descartado."); return; } const e = nuevoEl(m.id,g,r,"app"); await ponEls([e]); await recargarMapa(); aviso("✓ Guardado · "+tam(g)); sincronizar(); }); }
function editarForma(e){
  terminarModo(); resaltar(null); const G = JSON.parse(JSON.stringify(e.geom)), M = S.modo = {capa:L.layerGroup().addTo(S.map)}, pasos = []; const b = Z.bbox(G); S.map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{maxZoom:18,padding:[40,40]});
  const ani = ()=>/Poly/.test(G.type)?Z.poligonos(G).flat().map(a=>({a,cer:1})):G.type==="Point"?[{a:[G.coordinates],cer:0}]:(G.type==="LineString"?[G.coordinates]:G.type==="MultiLineString"?G.coordinates:[G.coordinates]).map(a=>({a,cer:0}));
  let forma; const dib = ()=>{ if(forma) M.capa.removeLayer(forma); forma = L.geoJSON(G,{interactive:false,style:{color:"#e53935",weight:3,dashArray:"6 4",fillOpacity:.12},pointToLayer:(f,l)=>L.circleMarker(l,{radius:5,interactive:false})}).addTo(M.capa); $("#bT").textContent = `Arrastra los puntos · toca uno para quitarlo · ${tam(G)}`; };
  const copia = ()=>{ pasos.push(JSON.stringify(G.coordinates)); if(pasos.length>40) pasos.shift(); };
  const marcas = ()=>{ M.capa.clearLayers(); forma = null; dib(); const v = S.map.getBounds().pad(.1); let n = 0;
    ani().forEach(({a,cer})=>{ const k = cer?a.length-1:a.length; for(let i=0;i<k;i++){ if(!v.contains([a[i][1],a[i][0]])||n>260) continue; n++;
      const mk = L.marker([a[i][1],a[i][0]],{draggable:true,keyboard:false,icon:L.divIcon({className:"aqm-v aqm-h",iconSize:[20,20]})}).addTo(M.capa);
      mk.on("dragstart",copia).on("drag",()=>{ const l = mk.getLatLng(), q = [+l.lng.toFixed(7),+l.lat.toFixed(7)]; if(G.type==="Point") G.coordinates = q; else { a[i] = q; if(cer&&i===0) a[a.length-1] = q.slice(); } dib(); }).on("dragend",marcas).on("click",()=>{ if(G.type==="Point") return; if(a.length<=(cer?4:2)){ aviso("No se pueden quitar más puntos."); return; } copia(); a.splice(i,1); if(cer&&i===0) a[a.length-1] = a[0].slice(); marcas(); });
      if(i<a.length-1){ const c = [(a[i][1]+a[i+1][1])/2,(a[i][0]+a[i+1][0])/2], md = L.marker(c,{draggable:true,keyboard:false,icon:L.divIcon({className:"aqm-v med aqm-h",iconSize:[14,14]})}).addTo(M.capa); let pu = false; md.on("dragstart",()=>{ copia(); a.splice(i+1,0,[c[1],c[0]]); pu = true; }).on("drag",()=>{ const l = md.getLatLng(); a[i+1] = [+l.lng.toFixed(7),+l.lat.toFixed(7)]; dib(); }).on("dragend",marcas); } } }); };
  barra("",[["↶",()=>{ if(!pasos.length) return; G.coordinates = JSON.parse(pasos.pop()); marcas(); }],["✔ Guardar",async ()=>{ terminarModo(); e.geom = G; await ponEls([ensuciar(e)]); await recargarMapa(); aviso("✓ Forma guardada · "+tam(G)); sincronizar(); },1],["✖",()=>{ terminarModo(); }]]);
  S.map.on("moveend",marcas); M.fin = ()=>S.map.off("moveend",marcas); marcas();
}

/* ------------------------------------------------ importar: shapefile (.zip), KML, GPX, GeoJSON */
const script = u=>new Promise((ok,no)=>{ const s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = ()=>no(new Error("No se pudo cargar "+u)); document.head.appendChild(s); });
async function leerArchivo(f){
  const n = f.name.toLowerCase(); let F = [];
  if(n.endsWith(".zip")){ if(!window.shp) await script(MIGA+"lib/shp.min.js"); const r = await window.shp(await f.arrayBuffer()); (Array.isArray(r)?r:[r]).forEach(x=>F = F.concat(x.features||[])); }
  else { const t = await f.text(); if(/^\s*[\[{]/.test(t)){ const j = JSON.parse(t); F = j.features||(j.type==="Feature"?[j]:[{type:"Feature",properties:{},geometry:j}]); }
    else { const x = new DOMParser().parseFromString(t,"application/xml"); if($("parsererror",x)) throw new Error("archivo dañado"); const g = (e,q)=>[...e.getElementsByTagName(q)], co = s=>s.trim().split(/\s+/).map(y=>y.split(",").slice(0,2).map(Number)).filter(y=>isFinite(y[0])&&isFinite(y[1])), nm = e=>(g(e,"name")[0]||{}).textContent||"";
      g(x,"Placemark").forEach(p=>{ const pr = {nombre:nm(p).trim()}; g(p,"Data").forEach(d=>{ pr[d.getAttribute("name")] = (g(d,"value")[0]||{}).textContent||""; }); g(p,"SimpleData").forEach(d=>{ pr[d.getAttribute("name")] = d.textContent; });
        g(p,"Polygon").forEach(q=>F.push({properties:pr,geometry:{type:"Polygon",coordinates:g(q,"coordinates").map(c=>co(c.textContent))}})); g(p,"LineString").forEach(q=>F.push({properties:pr,geometry:{type:"LineString",coordinates:co(g(q,"coordinates")[0].textContent)}})); g(p,"Point").forEach(q=>F.push({properties:pr,geometry:{type:"Point",coordinates:co(g(q,"coordinates")[0].textContent)[0]}})); });
      const ll = e=>[+e.getAttribute("lon"),+e.getAttribute("lat")]; g(x,"wpt").forEach(w=>F.push({properties:{nombre:nm(w)},geometry:{type:"Point",coordinates:ll(w)}})); g(x,"trk").concat(g(x,"rte")).forEach(k=>{ const c = g(k,"trkpt").concat(g(k,"rtept")).map(ll); if(c.length>1) F.push({properties:{nombre:nm(k)},geometry:{type:"LineString",coordinates:c}}); }); } }
  const plano2 = c=>typeof c[0]==="number"?[+c[0].toFixed(7),+c[1].toFixed(7)]:c.map(plano2);
  return F.filter(x=>x&&x.geometry&&x.geometry.coordinates&&x.geometry.coordinates.length).map(x=>({geom:{type:x.geometry.type,coordinates:plano2(x.geometry.coordinates)},props:Object.fromEntries(Object.entries(x.properties||{}).filter(([k,v])=>v!==null&&typeof v!=="object").map(([k,v])=>[slug(k)||k,typeof v==="string"?v.replace(/\0/g,"").trim():v]))}));
}
async function importar(f, m){
  aviso("Leyendo "+f.name+"…"); let F; try{ F = await leerArchivo(f); }catch(e){ aviso("No se pudo leer el archivo. Usa un shapefile comprimido en .zip (con .shp, .dbf, .shx y .prj), KML, GPX o GeoJSON."); return; }
  if(!F.length){ aviso("El archivo no tiene elementos."); return; } if(F.length>20000){ aviso(`Tiene ${F.length.toLocaleString("es-PE")} elementos; el máximo es 20 000. Divídelo o simplifícalo en QGIS.`); return; }
  const b = Z.bbox({coordinates:F.map(x=>x.geom.coordinates)}); if(b[0]<-180||b[2]>180||b[1]<-90||b[3]>90){ aviso("Las coordenadas no son WGS84 y falta el archivo .prj. Inclúyelo en el .zip."); return; }
  if(!m){ const u = {}; F.slice(0,500).forEach(x=>Object.entries(x.props).forEach(([k,v])=>{ (u[k]=u[k]||new Set()).add(v); })); const ks = Object.keys(u), et = ks.find(k=>/^(nombre|name|nom)/.test(k))||ks.find(k=>u[k].size>1)||"", cl = k=>u[k].size>1&&u[k].size<=16&&typeof [...u[k]][0]==="string", ca = ks.find(k=>k!==et&&cl(k)&&!/^(id|cod)/.test(k)&&u[k].size<Math.min(F.length,500))||(et&&cl(et)?et:"");
    m = await nuevoMapa("mapa",{nombre:f.name.replace(/\.\w+$/,"").replace(/_/g," "),config:{campos:ks.slice(0,40).map(k=>({k,t:k.replace(/_/g," ")})),campo:ca,etiqueta:et,color:"#ffeb3b",colores:{}}}); if(!m) return; }
  await ponEls(F.map(x=>nuevoEl(m.id,x.geom,x.props,"archivo"))); irA("mapas",true); await abrirMapa(m.id); encuadrar(); aviso(`✓ ${F.length.toLocaleString("es-PE")} elemento(s) importados.`);
}

/* ------------------------------------------------ HACER ZEE */
const ROL = {produce:"Aptitud productiva",protege:"Valor ecológico",riesgo:"Peligro: protege lo que llegue al límite",conflicto:"Uso inadecuado",fijo:"Define la zona"};
const FIJO = {urb:7,pro:4,esp:5,rec:6}, niv = {"muy alto":4,"alto":3,"medio":2,"bajo":1};
const valNivel = t=>niv[t.toLowerCase()]??"";
const CRIT = [ /* f: pichari (tema), dem, sector, via, mapa */
  {id:"t30",t:"Potencial del suelo",f:"pichari",tema:30,rol:"produce",peso:3,v:valNivel},
  {id:"t18",t:"Capacidad productiva de la tierra",f:"pichari",tema:18,rol:"produce",peso:5,v:t=>/^áreas para cultivos en limpio/i.test(t)?4:/^áreas para cultivos perm/i.test(t)?3:/^áreas para producción forestal/i.test(t)?2:/^áreas para protección/i.test(t)?"pro":/urban|poblado/i.test(t)?"urb":""},
  {id:"t11",t:"Pendiente (estudio Pichari)",f:"pichari",tema:11,rol:"produce",peso:2,v:t=>({"plano a casi plano":4,"ligeramente inclinado":4,"moderadamente inclinado":4,"fuertemente inclinado":3,"moderadamente empinado":2,"empinado":1,"muy empinado":0,"extremadamente empinado":0})[t.toLowerCase()]??""},
  {id:"t24",t:"Potencial socioeconómico",f:"pichari",tema:24,rol:"produce",peso:1,v:valNivel},
  {id:"t15",t:"Valor bioecológico",f:"pichari",tema:15,rol:"protege",peso:5,v:valNivel},
  {id:"t25",t:"Importancia hídrica",f:"pichari",tema:25,rol:"protege",peso:1,v:valNivel},
  {id:"t27",t:"Ecosistemas singulares",f:"pichari",tema:27,rol:"protege",peso:2,v:valNivel},
  {id:"t34",t:"Peligro de deslizamientos y huaicos",f:"pichari",tema:34,rol:"riesgo",peso:1,no:1,v:valNivel},
  {id:"t35",t:"Peligro de inundación",f:"pichari",tema:35,rol:"riesgo",peso:1,no:1,v:valNivel},
  {id:"t16",t:"Conflicto de uso de la tierra",f:"pichari",tema:16,rol:"conflicto",peso:1,v:t=>/sobre ?uso/i.test(t)?4:/urban|sin conflicto/i.test(t)?"":0},
  {id:"t14",t:"Centros poblados (uso actual)",f:"pichari",tema:14,rol:"fijo",peso:1,v:t=>/tejido urbano/i.test(t)?"urb":""},
  {id:"pen",t:"Pendiente del terreno (satélite, todo el VRAEM)",f:"dem",rol:"produce",peso:3,clases:PEND.map((x,i)=>({h:x[0],t:x[1],d:[4,4,4,3,2,1,0][i]}))},
  {id:"lad",t:"Protección de laderas empinadas (satélite)",f:"dem",rol:"protege",peso:3,clases:PEND.map((x,i)=>({h:x[0],t:x[1],d:[0,0,0,1,2,3,"pro"][i]}))},
  {id:"alt",t:"Altitud (valores de ejemplo para cacao)",f:"alt",rol:"produce",peso:1,clases:[[300,"Menos de 300 m",3],[900,"300 a 900 m",4],[1200,"900 a 1 200 m",3],[1500,"1 200 a 1 500 m",2],[2500,"1 500 a 2 500 m",1],[1e9,"Más de 2 500 m",0]].map(x=>({h:x[0],t:x[1],d:x[2]}))},
  {id:"via",t:"Cercanía a carreteras",f:"via",rol:"produce",peso:1,clases:[[500,"Menos de 500 m",4],[2000,"500 m a 2 km",3],[5000,"2 a 5 km",2],[10000,"5 a 10 km",1],[1e9,"Más de 10 km",0]].map(x=>({h:x[0],t:x[1],d:x[2]}))},
  {id:"anp",t:"Áreas naturales protegidas",f:"sector",sec:"anp",rol:"fijo",peso:1,clases:[{t:"Dentro",d:"pro"}]},
  {id:"fra",t:"Ecosistemas frágiles",f:"sector",sec:"fragiles",rol:"fijo",peso:1,clases:[{t:"Dentro",d:"pro"}]},
  {id:"amo",t:"Zona de amortiguamiento",f:"sector",sec:"amortiguamiento",rol:"protege",peso:1,clases:[{t:"Dentro",d:3}]},
  {id:"min",t:"Concesiones mineras",f:"sector",sec:"mineria",rol:"fijo",peso:1,clases:[{t:"Dentro",d:"esp"}]}
];
async function criterios(cfg){ const M = await json("zee.json"), R1 = CRIT.map(c=>{ const k = c.f==="pichari" ? M.temas.find(t=>t.id===c.tema).clases.map(x=>({v:x.v,t:x.t,d:c.v(x.t)})) : c.clases.map((x,i)=>Object.assign({v:i+1},x)); return Object.assign({},c,{clases:k}); });
  (cfg.propios||[]).forEach(p=>R1.push({id:p.id,t:p.t,f:"mapa",mapa:p.mapa,campo:p.campo,rol:p.rol,peso:3,clases:p.valores.map((x,i)=>({v:i+1,t:x,d:""}))}));
  return R1.map(c=>{ const g = (cfg.crit||{})[c.id]||{}; return Object.assign(c,{on:g.on!==undefined?g.on:null,rol:g.rol||c.rol,peso:g.peso||c.peso,clases:c.clases.map(k=>Object.assign({},k,{d:(g.val||{})[k.v]!==undefined?g.val[k.v]:k.d}))}); }); }
const REG = {alta:2.8,media:1.8,protege:3.5,riesgo:3.5,conflicto:3.5,minima:1};
const zonasDe = L1=>(L1||S.els).filter(e=>/Poly/.test(e.geom.type));
function panelZee(){ const c = S.mapa.config||{}; if(!zonasDe().length||S.cfgZ){ if(!c.zona&&!(S.cfgZ||{}).zona) return AQMZ.inicio(); if(AQMZ.gestor()&&(S.mapa.etapa||"gabinete")==="gabinete") return asistente(); } return AQMZ.panel(); }
/* Qué criterios aplican en la zona y cuáles se marcan de entrada */
async function prepararCriterios(c){
  const M = await json("zee.json"), px = await clasesZee(1).catch(()=>null), g = Z.malla(c.zona,null,3000), dv = new Uint8Array(g.mask.length); let s=0,n=0,v=0;
  (await geoSector("distritos")).features.forEach(f=>{ const b = f._b||(f._b=Z.bbox(f.geometry)), z = Z.bbox(c.zona); if(b[2]<z[0]||b[0]>z[2]||b[3]<z[1]||b[1]>z[3]) return; Z.rasterizar(f.geometry,g,1,dv); });
  g.mask.forEach((x,i)=>{ if(!x) return; n++; v += dv[i]; if(px){ const q = Z.geo(g.x0+(i%g.W+.5)*g.res,g.y1-(Math.floor(i/g.W)+.5)*g.res); if(claseEn(M,px,q[0],q[1])) s++; } });
  const pich = s/(n||1); c.fuera = v/(n||1) < .97;
  const K = (await criterios(c)).filter(k=>(k.f!=="pichari"||pich>.02)&&!(c.fuera&&["via","fra","amo","min"].includes(k.id)));
  K.forEach(k=>{ if(k.on===null) k.on = k.no ? false : pich>.5 ? (k.f==="pichari"||["anp","fra"].includes(k.id)) : k.f!=="pichari"||pich>.02; });
  if(pich>.5) K.sort((a,b)=>(b.f==="pichari")-(a.f==="pichari"));
  return {K,pich};
}
const minimaDe = g=>{ const h = Z.areaHa(g); return h<20?.05:h<500?.5:h<5000?2:h<60000?10:h<400000?30:100; };
/* Fuera del VRAEM se usan las áreas protegidas de todo el país */
const fuenteSector = async (id,c)=>id==="anp"&&c.fuera ? {features:[...(await json("limites/anp_pe.json")).features,...(await json("limites/acr_pe.json")).features]} : geoSector(id);
async function propio(mid, rol){
  await bajarEls(mid).catch(()=>{}); const E = zonasDe((await leerEls(mid)).filter(x=>!x.eliminado)), ks = {}; E.forEach(x=>Object.entries(x.props).forEach(([k,v])=>{ if(typeof v!=="object"&&v!=="") (ks[k]=ks[k]||new Set()).add(String(v)); })); const op = Object.keys(ks).filter(k=>ks[k].size<=80&&ks[k].size>0); if(!op.length){ aviso("Ese mapa no tiene polígonos con datos para clasificar."); return; }
  const q = await formulario("¿Qué campo se usa?",[{id:"k",label:"Campo",tipo:"select",valor:op[0],opciones:op.map(k=>({v:k,t:k.replace(/_/g," ")+` (${ks[k].size} clases)`}))}],"Agregar"); if(!q) return; const mm = (await leerMapas()).find(x=>x.id===mid), c = S.cfgZ;
  c.propios = (c.propios||[]).concat({id:"p"+Date.now().toString(36),t:mm.nombre+" · "+q.k.replace(/_/g," "),mapa:mid,campo:q.k,rol,valores:[...ks[q.k]].sort()}); aviso("Ahora abre ese criterio y dale valor a cada clase."); asistente();
}
async function asistente(){
  const m = S.mapa; if(!S.cfgZ) S.cfgZ = JSON.parse(JSON.stringify(m.config||{})); const c = S.cfgZ; c.crit = c.crit||{}; c.reg = Object.assign({},REG,c.reg);
  if(!c.zona) return AQMZ.inicio(); let K, pich; try{ ({K,pich} = await prepararCriterios(c)); }catch(e){ esperar("Necesitas internet para preparar la ZEE."); return; }
  if(S.mapa!==m) return;
  const opV = d=>["",0,1,2,3,4,"pro","rec","esp","urb"].map(v=>`<option value="${v}" ${String(v)===String(d)?"selected":""}>${{"":"No cuenta",0:"0 · nada",1:"1 · bajo",2:"2 · medio",3:"3 · alto",4:"4 · muy alto",pro:"→ Protección",rec:"→ Recuperación",esp:"→ Trat. especial",urb:"→ Urbana"}[v]}</option>`).join("");
  $("#aqmPanel").innerHTML = `<div class="card"><div class="aqm-b"><button id="mV">← ${S.els.length?"Resultado":"Zonificaciones"}</button></div><h3>Gabinete: ${H(c.lugar||m.nombre)}</h3>${c.zona?`<p class="aqm-nota">${num(Z.areaHa(c.zona))} ha. ${pich>.5?"Tiene los estudios de la ZEE de Pichari: se usan esos temas.":pich>.02?`Solo ${Math.round(pich*100)} % de la zona tiene los estudios de la ZEE de Pichari; el resto usa relieve satelital, vías y áreas protegidas.`:`Aquí no hay estudios de suelo en la app: el resultado usa relieve satelital${c.fuera?"":", vías"} y áreas protegidas. Sube tu información base (suelos, uso actual, peligros) y el resultado mejora mucho.`}</p>`:""}</div>
    ${K?`<div class="card"><h3>1. Criterios y pesos</h3><p class="aqm-nota">Marca los que usarás. Abre cada uno para cambiar cuánto vale cada clase.</p>${K.map(k=>`<div class="aqm-cri" data-c="${k.id}"><header><input type="checkbox" class="on" ${k.on?"checked":""}><span>${H(k.t)}<br><small style="font-weight:400;color:var(--gray-500)">${ROL[k.rol]}</small></span>${k.rol==="produce"||k.rol==="protege"?`<select class="pe" aria-label="Peso">${[1,2,3,4,5].map(p=>`<option value="${p}" ${p==k.peso?"selected":""}>Peso ${p}</option>`).join("")}</select>`:""}</header><details><summary style="font-size:12px;color:var(--gray-700);margin-top:6px">Valor de cada clase (${k.clases.length})</summary><div class="det">${k.clases.map(x=>`<span>${H(x.t)}</span><select class="va" data-v="${x.v}">${opV(x.d)}</select>`).join("")}</div></details></div>`).join("")}<div class="aqm-b"><button class="primary" id="zS">📁 Subir información base</button><button id="zM">➕ Usar un mapa mío</button><input type="file" id="zF" hidden accept=".zip,.kml,.geojson,.json"></div></div>
    <div class="card"><h3>2. Reglas</h3>${[["alta","Aptitud alta desde",0,4],["media","Aptitud media desde",0,4],["protege","Proteger si el valor ecológico llega a",1,4],["riesgo","Proteger si el peligro llega a",1,4],["conflicto","Recuperar si el uso inadecuado llega a",1,4]].map(([k,t,a,b])=>`<div class="aqm-rng"><span style="flex:1.3">${t}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="0.1" value="${c.reg[k]}"><b>${c.reg[k]}</b></div>`).join("")}<div class="aqm-f"><label>Zona más pequeña que se dibuja (ha)<input type="number" id="zU" min="0" step="any" value="${c.reg.minima}"></label></div><button class="primary" id="zC" style="min-height:46px;width:100%">Calcular la zonificación</button><p class="aqm-nota" id="zE"></p></div>`:""}`;
  $("#mV").onclick = ()=>{ S.cfgZ = null; if(S.els.length) recargarMapa(); else { cerrarMapa(); AQMZ.inicio(); } };
  if(!K) return; if(c.zona) resaltar(c.zona);
  const leer = ()=>{ $$(".aqm-cri").forEach(d=>{ const o = {on:$(".on",d).checked,val:{}}; if($(".pe",d)) o.peso = +$(".pe",d).value; $$(".va",d).forEach(s=>{ o.val[s.dataset.v] = s.value===""||isNaN(s.value)?s.value:+s.value; }); c.crit[d.dataset.c] = Object.assign({},c.crit[d.dataset.c],o); }); $$("[data-r]").forEach(r=>c.reg[r.dataset.r] = +r.value); c.reg.minima = Math.max(0,+$("#zU").value||0); };
  $$("[data-r]").forEach(r=>r.oninput = ()=>{ r.nextElementSibling.textContent = r.value; });
  $("#zM").onclick = async ()=>{ leer(); const L1 = (await leerMapas()).filter(x=>!x.eliminado&&x.tipo==="mapa"&&(!S.org||!x.org_id||x.org_id===S.org.id)); if(!L1.length){ aviso("Primero crea o importa el mapa en «Mis mapas» (por ejemplo, el shapefile de suelos)."); return; } const r = await formulario("Usar un mapa propio",[{id:"m",label:"Mapa",tipo:"select",valor:L1[0].id,opciones:L1.map(x=>({v:x.id,t:x.nombre}))},{id:"r",label:"¿Qué indica?",tipo:"select",valor:"produce",opciones:Object.entries(ROL).map(([v,t])=>({v,t}))}],"Siguiente"); if(!r) return; propio(r.m,r.r); };
  $("#zS").onclick = ()=>$("#zF").click(); $("#zF").onchange = e=>{ leer(); const f = e.target.files[0]; if(f) AQMZ.subirBase(f); };
  $("#zC").onclick = async ()=>{ leer(); const b = $("#zC"); b.disabled = true; b.textContent = "Calculando…"; try{ await calcularZee(c, K, t=>{ $("#zE").textContent = t; }); }catch(e){ console.error(e); $("#zE").textContent = "No se pudo calcular: "+(e.message||"revisa tu internet")+"."; b.disabled = false; b.textContent = "Calcular la zonificación"; } };
}
async function calcularZee(c, K0, di){
  const m = S.mapa, pausa = ()=>new Promise(r=>setTimeout(r,20)); di("Preparando la malla…"); await pausa();
  const K = (await criterios(c)).filter(k=>K0.some(x=>x.id===k.id)&&((c.crit[k.id]||{}).on)); if(!K.length) throw new Error("marca al menos un criterio");
  const g = Z.malla(c.zona,null,200000), N = g.W*g.H, M = await json("zee.json"), C = []; let T = null, V = null, falta = [];
  const lng = new Float64Array(g.W), lat = new Float64Array(g.H); for(let i=0;i<g.W;i++) lng[i] = g.x0+(i+.5)*g.res; for(let i=0;i<g.H;i++) lat[i] = g.y1-(i+.5)*g.res;
  for(const k of K){ di("Leyendo: "+k.t+"…"); await pausa(); const clase = new Uint8Array(N);
    if(k.f==="pichari"){ const px = await clasesZee(k.tema); for(let r=0;r<g.H;r++){ const y = Math.floor((M.y1-lat[r])/M.res); if(y<0||y>=M.alto) continue; for(let x=0;x<g.W;x++){ const q = Math.floor((lng[x]-M.x0)/M.res); if(q>=0&&q<M.ancho) clase[r*g.W+x] = px[y*M.ancho+q]; } } }
    else if(k.f==="dem"||k.f==="alt"){ if(T===null) T = await terreno(g).catch(()=>false); if(!T) throw new Error("no se pudo descargar el relieve; revisa tu internet e intenta otra vez"); const a = k.f==="alt"?T.alt:T.pen; for(let i=0;i<N;i++) if(a[i]===a[i]){ let j = 0; while(a[i]>k.clases[j].h) j++; clase[i] = j+1; } }
    else if(k.f==="via"){ if(!V){ const L1 = []; for(const id of ["via_nacional","via_departamental","via_vecinal"]) (await geoSector(id)).features.forEach(f=>L1.push(f.geometry)); V = Z.distanciaLineas(L1,g,10000); } for(let i=0;i<N;i++){ let j = 0; while(V[i]>k.clases[j].h) j++; clase[i] = j+1; } }
    else if(k.f==="sector") (await fuenteSector(k.sec,c)).features.forEach(f=>{ const b = Z.bbox(f.geometry), z = Z.bbox(c.zona); if(b[2]<z[0]||b[0]>z[2]||b[3]<z[1]||b[1]>z[3]) return; Z.rasterizar(f.geometry,g,1,clase); });
    else { const E = (await leerEls(k.mapa)).filter(x=>!x.eliminado&&/Poly/.test(x.geom.type)), ix = new Map(k.clases.map(x=>[x.t,x.v])); if(!E.length){ falta.push(k.t); continue; } E.forEach(x=>{ const v = ix.get(String(x.props[k.campo]??"")); if(v) Z.rasterizar(x.geom,g,v,clase); }); }
    const va = new Float32Array(256).fill(NaN), fi = new Uint8Array(256); let hf = false; k.clases.forEach(x=>{ if(FIJO[x.d]){ fi[x.v] = FIJO[x.d]; hf = true; } else if(x.d!==""&&x.d!=null) va[x.v] = +x.d; });
    const valor = new Float32Array(N), fijo = hf?new Uint8Array(N):null; for(let i=0;i<N;i++){ valor[i] = va[clase[i]]; if(hf) fijo[i] = fi[clase[i]]; } C.push({rol:k.rol,peso:k.peso,valor,fijo}); }
  if(!C.length) throw new Error("no se pudo leer ningún criterio; revisa tu internet");
  di("Zonificando…"); await pausa(); const R1 = Z.calcular(g,C,c.reg), cat = Z.generalizar(R1.cat,g,Math.max(1,Math.round(c.reg.minima/g.haCelda))), P = Z.poligonizar(cat,g,.75);
  c.real = g.real; c.coincide = await comparar(cat,g); c.resumen = `${K.length-falta.length} criterio(s): ${K.filter(k=>!falta.includes(k.t)).map(k=>k.t+(k.rol==="produce"||k.rol==="protege"?" (peso "+k.peso+")":"")).join(", ")}. Celdas de ${Math.round(g.real)} m; zona mínima ${c.reg.minima} ha.${K.some(k=>k.rol==="riesgo")?"":" Los mapas de peligros no se usaron: revísalos antes de decidir usos."}${falta.length?" No se pudo leer: "+falta.join(", ")+".":""} Calculado el ${fechaCorta(todayISO())}.`;
  await guardarZonas(P.map(p=>({geom:p.geom,props:{categoria:Z.CATS[p.cat].k,zona:Z.CATS[p.cat].t}}))); m.config = c; S.cfgZ = null; await ponMapa(ensuciar(m)); resaltar(null); await recargarMapa(true); aviso(`✓ ${P.length} zonas propuestas. Revísalas y corrige lo que viste en campo.`); sincronizar();
}
/* Coincidencia con la ZEE oficial donde existe: dice con honestidad qué tan parecida es la propuesta */
const grupoOf = t=>/recuperaci/i.test(t)?6:/urban/i.test(t)?7:/reserva comunal|para protecci/i.test(t)?4:/cultivos|producci|pesca/i.test(t)?1:0;
async function comparar(cat,g){ try{ const M = await json("zee.json"), px = await clasesZee(1), G = new Uint8Array(256); M.temas.find(t=>t.id===1).clases.forEach(k=>G[k.v]=grupoOf(k.t)); let n=0,s=0,z=0; for(let i=0;i<cat.length;i++){ if(cat[i]===255) continue; z++; const q = Z.geo(g.x0+(i%g.W+.5)*g.res,g.y1-(Math.floor(i/g.W)+.5)*g.res), o = G[claseEn(M,px,q[0],q[1])]; if(!o) continue; n++; if(o===(cat[i]<4&&cat[i]>0?1:cat[i])) s++; } return n/z>.3 ? `Coincide en ${Math.round(s/n*100)} % del área con la ZEE de Pichari (comparando producir, proteger, recuperar y urbano).` : ""; }catch(e){ return ""; } }
/* Conserva el mismo registro cuando la zona no cambió: menos tráfico y mejor historial */
async function guardarZonas(N){ const ya = new Map(zonasDe().map(e=>[JSON.stringify(e.geom.coordinates),e])), W = [], usa = new Set(); N.forEach(n=>{ const e = ya.get(JSON.stringify(n.geom.coordinates)); if(e&&!usa.has(e.id)){ usa.add(e.id); if(e.props.categoria!==n.props.categoria){ e.props = Object.assign({},e.props,n.props); W.push(ensuciar(e)); } } else W.push(nuevoEl(S.mapa.id,n.geom,n.props,"zee")); }); zonasDe().forEach(e=>{ if(!usa.has(e.id)){ e.eliminado = true; W.push(ensuciar(e)); } }); await ponEls(W); }
const pedirZona = (t,a)=>formulario(t,[{id:"c",label:"Zona",tipo:"select",valor:a||"prod_alta",opciones:Z.CATS.slice(1).map(k=>({v:k.k,t:k.t}))},{id:"m",label:"Motivo (lo que viste en campo)",ph:"Ej.: bofedal, cultivo nuevo, deslizamiento"}],"Aplicar");
async function cambiarZona(e){ const r = await pedirZona("Cambiar la zona",e.props.categoria); if(!r) return; const k = Z.CATS.find(x=>x.k===r.c); e.props = Object.assign({},e.props,{categoria:k.k,zona:k.t,ajuste:"Manual",motivo:r.m||"",fecha_ajuste:todayISO()},AQMZ.marcaCampo()); await ponEls([ensuciar(e)]); await recargarMapa(); aviso("✓ Zona cambiada"); sincronizar(); }
/* Pintar: recorta las zonas vecinas para que no queden huecos ni traslapes */
function pintarZona(){ trazar("Polygon","Toca el contorno de lo que quieres cambiar", async g0=>{ const r = await pedirZona("¿Qué zona es?"); if(!r) return; const k = Z.CATS.find(x=>x.k===r.c), zona = S.mapa.config.zona||{type:"MultiPolygon",coordinates:zonasDe().flatMap(e=>Z.poligonos(e.geom))};
  const g = Z.malla(zona,Math.min(S.mapa.config.real||60,Math.max(2,Math.sqrt(Z.areaHa(g0)*1e4)/12))); if(g.W*g.H>6e6){ const q = Z.malla(zona,null,5e6); Object.assign(g,q); }
  const id = new Uint16Array(g.W*g.H), E = zonasDe().filter(e=>AQMZ.puedeZona(e)); E.forEach((e,i)=>Z.rasterizar(e.geom,g,i+1,id)); const pin = Z.rasterizar(g0,g,1,new Uint8Array(id.length)), toca = new Set(); let n=0; for(let i=0;i<id.length;i++) if(pin[i]&&id[i]){ toca.add(id[i]); n++; } if(!n){ aviso(AQMZ.gestor()?"Lo que dibujaste está fuera de la zonificación.":"Solo puedes corregir dentro de las zonas que te asignaron."); return; }
  /* solo se rehacen las zonas tocadas; las demás quedan idénticas */
  const cat = new Uint8Array(id.length).fill(255), lista = [...toca]; for(let i=0;i<id.length;i++) if(toca.has(id[i])) cat[i] = pin[i] ? 250 : lista.indexOf(id[i])%249; const P = Z.poligonizar(cat,g,.75), W = [];
  const raiz = e=>e.props.origen_id||e.id; lista.forEach(j=>{ const e = E[j-1]; e.eliminado = true; W.push(ensuciar(e)); }); P.forEach(p=>{ if(p.cat===250) W.push(nuevoEl(S.mapa.id,p.geom,Object.assign({categoria:k.k,zona:k.t,ajuste:"Manual",motivo:r.m||"",fecha_ajuste:todayISO(),origen_id:raiz(E[lista[0]-1])},AQMZ.marcaCampo()),"app")); else W.push(nuevoEl(S.mapa.id,p.geom,Object.assign({},E[lista[p.cat]-1].props,{origen_id:raiz(E[lista[p.cat]-1])}),"zee")); });
  await ponEls(W); await recargarMapa(); aviso("✓ Zona pintada"); sincronizar(); }); }

/* ------------------------------------------------ plano en PDF con fondo satelital */
async function plano(o){
  const ro = o.rotulo||null, esc3 = ro&&ro.papel==="a3" ? Math.SQRT2 : 1;
  const J = (window.jspdf||{}).jsPDF; if(!J){ aviso("Necesitas internet para crear el PDF."); return; } aviso("Preparando el PDF…");
  const b = o.F.map(f=>Z.bbox(f.geom)), B = [Math.min(...b.map(x=>x[0])),Math.min(...b.map(x=>x[1])),Math.max(...b.map(x=>x[2])),Math.max(...b.map(x=>x[3]))], a = Z.merc(B[0],B[1]), c = Z.merc(B[2],B[3]), W = Math.round(1500*esc3), HH = Math.round(1260*esc3); let an = Math.max(c[0]-a[0],120)*1.15, al = Math.max(c[1]-a[1],120)*1.15; if(an/al<W/HH) an = al*W/HH; else al = an*HH/W; const x0 = (a[0]+c[0])/2-an/2, y1 = (a[1]+c[1])/2+al/2, mp = an/W;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = HH; const k = cv.getContext("2d"); k.fillStyle = "#dfe5dc"; k.fillRect(0,0,W,HH); const ori = 20037508.342789; let z = Math.min(18,Math.max(5,Math.round(Math.log2(40075016.686/256/mp)))); const r = 40075016.686/256/2**z, L1 = [];
  for(let x=Math.floor((x0+ori)/r/256);x<=Math.floor((x0+an+ori)/r/256);x++) for(let y=Math.floor((ori-y1)/r/256);y<=Math.floor((ori-y1+al)/r/256);y++) L1.push((async ()=>{ const i = new Image(); i.crossOrigin = "anonymous"; i.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`; await i.decode(); k.drawImage(i,(x*256*r-ori-x0)/mp,(y1-(ori-y*256*r))/mp,256*r/mp+.6,256*r/mp+.6); })().catch(()=>{}));
  await Promise.all(L1); const P = q=>{ const m = Z.merc(q[0],q[1]); return [(m[0]-x0)/mp,(y1-m[1])/mp]; };
  o.F.forEach(f=>{ const g = f.geom; k.beginPath(); if(/Point/.test(g.type)){ (g.type==="Point"?[g.coordinates]:g.coordinates).forEach(q=>{ const p = P(q); k.moveTo(p[0]+9,p[1]); k.arc(p[0],p[1],9,0,7); }); k.fillStyle = f.color; k.fill(); k.strokeStyle = "#fff"; k.lineWidth = 3; k.stroke(); return; } const ls = /Poly/.test(g.type)?Z.poligonos(g).flat():g.type==="LineString"?[g.coordinates]:g.coordinates; ls.forEach(l=>{ l.forEach((q,i)=>{ const p = P(q); i?k.lineTo(p[0],p[1]):k.moveTo(p[0],p[1]); }); if(/Poly/.test(g.type)) k.closePath(); }); if(/Poly/.test(g.type)){ k.globalAlpha = f.op; k.fillStyle = f.color; k.fill("evenodd"); k.globalAlpha = 1; } k.strokeStyle = f.borde||f.color; k.lineWidth = f.borde?1.5:4; k.stroke(); });
  /* cuadrícula, norte y escala */
  const g1 = Z.geo(x0,y1), g2 = Z.geo(x0+an,y1-al), pa = [.0005,.001,.002,.005,.01,.02,.05,.1,.2,.5,1].find(s=>(g2[0]-g1[0])/s<=5)||2; k.strokeStyle = "rgba(255,255,255,.45)"; k.lineWidth = 1; k.font = "20px sans-serif"; const txt = (t,x,y)=>{ k.lineWidth = 4; k.strokeStyle = "rgba(0,0,0,.7)"; k.strokeText(t,x,y); k.fillStyle = "#fff"; k.fillText(t,x,y); k.lineWidth = 1; k.strokeStyle = "rgba(255,255,255,.45)"; };
  for(let x=Math.ceil(g1[0]/pa)*pa;x<g2[0];x+=pa){ const p = P([x,g1[1]]); k.beginPath(); k.moveTo(p[0],0); k.lineTo(p[0],HH); k.stroke(); txt(x.toFixed(pa<.01?4:2)+"°",p[0]+5,22); } for(let y=Math.ceil(g2[1]/pa)*pa;y<g1[1];y+=pa){ const p = P([g1[0],y]); k.beginPath(); k.moveTo(0,p[1]); k.lineTo(W,p[1]); k.stroke(); txt(y.toFixed(pa<.01?4:2)+"°",5,p[1]-6); }
  k.fillStyle = "#fff"; k.strokeStyle = "#000"; k.lineWidth = 2; k.beginPath(); k.moveTo(W-55,45); k.lineTo(W-35,100); k.lineTo(W-55,86); k.lineTo(W-75,100); k.closePath(); k.fill(); k.stroke(); k.font = "bold 30px sans-serif"; txt("N",W-66,136);
  const rm = mp*Math.cos((B[1]+B[3])/2*Math.PI/180), es = [10,20,50,100,200,500,1000,2000,5000,10000,20000,50000].filter(s=>s/rm<380).pop()||10; k.fillStyle = "#fff"; k.fillRect(40,HH-56,es/rm,12); k.fillStyle = "#000"; k.fillRect(40,HH-56,es/rm/2,12); k.font = "bold 24px sans-serif"; txt(es>=1000?es/1000+" km":es+" m",40,HH-66);
  const d = new J({orientation:"landscape",unit:72/25.4*esc3,format:esc3>1?"a3":"a4"}), px = 200, py = px*HH/W, f0 = d.setFontSize.bind(d), lim = ro?146:188; d.setFontSize = x=>f0(x*esc3); const sin = t=>String(t).replace(/[^\x00-\xff–]/g,"").trim(); d.setFillColor(26,58,31); d.rect(0,0,297,17,"F"); d.setTextColor(255); d.setFont("helvetica","bold"); d.setFontSize(14); d.text(d.splitTextToSize(sin(o.titulo),210)[0],8,8); d.setFont("helvetica","normal"); d.setFontSize(9); d.text(sin(o.sub||""),8,13.5); d.text("AGRIGIS · "+fechaCorta(todayISO()),289,10,{align:"right"});
  d.addImage(cv.toDataURL("image/jpeg",.88),"JPEG",8,21,px,py); d.setTextColor(30); let y = 24, pag = 1; const X = 212, AN = 78; d.setFontSize(8.5);
  const salto = h=>{ if(y+h>(pag>1?188:lim)){ d.addPage(); pag++; y = 16; } }, Xp = ()=>pag>1?12:X;
  if(o.leyenda){ d.setFont("helvetica","bold"); d.text("Leyenda",X,y); y += 5; d.setFont("helvetica","normal"); o.leyenda.forEach(([t,v])=>{ const l = d.splitTextToSize(sin(t),AN-32); salto(l.length*3.8+2); d.setFillColor(v.c); d.rect(Xp(),y-2.8,5,3.6,"FD"); d.text(l,Xp()+7,y); d.text(v.ha?num(v.ha)+" ha":v.n+"",Xp()+AN,y,{align:"right"}); y += l.length*3.8+1.6; }); const s = o.leyenda.reduce((q,x)=>q+x[1].ha,0); if(s){ d.setFont("helvetica","bold"); d.text("Total",Xp()+7,y+1); d.text(num(s)+" ha",Xp()+AN,y+1,{align:"right"}); d.setFont("helvetica","normal"); y += 7; } }
  (o.tabla||[]).forEach(([t,v])=>{ const w = pag>1?190:AN, l = d.splitTextToSize(sin(v),w); salto(l.length*3.7+5); d.setTextColor(110); d.setFontSize(7); d.text(sin(t),Xp(),y); d.setTextColor(25); d.setFontSize(8.5); d.text(l,Xp(),y+3.6); y += l.length*3.7+4; });
  if(ro){ d.setPage(1); const Y0 = 149; d.setDrawColor(90); d.rect(X,Y0,AN,39); d.setFontSize(7); d.setTextColor(30); let yy = Y0+4.5; if(o.logo){ try{ d.addImage(o.logo,"PNG",X+AN-17,Y0+1.5,15,15); }catch(e){} } d.setFont("helvetica","bold"); d.text(d.splitTextToSize(sin(ro.institucion||"AGRIGIS Consultores & Constructores"),AN-20).slice(0,2),X+2,yy); yy += 8; d.setFont("helvetica","normal"); [["Elaborado",ro.elaborado],["Revisado",ro.revisado],["Ubicación",ro.ubicacion],["Estado",ro.estado],["Escala gráfica · WGS84",""]].forEach(([t,v])=>{ if(!v&&t[0]!=="E") return; d.text(d.splitTextToSize(sin(t+(v?": "+v:"")),yy<Y0+17&&o.logo?AN-20:AN-22).slice(0,1),X+2,yy); yy += 4.3; }); d.setFontSize(8); d.setFont("helvetica","bold"); d.text("LÁMINA",X+AN-10,Y0+27,{align:"center"}); d.setFontSize(13); d.text(sin(ro.lamina||"01"),X+AN-10,Y0+33,{align:"center"}); d.setFont("helvetica","normal"); }
  for(let i=1;i<=pag;i++){ d.setPage(i); d.setFontSize(7); d.setTextColor(95); d.text(d.splitTextToSize(sin(o.nota||""),200),8,194); d.text("Coordenadas geográficas WGS84. Imagen: Esri World Imagery.",8,203); }
  bajar(d.output("blob"),"AGRIGIS_"+slug(o.titulo)+".pdf");
}

window.AQM = {_I:{S,Z,$,$$,H,num,uid,yo,json,geoSector,clasesZee,claseEn,leerMapas,leerEls,ponMapa,ponEls,ensuciar,nuevoEl,nuevoMapa,bajarEls,sincronizar,edita,visTxt,puedeZee,misOrgsReales,orgTiene,elegirOrgs,esperar,resaltar,globo,filas,tam,recargarMapa,abrirMapa,cerrarMapa,pintarEstado,exportes,historial,acceso,borrarMapa,pintarZona,cambiarZona,trazar,barra,terminarModo,prepararCriterios,minimaDe,calcularZee,asistente,propio,leerArchivo,ficha,plano,zonasDe,irA,fijarLugar,meta,bajar,copiarElemento,prediosDe,conCatastro,REG,utm,terreno}, montar, mapaListo, montarOrg, irA, sincronizar, _S:S, _:{leerMapas,leerEls,ponEls,ponMapa}};
})();
