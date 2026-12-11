/* ======================================
   AGRIGIS DATABASE CORE
   Capa única de datos del panel administrador
   --------------------------------------
   AGRIGIS_DB es un caché en memoria + localStorage
   (funciona sin conexión) que se sincroniza con
   Supabase (tabla agrigis_kv) bajo claves PROPIAS
   del administrador. Nunca escribe filas de los
   agricultores (por ejemplo su "agrigis_predios").

   Claves remotas (data_key en agrigis_kv):
     predios             -> agrigis_predios_master
     campos              -> agrigis_admin_campos
     primario            -> agrigis_admin_primario
     transformacion      -> agrigis_admin_transformacion
     productosTerminados -> agrigis_admin_productos_terminados
     papelera            -> agrigis_admin_papelera

   Versión 2 · 2026-12-10 (antes: solo localStorage)
====================================== */


const AGRIGIS_DB = {

    empresas: [],
    usuarios: [],
    roles: [],
    licencias: [],
    auditoria: [],
    papelera: [],
    respaldos: [],

    predios: [],
    campos: [],
    primario: [],
    transformacion: [],
    productosTerminados: [],
    agritec: [],
    agriquest: []

};


const AGRIGIS_REMOTE_KEYS = {
    predios: "agrigis_predios_master",
    campos: "agrigis_admin_campos",
    primario: "agrigis_admin_primario",
    transformacion: "agrigis_admin_transformacion",
    productosTerminados: "agrigis_admin_productos_terminados",
    papelera: "agrigis_admin_papelera"
};

const AGRIGIS_LOCAL_KEY = "agrigis_database";

const _dbSync = {
    sb: null,
    uid: null,
    ultimoEnviado: {},   // coleccion -> JSON enviado
    timer: null,
    estado: "local"      // local | sincronizado | error
};


function _parseArr(valor){
    try{
        const v = (typeof valor === "string") ? JSON.parse(valor) : valor;
        return Array.isArray(v) ? v : [];
    }catch(e){
        return [];
    }
}


function _guardarLocal(){
    try{
        localStorage.setItem(AGRIGIS_LOCAL_KEY, JSON.stringify(AGRIGIS_DB));
    }catch(e){
        console.warn("AGRIGIS: no se pudo guardar caché local", e);
    }
}


function cargarDB(){
    try{
        const data = localStorage.getItem(AGRIGIS_LOCAL_KEY);
        if(data){
            Object.assign(AGRIGIS_DB, JSON.parse(data));
        }
    }catch(e){
        console.warn("AGRIGIS: caché local ilegible", e);
    }
    // Garantiza arreglos en todas las colecciones
    Object.keys(AGRIGIS_DB).forEach(k=>{
        if(!Array.isArray(AGRIGIS_DB[k])) AGRIGIS_DB[k] = [];
    });
}


/* Envía a Supabase solo las colecciones que cambiaron. */
async function _enviarCambios(){
    if(!_dbSync.sb || !_dbSync.uid) return false;
    let ok = true;
    for(const col of Object.keys(AGRIGIS_REMOTE_KEYS)){
        const json = JSON.stringify(AGRIGIS_DB[col] || []);
        if(_dbSync.ultimoEnviado[col] === json) continue;
        const { error } = await _dbSync.sb.from("agrigis_kv").upsert({
            user_id: _dbSync.uid,
            predio: "ADMIN",
            data_key: AGRIGIS_REMOTE_KEYS[col],
            value: json,
            updated_at: new Date().toISOString()
        }, { onConflict: "user_id,data_key" });
        if(error){
            ok = false;
            console.error("AGRIGIS sync "+col, error);
        }else{
            _dbSync.ultimoEnviado[col] = json;
        }
    }
    _dbSync.estado = ok ? "sincronizado" : "error";
    _avisarEstado();
    return ok;
}


function _avisarEstado(){
    if(typeof document === "undefined") return;
    const el = document.getElementById("statusMsg");
    if(!el) return;
    if(_dbSync.estado === "error"){
        el.textContent = "⚠ Cambios guardados en este equipo; no se pudieron subir a Supabase. Se reintentará en el próximo guardado.";
    }
}


/* Guarda en local de inmediato y sube a Supabase (con breve espera
   para agrupar varios cambios). Devuelve una promesa. */
function guardarDB(){
    _guardarLocal();
    if(!_dbSync.sb) return Promise.resolve(false);
    clearTimeout(_dbSync.timer);
    return new Promise(res=>{
        _dbSync.timer = setTimeout(async ()=>{ res(await _enviarCambios()); }, 300);
    });
}


/* Mueve un registro a la papelera (recuperable). */
function moverAPapelera(coleccion, id){
    const lista = AGRIGIS_DB[coleccion] || [];
    const idx = lista.findIndex(x=>String(x.id)===String(id));
    if(idx === -1) return false;
    const [item] = lista.splice(idx, 1);
    AGRIGIS_DB.papelera.push({
        id: "pap-"+Date.now(),
        coleccion,
        item,
        eliminado: new Date().toISOString()
    });
    guardarDB();
    return true;
}


function restaurarDePapelera(papId){
    const idx = AGRIGIS_DB.papelera.findIndex(p=>String(p.id)===String(papId));
    if(idx === -1) return false;
    const [p] = AGRIGIS_DB.papelera.splice(idx, 1);
    if(!Array.isArray(AGRIGIS_DB[p.coleccion])) AGRIGIS_DB[p.coleccion] = [];
    AGRIGIS_DB[p.coleccion].push(p.item);
    guardarDB();
    return true;
}


/* Descarga desde Supabase y migra datos antiguos sin borrar nada.
   Llamar al entrar al panel (después del login).
   Devuelve un informe con el origen de cada colección. */
async function hidratarDB(client){

    _dbSync.sb = client || (typeof window !== "undefined" ? window.sb : null) || null;
    const informe = { origen:{}, conteo:{}, prediosLegadoCorruptos:[] };
    if(!_dbSync.sb) return informe;

    const { data: u } = await _dbSync.sb.auth.getUser();
    _dbSync.uid = u && u.user ? u.user.id : null;
    if(!_dbSync.uid) return informe;

    const claves = Object.values(AGRIGIS_REMOTE_KEYS).concat(["agrigis_predios"]);
    const { data: filas, error } = await _dbSync.sb
        .from("agrigis_kv")
        .select("id,user_id,predio,data_key,value,updated_at")
        .in("data_key", claves);

    if(error){
        console.error("AGRIGIS hidratarDB", error);
        _dbSync.estado = "error";
        informe.error = error.message;
        return informe;
    }

    const migrar = [];

    for(const [col, clave] of Object.entries(AGRIGIS_REMOTE_KEYS)){
        const candidatas = (filas||[]).filter(f=>f.data_key===clave);
        // Prioridad: fila propia; si no, la más reciente de otro admin.
        const fila = candidatas.find(f=>f.user_id===_dbSync.uid) ||
            candidatas.sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)))[0];

        if(fila){
            AGRIGIS_DB[col] = _parseArr(fila.value);
            if(fila.user_id === _dbSync.uid){
                _dbSync.ultimoEnviado[col] = JSON.stringify(AGRIGIS_DB[col]);
            }
            informe.origen[col] = "supabase";
        }else if((AGRIGIS_DB[col]||[]).length){
            // Migración: datos que solo existían en el navegador
            informe.origen[col] = "localStorage → supabase";
            migrar.push(col);
        }else{
            informe.origen[col] = "vacío";
        }
    }

    // Predios del sistema anterior (predios.js guardaba objetos en
    // "agrigis_predios", clave que la app de campo usa para la lista
    // de NOMBRES del agricultor). Se copian al maestro; las filas
    // originales NO se modifican.
    const legado = (filas||[]).filter(f=>f.data_key==="agrigis_predios");
    const recuperados = [];
    legado.forEach(f=>{
        const arr = _parseArr(f.value);
        const objs = arr.filter(x=>x && typeof x === "object");
        if(objs.length){
            informe.prediosLegadoCorruptos.push({
                fila_id: f.id, user_id: f.user_id, predio: f.predio, objetos: objs.length
            });
            recuperados.push(...objs);
        }
    });
    if(recuperados.length){
        const vistos = new Set((AGRIGIS_DB.predios||[]).map(p=>String(p.id||p.codigo)));
        let nuevos = 0;
        recuperados.forEach(p=>{
            const k = String(p.id || p.codigo);
            if(!vistos.has(k)){
                vistos.add(k);
                AGRIGIS_DB.predios.push(p);
                nuevos++;
            }
        });
        if(nuevos){
            if(!migrar.includes("predios")) migrar.push("predios");
            informe.origen.predios += " + legado agrigis_predios ("+nuevos+")";
        }
    }

    Object.keys(AGRIGIS_REMOTE_KEYS).forEach(c=>{ informe.conteo[c] = (AGRIGIS_DB[c]||[]).length; });

    _guardarLocal();
    if(migrar.length) await _enviarCambios();
    else _dbSync.estado = "sincronizado";

    if(informe.prediosLegadoCorruptos.length){
        console.warn(
            "AGRIGIS: filas 'agrigis_predios' con objetos (posible daño del predios.js anterior). Revisar:",
            informe.prediosLegadoCorruptos
        );
    }
    console.log("AGRIGIS hidratarDB", informe);
    if(typeof window !== "undefined") window.AGRIGIS_INFORME_DATOS = informe;
    return informe;
}


cargarDB();


// Migración automática de lotes antiguos
AGRIGIS_DB.primario.forEach(p=>{
    if(p.disponible === undefined){
        p.disponible = p.cantidad || 0;
    }
});
_guardarLocal();


if(typeof window !== "undefined"){
    window.AGRIGIS_DB = AGRIGIS_DB;
    window.guardarDB = guardarDB;
    window.hidratarDB = hidratarDB;
    window.moverAPapelera = moverAPapelera;
    window.restaurarDePapelera = restaurarDePapelera;
}

console.log("AGRIGIS DATABASE CORE v2 cargado");
