/* =====================================
   AGRIGIS ADMIN PREDIOS
   Gestión integral de predios
===================================== */


console.log("AGRIGIS ADMIN PREDIOS cargado");


/*
 * Persistencia (v2 · 2026-12-10)
 * Los predios del panel viven en AGRIGIS_DB.predios, sincronizado con
 * Supabase en agrigis_kv bajo la clave "agrigis_predios_master"
 * (ver src/core/agrigis_database_core.js).
 * IMPORTANTE: ya NO se escribe en "agrigis_predios", porque esa clave
 * es la lista de nombres de predios de cada agricultor en la app de campo.
 */
function _listaPredios(){
    // Normaliza en sitio (nombres de campo antiguos -> forma canónica,
    // id garantizado) para que editar/eliminar encuentren el registro.
    if(typeof _normalizarPredios === "function"){
        AGRIGIS_DB.predios = _normalizarPredios(AGRIGIS_DB.predios || []);
    }
    AGRIGIS_DB.predios.forEach((p,i)=>{ if(!p.id) p.id = "PRED-"+Date.now()+"-"+i; });
    return AGRIGIS_DB.predios;
}

function _esc(v){
    return String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}


async function renderPredios(container){


const predios = _listaPredios();


container.innerHTML = `


<section>

<h3>Predios · Fincas AGRIGIS</h3>


<button class="btn-mini" id="btnNuevoPredio">
+ Nuevo predio
</button>


<div id="formPredio"></div>


<div class="tbl-wrap">

<table>

<thead>

<tr>

<th>Código</th>
<th>Predio</th>
<th>Propietario</th>
<th>Ubicación</th>
<th>Área ha</th>
<th>Manejo</th>
<th>Acciones</th>

</tr>

</thead>


<tbody>


${
predios.length ?

predios.map(p=>`

<tr>

<td>${_esc(p.codigo)}</td>

<td>${_esc(p.nombre)}</td>

<td>${_esc(p.propietario)}</td>

<td>
${_esc(p.distrito)}
${_esc(p.provincia)}
</td>

<td>${_esc(p.area)}</td>

<td>${_esc(p.manejo)}</td>


<td>

<button 
class="btn-mini"
onclick="editarPredio('${_esc(p.id)}')">
Editar
</button>


<button 
class="btn-mini"
onclick="eliminarPredio('${_esc(p.id)}')">
Eliminar
</button>


</td>


</tr>


`).join("")


:

`

<tr>

<td colspan="7">
No existen predios registrados
</td>

</tr>

`

}


</tbody>


</table>


</div>


</section>


`;



document
.getElementById("btnNuevoPredio")
.onclick = mostrarFormularioPredio;


}




function mostrarFormularioPredio(predio=null){


const div=document.getElementById("formPredio");


div.innerHTML=`


<div class="card">


<h4>
${predio ? "Editar predio":"Registrar predio"}
</h4>


<label>Código predio</label>
<input id="codigoPredio"
value="${_esc(predio?.codigo)}">


<label>Nombre</label>
<input id="nombrePredio"
value="${_esc(predio?.nombre)}">


<label>Propietario</label>
<input id="propietarioPredio"
value="${_esc(predio?.propietario)}">


<label>Departamento</label>
<input id="departamentoPredio"
value="${_esc(predio?.departamento)}">


<label>Provincia</label>
<input id="provinciaPredio"
value="${_esc(predio?.provincia)}">


<label>Distrito</label>
<input id="distritoPredio"
value="${_esc(predio?.distrito)}">


<label>Coordenadas</label>
<input id="gpsPredio"
value="${_esc(predio?.gps)}">


<label>Área (ha)</label>
<input id="areaPredio"
type="number"
value="${_esc(predio?.area)}">


<label>Tipo de manejo</label>

<select id="manejoPredio">

<option ${predio?.manejo === "Orgánico" ? "selected" : ""}>
Orgánico
</option>

<option ${predio?.manejo === "Convencional" ? "selected" : ""}>
Convencional
</option>

<option ${predio?.manejo === "Agroecológico" ? "selected" : ""}>
Agroecológico
</option>

</select>



<label>Certificación</label>

<input id="certificacionPredio"
value="${_esc(predio?.certificacion)}">


<button 
class="btn-mini"
id="guardarPredio">

Guardar

</button>


</div>


`;



document
.getElementById("guardarPredio")
.onclick=()=>guardarPredio(predio?.id);


}




async function guardarPredio(id){


const datos={

id:
id || String(Date.now()),

codigo:
codigoPredio.value ||
("PRED-"+Date.now()),

nombre:
nombrePredio.value,

propietario:
propietarioPredio.value,


departamento:
departamentoPredio.value,


provincia:
provinciaPredio.value,


distrito:
distritoPredio.value,


gps:
gpsPredio.value,


area:
Number(areaPredio.value),


manejo:
manejoPredio.value,


certificacion:
certificacionPredio.value,


fecha:
new Date().toISOString()

};


let lista = _listaPredios();


if(id){


const index =
lista.findIndex(p=>String(p.id)===String(id));


if(index !== -1){
lista[index] = datos;
}else{
lista.push(datos);
}


}

else{


lista.push(datos);


}


await guardarDB();


renderPredios(
document.getElementById("tabContent")
);


}





async function editarPredio(id){


const p =
_listaPredios().find(
x => String(x.id) === String(id)
);


mostrarFormularioPredio(p);


}





async function eliminarPredio(id){


if(confirm("¿Enviar predio a papelera?")){


moverAPapelera("predios", id);


renderPredios(
document.getElementById("tabContent")
);


}


}
