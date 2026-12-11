/* =====================================
   AGRIGIS ADMIN ENTITIES CORE
   Lectura Supabase agrigis_kv
   -------------------------------------
   Núcleo de datos del panel administrador.
   Normaliza los registros crudos de la tabla
   `agrigis_kv` en entidades consistentes que
   consumen todos los módulos del admin:
   Predios, Campos, Producción Primaria,
   Transformación, Productos Terminados,
   AgriTec y AgriQuest.
===================================== */

console.log("AGRIGIS ADMIN ENTITIES cargado");


/* =====================================
   HELPERS PRIVADOS
   (no se exponen en window, solo se usan
   internamente dentro de este módulo)
===================================== */

/**
 * Construye un índice único a partir de los datos crudos de agrigis_kv.
 * Recorre la tabla UNA sola vez y arma:
 *  - un mapa (data_key -> fila) para accesos O(1) por clave exacta
 *  - "buckets" (agrupaciones) precalculadas para las categorías que
 *    hoy se consultan por coincidencia parcial (includes), evitando
 *    recorrer el arreglo completo una vez por cada módulo.
 *
 * @param {Array} datos - filas crudas devueltas por DB.select("agrigis_kv")
 * @returns {{mapa: Map, buckets: Object}}
 */
function _construirIndice(datos){

    const mapa = new Map();

    // Buckets conocidos hoy. Si en el futuro se agregan nuevas
    // categorías por prefijo/substring, basta con agregarlas aquí.
    const buckets = {
        primario: [],
        agritec: [],
        agriquest: []
    };

    for(const fila of datos){

        if(fila && fila.data_key){
            mapa.set(fila.data_key, fila);
        }

        if(!fila || !fila.data_key){
            continue;
        }

        if(fila.data_key.includes("_mod_")){
            buckets.primario.push(fila);
        }

        if(fila.data_key.includes("agritec")){
            buckets.agritec.push(fila);
        }

        if(fila.data_key.includes("agriquest")){
            buckets.agriquest.push(fila);
        }

    }

    return { mapa, buckets };

}


/**
 * Devuelve el valor crudo (string) almacenado bajo una clave exacta.
 * Nunca devuelve undefined: si la clave no existe, devuelve "".
 *
 * @param {Map} mapa - índice construido por _construirIndice
 * @param {string} clave - data_key a buscar
 * @returns {string}
 */
function obtener(mapa, clave){

    const fila = mapa.get(clave);

    if(!fila){
        return "";
    }

    return fila.value ?? "";

}


/**
 * Devuelve el valor de una clave exacta ya parseado como JSON.
 * Nunca devuelve undefined: si la clave no existe, o el valor no es
 * un JSON válido, devuelve [].
 *
 * @param {Map} mapa - índice construido por _construirIndice
 * @param {string} clave - data_key a buscar
 * @returns {Array|Object}
 */
function obtenerJSON(mapa, clave){

    const valor = obtener(mapa, clave);

    if(!valor){
        return [];
    }

    try{

        const parseado = JSON.parse(valor);

        return parseado ?? [];

    }catch(e){

        return [];

    }

}


/**
 * Devuelve todas las filas cuyo data_key contiene un substring dado.
 * Si el substring corresponde a un bucket ya precalculado en
 * _construirIndice, se reutiliza directamente (sin recorrer datos
 * de nuevo). Si es una categoría nueva no contemplada aún, se calcula
 * bajo demanda como fallback (pensado para crecimiento futuro).
 *
 * Nunca devuelve undefined: como mínimo devuelve [].
 *
 * @param {Array} datos - filas crudas de agrigis_kv
 * @param {Object} buckets - buckets precalculados por _construirIndice
 * @param {string} prefijo - substring a buscar dentro de data_key
 * @returns {Array}
 */
function obtenerPorPrefijo(datos, buckets, prefijo){

    if(buckets && Array.isArray(buckets[prefijo])){
        return buckets[prefijo];
    }

    if(!Array.isArray(datos)){
        return [];
    }

    return datos.filter(
        x=>x && x.data_key && x.data_key.includes(prefijo)
    );

}


/**
 * Punto único para obtener los registros crudos de un "módulo" del
 * panel (Producción Primaria, AgriTec, AgriQuest, etc.). Hoy delega
 * en obtenerPorPrefijo, pero queda aislado en su propia función para
 * que, a futuro, cada módulo pueda normalizar su propia forma de
 * datos (por ejemplo, parseando cada fila.value) sin tocar el resto
 * de Entities.cargar().
 *
 * @param {Array} datos - filas crudas de agrigis_kv
 * @param {Object} buckets - buckets precalculados por _construirIndice
 * @param {string} nombreModulo - clave del bucket / substring a buscar
 * @returns {Array}
 */
function obtenerModulo(datos, buckets, nombreModulo){

    return obtenerPorPrefijo(datos, buckets, nombreModulo);

}


/* =====================================
   HELPERS DE TIPO
   (garantizan que un campo normalizado
   nunca sea undefined/null)
===================================== */

/**
 * Fuerza un valor a string seguro. Nunca devuelve undefined/null.
 * @param {*} valor
 * @returns {string}
 */
function _texto(valor){

    if(valor === null || valor === undefined){
        return "";
    }

    return String(valor);

}


/**
 * Fuerza un valor a número seguro. Nunca devuelve NaN/undefined/null.
 * @param {*} valor
 * @returns {number}
 */
function _numero(valor){

    const n = Number(valor);

    if(valor === null || valor === undefined || valor === "" || isNaN(n)){
        return 0;
    }

    return n;

}


/* =====================================
   CAPA DE NORMALIZACIÓN
   (traductor entre lo que hay guardado
   en Supabase y la forma que consumen
   los módulos del panel AGRIGIS)
===================================== */

/**
 * Normaliza la lista de predios hacia la forma canónica que consumen
 * los módulos del admin, sin importar cómo se haya guardado cada
 * registro históricamente (nombres de campo antiguos, alias, etc).
 * Nunca devuelve undefined ni deja campos undefined: si falta un
 * dato usa "" (o 0 para area).
 *
 * @param {Array} lista - resultado crudo de obtenerJSON(mapa,"agrigis_predios_master")
 * (v2: antes leía "agrigis_predios", que en la app de campo es la lista
 * de nombres de predios de cada agricultor, no el catálogo del admin)
 * @returns {Array<Object>} predios normalizados
 */
function _normalizarPredios(lista){

    if(!Array.isArray(lista)){
        return [];
    }

    return lista.map(p=>{

        // Compatibilidad con datos antiguos: si el registro no es un
        // objeto válido, se trata como vacío para no romper el mapeo.
        const item = (p && typeof p === "object") ? p : {};

        return {

            id:
                _texto(item.id ?? item.codigo),

            codigo:
                _texto(item.codigo ?? item.code),

            nombre:
                _texto(item.nombre ?? item.nombre_predio ?? item.name),

            propietario:
                _texto(item.propietario ?? item.owner ?? item.duenio),

            departamento:
                _texto(item.departamento),

            provincia:
                _texto(item.provincia),

            distrito:
                _texto(item.distrito),

            gps:
                _texto(item.gps ?? item.coordenadas ?? item.coordinates),

            area:
                _numero(item.area ?? item.area_ha ?? item.hectareas),

            manejo:
                _texto(item.manejo ?? item.tipo_manejo),

            certificacion:
                _texto(item.certificacion ?? item.certificado),

            fecha:
                _texto(item.fecha ?? item.fecha_registro ?? item.created_at)

        };

    });

}


/**
 * Normaliza los registros de Campo/Suelo. Hoy garantiza únicamente
 * que el resultado sea siempre un arreglo de objetos válidos (nunca
 * undefined ni entradas nulas). Queda preparada para que, a futuro,
 * cada campo se traduzca a una forma canónica propia, igual que
 * _normalizarPredios, sin tener que tocar Entities.cargar().
 *
 * @param {Array} lista - resultado crudo de obtenerJSON(mapa,"agrigis_admin_campos")
 * (v2: antes leía la configuración de formulario del módulo Suelo por error)
 * @returns {Array<Object>} campos normalizados
 */
function _normalizarCampos(lista){

    if(!Array.isArray(lista)){
        return [];
    }

    return lista.map(
        c => (c && typeof c === "object") ? c : {}
    );

}


/**
 * Normaliza los registros crudos de Producción Primaria (filas de
 * agrigis_kv cuyo data_key contiene "_mod_") hacia una estructura
 * básica y estable. Se irá enriqueciendo a futuro con el parseo del
 * contenido de cada fila.value según el submódulo (recepción,
 * beneficio húmedo, secado, etc), sin cambiar la forma en la que
 * Entities.cargar() la consume.
 *
 * @param {Array} filas - resultado crudo de obtenerModulo(datos,buckets,"primario")
 * @returns {Array<Object>} registros de primario normalizados
 */
function _normalizarPrimario(filas){

    if(!Array.isArray(filas)){
        return [];
    }

    return filas.map(f=>{

        const fila = (f && typeof f === "object") ? f : {};

        return {

            id:
                _texto(fila.id),

            data_key:
                _texto(fila.data_key),

            valor:
                (fila.value === null || fila.value === undefined)
                    ? ""
                    : fila.value

        };

    });

}


/**
 * Normaliza los registros crudos de AgriTec (filas de agrigis_kv cuyo
 * data_key contiene "agritec") hacia una estructura básica y estable.
 * Preparada para crecer con indicadores propios (verde/amarillo/rojo,
 * técnico asignado, fecha de visita, etc) sin romper compatibilidad.
 *
 * @param {Array} filas - resultado crudo de obtenerModulo(datos,buckets,"agritec")
 * @returns {Array<Object>} registros de AgriTec normalizados
 */
function _normalizarAgriTec(filas){

    if(!Array.isArray(filas)){
        return [];
    }

    return filas.map(f=>{

        const fila = (f && typeof f === "object") ? f : {};

        return {

            id:
                _texto(fila.id),

            data_key:
                _texto(fila.data_key),

            valor:
                (fila.value === null || fila.value === undefined)
                    ? ""
                    : fila.value

        };

    });

}


/* =====================================
   API PÚBLICA
===================================== */

const Entities = {


    async cargar(){

        const datos = await DB.select("agrigis_kv");

        // Un único recorrido de agrigis_kv para todo el módulo.
        const { mapa, buckets } = _construirIndice(datos);


        const resultado = {


            predios:
                _normalizarPredios(
                    obtenerJSON(mapa, "agrigis_predios_master")
                ),


            campos:
                _normalizarCampos(
                    obtenerJSON(mapa, "agrigis_admin_campos")
                ),


            primario:
                _normalizarPrimario(
                    obtenerModulo(datos, buckets, "primario")
                ),


            transformacion: [],


            productosTerminados: [],


            agritec:
                _normalizarAgriTec(
                    obtenerModulo(datos, buckets, "agritec")
                ),


            agriquest:
                obtenerModulo(datos, buckets, "agriquest")

        };


        console.log("Predios:", resultado.predios);
        console.log("Campos:", resultado.campos);
        console.log("Primario:", resultado.primario);
        console.log("Transformación:", resultado.transformacion);
        console.log("Productos Terminados:", resultado.productosTerminados);
        console.log("AgriTec:", resultado.agritec);
        console.log("AgriQuest:", resultado.agriquest);


        return resultado;

    }


};


window.Entities = Entities;
